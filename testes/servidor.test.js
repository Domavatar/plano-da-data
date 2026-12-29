import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { connect } from 'node:net';
import { unstable_startWorker } from 'wrangler';
import { momento, novoCodigo, novoId } from '../src/comandos.js';
import { lojaDeExemplo } from '../src/loja.js';

const FUSO = 'America/Sao_Paulo';
let worker, base;
const entregas = [];
before(async () => {
  worker = await unstable_startWorker({ config: 'wrangler.jsonc', dev: { server: { port: 0 }, inspector: false, persist: false, logLevel: 'error', outboundService: (pedido) => { entregas.push(pedido.url); return new Response(null, { status: pedido.url.includes('morto') ? 410 : 201 }); } } });
  base = (await worker.url).origin;
}, { timeout: 60000 });
after(() => worker?.dispose());

const abertos = [];
after(() => abertos.forEach((c) => c.ws.close()));
let visitantes = 0;
function conectar(loja, primeira, origem = base, ip = `10.0.0.${++visitantes}`) {
  const ws = new WebSocket(`${base.replace('http', 'ws')}/loja/${loja}`, { headers: { Origin: origem, 'CF-Connecting-IP': ip } });
  const c = { ws, mensagens: [], esperas: [], fechou: null };
  const conferir = () => { c.esperas = c.esperas.filter((e) => !e()); };
  c.mandar = (m) => ws.send(JSON.stringify(m));
  c.ate = (teste) => new Promise((ok, erro) => {
    const prazo = setTimeout(() => erro(new Error(`não chegou: ${teste}. Fechou: ${c.fechou}`)), 20000);
    c.esperas.push(() => { const m = c.mensagens.find(teste); if (m) { clearTimeout(prazo); ok(m); } return Boolean(m); });
    conferir();
  });
  c.fim = new Promise((ok) => ws.addEventListener('close', ({ code }) => { c.fechou = code; ok(code); }));
  ws.addEventListener('open', () => primeira && c.mandar(primeira));
  ws.addEventListener('message', ({ data }) => { c.mensagens.push(JSON.parse(data)); conferir(); });
  abertos.push(c);
  return c;
}
const comando = (c, ha = 0) => {
  const id = novoId();
  return { id, mensagem: { tipo: 'comando', ha, comando: { id, dia: momento(Date.now(), FUSO).hoje, ...c } } };
};
async function novaLoja(mudar = () => {}) {
  const loja = novoCodigo(), chave = novoCodigo();
  const cadastro = lojaDeExemplo();
  cadastro.equipe.forEach((p) => (p.folgas = []));
  mudar(cadastro);
  const gerente = conectar(loja, { tipo: 'criar', chave, fuso: FUSO, estado: { loja: cadastro, picos: [] } });
  await gerente.ate((m) => m.tipo === 'estado');
  gerente.mandar({ tipo: 'acesso', setor: 'Padaria' });
  const { acessos } = await gerente.ate((m) => m.acessos?.length);
  return { loja, chave, gerente, chavePadaria: acessos[0].chave };
}

test('padeiro avisa, gerente decide e a leva nova aparece para o padeiro', async () => {
  const { loja, gerente, chavePadaria } = await novaLoja();
  const padeiros = [1, 2, 3].map(() => conectar(loja, { tipo: 'entrar', chave: chavePadaria }));
  const [inicio] = await Promise.all(padeiros.map((p) => p.ate((m) => m.setor === 'Padaria')));
  assert.ok(!JSON.stringify(inicio).includes('custo'));
  await gerente.ate((m) => m.ligados?.filter((s) => s === 'Padaria').length === 3);

  const aviso = comando({ tipo: 'avisar', alvo: 'pao', aviso: 'parado' });
  padeiros[0].mandar(aviso.mensagem);
  const comAlerta = await gerente.ate((m) => m.estado.dia.alertas.some((a) => a.id === `alerta-${aviso.id}`));
  const [alerta] = comAlerta.estado.dia.alertas;
  assert.equal(alerta.setor, 'Padaria');
  await padeiros[0].ate((m) => m.recebido === aviso.id);

  // O mesmo toque reenviado depois de uma queda não pode contar duas vezes.
  padeiros[0].mandar(aviso.mensagem);
  const antes = comAlerta.estado.dia.tarefas.find((t) => t.id === alerta.acao.tarefa).qtd;
  gerente.mandar(comando({ tipo: 'decidir', alvo: alerta.id, aceito: true }).mensagem);
  const levaMenor = (m) => { const t = m.estado.dia.tarefas.find((x) => x.id === alerta.acao.tarefa); return t.cancelada || t.qtd < antes; };
  assert.equal((await gerente.ate(levaMenor)).estado.dia.avisos.length, 1);
  await padeiros[2].ate(levaMenor);
});

test('muitos toques ao mesmo tempo: todos contam, uma vez cada', async () => {
  const { loja, gerente, chavePadaria } = await novaLoja();
  const celulares = Array.from({ length: 8 }, () => conectar(loja, { tipo: 'entrar', chave: chavePadaria }));
  const { estado } = (await Promise.all(celulares.map((p) => p.ate((m) => m.estado))))[0];
  const tarefas = estado.dia.tarefas.map((t) => t.id);
  assert.ok(tarefas.length > 4);
  for (const c of celulares) for (const alvo of tarefas) c.mandar(comando({ tipo: 'concluir', alvo }).mensagem);
  await gerente.ate((m) => m.estado.dia.tarefas.filter((t) => t.setor === 'Padaria').every((t) => t.feita !== null));
  assert.equal(gerente.mensagens.at(-1).estado.dia.registro.length, tarefas.length);
});

test('sem a chave certa ninguém entra, nem de outra loja nem de outro site', async () => {
  const a = await novaLoja(), b = await novaLoja();
  assert.equal(await conectar(a.loja, { tipo: 'entrar', chave: b.chave }).fim, 4001);
  assert.equal(await conectar(a.loja, { tipo: 'criar', chave: b.chave, fuso: FUSO, estado: { loja: lojaDeExemplo(), picos: [] } }).fim, 4001);
  assert.equal(await conectar(a.loja, { tipo: 'comando', comando: {} }).fim, 4001);
  assert.equal(await conectar(novoCodigo(), { tipo: 'entrar', chave: a.chave }).fim, 4004);
  assert.equal(await conectar(novoCodigo(), { tipo: 'criar', chave: a.chave, fuso: FUSO, estado: { loja: { nome: 'x' }, picos: [] } }).fim, 4004);
  assert.equal(await conectar(novoCodigo(), { tipo: 'criar', chave: a.chave, fuso: 'Lugar/Nenhum', estado: { loja: lojaDeExemplo(), picos: [] } }).fim, 4004);
  const intruso = conectar(a.loja, { tipo: 'entrar', chave: a.chave }, 'https://outro.example');
  assert.equal(await intruso.fim, 1006);
  assert.equal(intruso.mensagens.length, 0);
});

test('celular do setor não ganha poder de gerente', async () => {
  const { loja, gerente, chavePadaria } = await novaLoja();
  const padeiro = conectar(loja, { tipo: 'entrar', chave: chavePadaria });
  await padeiro.ate((m) => m.estado);
  for (const c of [{ tipo: 'fechar', sobras: {} }, { tipo: 'nome', nome: 'Invadida' }, { tipo: 'avisar', alvo: 'frango', aviso: 'acabou' }]) {
    const x = comando(c);
    padeiro.mandar(x.mensagem);
    assert.ok((await padeiro.ate((m) => m.recebido === x.id)).erro);
  }
  padeiro.mandar({ tipo: 'acesso', setor: null, trocar: true });
  padeiro.mandar({ tipo: 'apagar' });
  padeiro.mandar({ tipo: 'receberAvisos', endereco: 'https://outro.example/', ligar: true });
  padeiro.mandar({ tipo: 'estado' });
  const n = padeiro.mensagens.length;
  await padeiro.ate((m) => padeiro.mensagens.indexOf(m) >= n);
  assert.ok(!padeiro.mensagens.some((m) => m.tipo === 'chave' || m.tipo === 'avisosRecusados' || m.acessos || m.chaveDosAvisos));
  assert.equal(gerente.mensagens.at(-1).estado.loja.nome, 'Mercado Exemplo');
  // O gerente pode, mas só para um serviço de notificação conhecido.
  gerente.mandar({ tipo: 'receberAvisos', endereco: 'https://outro.example/', ligar: true });
  await gerente.ate((m) => m.tipo === 'avisosRecusados');
});

test('cancelar o QR code derruba quem usava o antigo', async () => {
  const { loja, chave, gerente, chavePadaria } = await novaLoja();
  const padeiro = conectar(loja, { tipo: 'entrar', chave: chavePadaria });
  const outro = conectar(loja, { tipo: 'entrar', chave });
  await Promise.all([padeiro, outro].map((c) => c.ate((m) => m.estado)));
  gerente.mandar({ tipo: 'acesso', setor: 'Padaria', trocar: true });
  assert.equal(await padeiro.fim, 4001);
  assert.equal(await conectar(loja, { tipo: 'entrar', chave: chavePadaria }).fim, 4001);

  gerente.mandar({ tipo: 'acesso', setor: null, trocar: true });
  const { chave: nova } = await gerente.ate((m) => m.tipo === 'chave');
  // Se a chave nova se perdesse no caminho, a antiga ainda abriria.
  await conectar(loja, { tipo: 'entrar', chave }).ate((m) => m.estado);
  const padeiroNovo = conectar(loja, { tipo: 'entrar', chave: (await gerente.ate((m) => m.acessos?.[0] && m.acessos[0].chave !== chavePadaria)).acessos[0].chave });
  await padeiroNovo.ate((m) => m.estado);
  await conectar(loja, { tipo: 'entrar', chave: nova }).ate((m) => m.estado);
  assert.equal(await outro.fim, 4001);
  assert.equal(await padeiroNovo.fim, 4001);
  assert.equal(await conectar(loja, { tipo: 'entrar', chave }).fim, 4001);
});

// Cliente que ignora o pedido de fechamento, como faria quem não quer sair.
function teimoso(loja, chave) {
  const { hostname, port, host } = new URL(base);
  const s = connect(Number(port), hostname);
  s.on('error', () => {});
  const recebido = [];
  s.on('data', (d) => recebido.push(d.toString('latin1')));
  s.write(`GET /loja/${loja} HTTP/1.1\r\nHost: ${host}\r\nOrigin: ${base}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: ${btoa('0123456789abcdef')}\r\n\r\n`);
  const mandar = (m) => {
    const corpo = Buffer.from(JSON.stringify(m));
    const cabeca = Buffer.from([0x81, 0x80 | 126, corpo.length >> 8, corpo.length & 255, 0, 0, 0, 0]);
    s.write(Buffer.concat([cabeca, corpo]));
  };
  const contem = async (texto) => { for (let i = 0; i < 100 && !recebido.join('').includes(texto); i++) await new Promise((ok) => setTimeout(ok, 50)); return recebido.join('').includes(texto); };
  return { mandar, contem, entrar: async () => { await contem('101'); mandar({ tipo: 'entrar', chave }); }, fim: () => s.destroy() };
}
test('celular desligado que ignora o fechamento não é mais ouvido', async () => {
  const { loja, gerente, chavePadaria } = await novaLoja();
  const t = teimoso(loja, chavePadaria);
  await t.entrar();
  const antes = comando({ tipo: 'avisar', alvo: 'pao', aviso: 'parado' });
  assert.ok(await t.contem('"tipo":"estado"'));
  t.mandar(antes.mensagem);
  await gerente.ate((m) => m.estado.dia.avisos.length === 1);
  gerente.mandar({ tipo: 'acesso', setor: 'Padaria', trocar: true });
  assert.ok(await t.contem('Acesso trocado'));
  t.mandar(comando({ tipo: 'avisar', alvo: 'bolo', aviso: 'parado' }).mensagem);
  t.mandar({ tipo: 'entrar', chave: chavePadaria });
  await new Promise((ok) => setTimeout(ok, 500));
  const n = gerente.mensagens.length;
  gerente.mandar({ tipo: 'estado' });
  const agora = await gerente.ate((m) => gerente.mensagens.indexOf(m) >= n);
  assert.equal(agora.estado.dia.avisos.length, 1);
  assert.ok(!agora.ligados.includes('Padaria'));
  t.fim();
});

test('aviso do setor chama o gerente uma vez, e só nos celulares que pediram', async () => {
  const { loja, gerente, chavePadaria } = await novaLoja();
  const [vivo, morto, desistiu] = ['vivo', 'morto', 'desistiu'].map((x) => `https://fcm.googleapis.com/${x}-${loja}`);
  for (const endereco of [vivo, morto, desistiu, vivo]) gerente.mandar({ tipo: 'receberAvisos', endereco, ligar: true });
  gerente.mandar({ tipo: 'receberAvisos', endereco: desistiu, ligar: false });
  const padeiro = conectar(loja, { tipo: 'entrar', chave: chavePadaria });
  await padeiro.ate((m) => m.estado);
  const tocar = async (c, quem = padeiro) => { const x = comando(c); quem.mandar(x.mensagem); await quem.ate((m) => m.recebido === x.id); await new Promise((ok) => setTimeout(ok, 300)); };
  const chamados = () => entregas.filter((e) => e.includes(loja)).sort();
  const chegarem = async (n) => {
    for (let i = 0; i < 100 && chamados().length < n; i++) await new Promise((ok) => setTimeout(ok, 100));
    return chamados();
  };

  await tocar({ tipo: 'avisar', alvo: 'pao', aviso: 'parado' });
  assert.deepEqual(await chegarem(2), [morto, vivo]);
  await tocar({ tipo: 'avisar', alvo: 'pao', aviso: 'parado' });
  await tocar({ tipo: 'concluir', alvo: 'rotina-embalagens' });
  await tocar({ tipo: 'faltar', alvo: 'rosa' }, gerente);
  assert.equal(chamados().length, 2);
  await tocar({ tipo: 'avisar', alvo: 'bolo', aviso: 'parado' });
  assert.deepEqual(await chegarem(3), [morto, vivo, vivo]);

  // Decidido o pão, uma falta nova logo em seguida ainda cai no intervalo do mesmo produto.
  gerente.mandar({ tipo: 'estado' });
  const { estado } = gerente.mensagens.findLast((m) => m.estado);
  await tocar({ tipo: 'decidir', alvo: estado.dia.alertas.find((a) => a.estado === 'aberto' && a.produto === 'pao').id, aceito: false }, gerente);
  await tocar({ tipo: 'avisar', alvo: 'pao', aviso: 'parado' });
  assert.equal(chamados().length, 3);

  // Trocar o código do gerente também cala o celular perdido.
  gerente.mandar({ tipo: 'acesso', setor: null, trocar: true });
  const { chave: nova } = await gerente.ate((m) => m.tipo === 'chave');
  const novo = conectar(loja, { tipo: 'entrar', chave: nova });
  await novo.ate((m) => m.estado);
  novo.mandar({ tipo: 'acesso', setor: 'Padaria' });
  const { acessos } = await novo.ate((m) => m.acessos?.length);
  const outro = conectar(loja, { tipo: 'entrar', chave: acessos[0].chave });
  await outro.ate((m) => m.estado);
  await tocar({ tipo: 'avisar', alvo: 'queijo', aviso: 'parado' }, outro);
  assert.equal(chamados().length, 3);
});

test('um mesmo endereço não cria lojas sem parar', async () => {
  const criar = () => conectar(novoCodigo(), { tipo: 'criar', chave: novoCodigo(), fuso: FUSO, estado: { loja: lojaDeExemplo(), picos: [] } }, base, '10.9.9.9');
  // O dobro do limite: a contagem recomeça se o minuto virar no meio do teste.
  const tentativas = Array.from({ length: 11 }, criar);
  assert.equal(await Promise.race(tentativas.map((c) => c.fim)), 4008);
});

test('apagar a loja desliga todos e não deixa nada para trás', async () => {
  const { loja, chave, gerente } = await novaLoja();
  gerente.mandar({ tipo: 'apagar' });
  assert.equal(await gerente.fim, 4004);
  assert.equal(await conectar(loja, { tipo: 'entrar', chave }).fim, 4004);
});

test('só a página vai para a internet', async () => {
  const situacao = async (p) => (await fetch(base + p)).status;
  for (const p of ['/', '/datas.html', '/estilo.css', '/src/app.js', '/sw.js', '/manifest.webmanifest', '/icone.png']) assert.equal(await situacao(p), 200, p);
  for (const p of ['/STATE.md', '/package.json', '/wrangler.jsonc', '/servidor/index.js', '/.git/config', '/dados/', '/docs/fase-0.md', '/node_modules/wrangler/package.json', '/loja/curto', '/_headers']) assert.equal(await situacao(p), 404, p);
  assert.match((await fetch(base)).headers.get('content-security-policy') ?? '', /frame-ancestors 'none'/);
});
