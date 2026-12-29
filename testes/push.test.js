import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { enderecoValido, entregar, novasChaves, passePara } from '../servidor/push.js';

const GOOGLE = 'https://fcm.googleapis.com/fcm/send/abc';
const APPLE = 'https://web.push.apple.com/QGuQ';

test('só entrega em serviço de notificação conhecido', () => {
  for (const x of [GOOGLE, APPLE, 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://wns2-by3p.notify.windows.com/w/?token=x']) assert.ok(enderecoValido(x), x);
  for (const x of ['http://fcm.googleapis.com/x', 'https://fcm.googleapis.com:8443/x', 'https://a@fcm.googleapis.com/x', 'https://fcm.googleapis.com.outro.example/x', 'https://outro.example/fcm.googleapis.com',
    'https://falsopush.apple.com/x', 'https://127.0.0.1/x', 'https://169.254.169.254/', 'file:///etc/passwd', '', null, {}, `${GOOGLE}${'x'.repeat(1000)}`]) assert.ok(!enderecoValido(x), String(x));
});

test('passe é assinado, vale menos de um dia e é reaproveitado', async () => {
  const chaves = await novasChaves();
  const agora = Date.UTC(2027, 2, 27);
  const origem = new URL(APPLE).origin;
  const passe = await passePara(origem, chaves, undefined, agora);
  const [, corpo, dados, assinatura, publica] = /^vapid t=(([\w-]+\.[\w-]+))\.([\w-]+), k=([\w-]+)$/.exec(passe.autorizacao) ?? [];
  assert.equal(publica, chaves.publica);
  const chave = await crypto.subtle.importKey('raw', Buffer.from(publica, 'base64url'), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, chave, Buffer.from(assinatura, 'base64url'), Buffer.from(corpo)));
  const { aud, exp } = JSON.parse(Buffer.from(dados.split('.')[1], 'base64url'));
  assert.equal(aud, 'https://web.push.apple.com');
  assert.ok(exp > agora / 1000 && exp <= agora / 1000 + 86400); // a norma recusa mais de um dia
  assert.equal(await passePara(origem, chaves, passe, agora + 10 * 3600_000), passe);
  assert.notEqual(await passePara(origem, chaves, passe, agora + 11.5 * 3600_000), passe);
});

test('esquece o celular que não existe mais e não se abala com falha', async (t) => {
  const respostas = { [GOOGLE]: 410, [APPLE]: 201, 'https://web.push.apple.com/lento': null, 'https://web.push.apple.com/cheio': 429 };
  t.mock.method(console, 'error', () => {});
  t.mock.method(globalThis, 'fetch', async (pedido) => {
    const { url } = pedido;
    assert.equal(await pedido.text(), '');
    if (respostas[url] === null) throw new Error('sem rede');
    return new Response(null, { status: respostas[url] });
  });
  const { mortos, passes } = await entregar(Object.keys(respostas), { chaves: await novasChaves(), passes: {} });
  assert.deepEqual(mortos, [GOOGLE]);
  assert.deepEqual(Object.keys(passes), [GOOGLE, APPLE].map((x) => new URL(x).origin));
});

// Roda o sw.js de verdade com páginas simuladas: { url, visivel, responde }.
async function noServiceWorker(evento, abas) {
  const ouvintes = {}, feito = { mostradas: [], recados: [], abriu: null };
  const paginas = abas.map(({ url, visivel = true, responde = false }) => ({
    url, visibilityState: visivel ? 'visible' : 'hidden', focus: () => {},
    postMessage: (m, portas) => { feito.recados.push(`${m} ${new URL(url).pathname}`); if (m === 'mostrando?' && responde) portas[0].postMessage(true); },
  }));
  const canais = [];
  class Canal extends MessageChannel { constructor() { super(); canais.push(this); } }
  vm.runInNewContext(readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), {
    URL, setTimeout, MessageChannel: Canal, addEventListener: (tipo, f) => { ouvintes[tipo] = f; },
    clients: { matchAll: async () => paginas, openWindow: async (u) => { feito.abriu = u; } },
    registration: { showNotification: async (titulo, o) => { feito.mostradas.push(o.silent ? 'mudo' : 'com som'); } },
  });
  let fim;
  ouvintes[evento]({ waitUntil: (p) => { fim = p; }, notification: { close: () => {} } });
  await fim;
  canais.forEach((c) => c.port1.close());
  return feito;
}
test('aviso só sai mudo quando a loja está mesmo na tela', async () => {
  const loja = 'https://x.example/plano/', datas = 'https://x.example/plano/datas.html';
  const som = async (abas) => (await noServiceWorker('push', abas)).mostradas;
  assert.deepEqual(await som([]), ['com som']);
  assert.deepEqual(await som([{ url: loja, responde: true }]), ['mudo']);
  assert.deepEqual(await som([{ url: loja, visivel: false, responde: true }]), ['com som']);
  assert.deepEqual(await som([{ url: loja }]), ['com som']); // simulação, tela inicial ou sem internet
  assert.deepEqual(await som([{ url: datas, responde: true }]), ['com som']);
});
test('tocar no aviso leva à loja, não ao planejador de datas', async () => {
  const loja = 'https://x.example/plano/', datas = 'https://x.example/plano/datas.html';
  assert.equal((await noServiceWorker('notificationclick', [{ url: datas }])).abriu, './');
  const r = await noServiceWorker('notificationclick', [{ url: datas }, { url: loja }]);
  assert.deepEqual([r.abriu, r.recados], [null, ['decisao /plano/']]);
});
