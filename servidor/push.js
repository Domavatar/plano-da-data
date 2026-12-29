// Notificação sem conteúdo: quem entrega (Google, Apple, Mozilla, Microsoft) só fica sabendo que houve um aviso.
const ENTREGADORES = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^([\w-]+\.)+push\.apple\.com$/, /^([\w-]+\.)+notify\.windows\.com$/];
const CONTATO = 'https://github.com/Domavatar/plano-da-data';
export const VALIDADE_DO_AVISO = 15 * 60; // em segundos; depois disso a decisão já esfriou
const VALIDADE_DO_PASSE = 12 * 3600;
const PRAZO_DE_ENTREGA = 10_000;
const CURVA = { name: 'ECDSA', namedCurve: 'P-256' };

const base64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const texto = (x) => base64url(new TextEncoder().encode(JSON.stringify(x)));

export async function novasChaves() {
  const par = await crypto.subtle.generateKey(CURVA, true, ['sign', 'verify']);
  return { publica: base64url(await crypto.subtle.exportKey('raw', par.publicKey)), privada: await crypto.subtle.exportKey('jwk', par.privateKey) };
}

// O endereço vem do celular. Sem esta lista, o servidor faria pedidos a qualquer lugar em nome de quem mandasse.
export function enderecoValido(x) {
  if (typeof x !== 'string' || x.length > 1000 || !URL.canParse(x)) return false;
  const url = new URL(x);
  return url.protocol === 'https:' && !url.port && !url.username && !url.password && ENTREGADORES.some((e) => e.test(url.hostname));
}

// A Apple pede para não assinar de novo a cada aviso: o mesmo passe serve até perto de vencer.
export async function passePara(origem, chaves, atual, agora = Date.now()) {
  if (atual && atual.vence > agora + 3600_000) return atual;
  const vence = agora + VALIDADE_DO_PASSE * 1000;
  const corpo = `${texto({ typ: 'JWT', alg: 'ES256' })}.${texto({ aud: origem, exp: Math.floor(vence / 1000), sub: CONTATO })}`;
  const chave = await crypto.subtle.importKey('jwk', chaves.privada, CURVA, false, ['sign']);
  const assinatura = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, chave, new TextEncoder().encode(corpo));
  return { autorizacao: `vapid t=${corpo}.${base64url(assinatura)}, k=${chaves.publica}`, vence };
}

const pedidoDeAviso = (endereco, { autorizacao }) => new Request(endereco, {
  method: 'POST',
  redirect: 'manual',
  signal: AbortSignal.timeout(PRAZO_DE_ENTREGA),
  headers: { TTL: String(VALIDADE_DO_AVISO), Urgency: 'high', Topic: 'decisao', Authorization: autorizacao },
});

// Devolve os endereços que o entregador disse que não existem mais e os passes, para guardar.
export async function entregar(enderecos, { chaves, passes: atuais }) {
  const mortos = [], passes = {};
  for (const origem of new Set(enderecos.map((e) => new URL(e).origin))) passes[origem] = await passePara(origem, chaves, atuais[origem]);
  await Promise.all(enderecos.map(async (endereco) => {
    try {
      const { status } = await fetch(pedidoDeAviso(endereco, passes[new URL(endereco).origin]));
      if (status === 404 || status === 410) mortos.push(endereco);
      else if (status >= 300) console.error('aviso', new URL(endereco).hostname, status);
    } catch (erro) {
      console.error('aviso', new URL(endereco).hostname, erro.message);
    }
  }));
  return { mortos, passes };
}
