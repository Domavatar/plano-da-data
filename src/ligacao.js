import { aplicar, momento, novoCodigo } from './comandos.js';
import { apagar, guardar, ler } from './guardar.js';

const SEM_ACESSO = 4001, LOJA_APAGADA = 4004, EXCESSO = 4008;
const ESPERA_MAXIMA = 15000;
const BATIMENTO = 25000;
const CODIGO = /^[\w-]{22}$/;

export const TEM_SERVIDOR = !location.hostname.endsWith('.github.io');
export const acessoGuardado = () => {
  const a = ler('ligacao');
  return a && CODIGO.test(a.loja) && CODIGO.test(a.chave) ? a : null;
};
export const novaLoja = (estado) => ({ loja: novoCodigo(), chave: novoCodigo(), dono: true, criar: { estado, fuso: Intl.DateTimeFormat().resolvedOptions().timeZone } });

// O código vai depois do #, que o navegador não manda para nenhum servidor.
export const convite = (loja, chave) => `${location.origin}/#loja=${loja}&chave=${chave}`;
export function lerConvite() {
  if (!location.hash.includes('chave=')) return null;
  const { hash } = location;
  history.replaceState(null, '', location.pathname);
  return conviteDe(hash);
}
export function conviteDe(link) {
  const p = new URLSearchParams(link.trim().slice(link.trim().indexOf('#') + 1));
  const [loja, chave] = [p.get('loja') ?? '', p.get('chave') ?? ''];
  return CODIGO.test(loja) && CODIGO.test(chave) ? { loja, chave } : null;
}

// Mostra na hora o que foi tocado e manda para o servidor; sem internet, os toques ficam numa fila guardada.
export function ligar(acesso, { aoMudar, aoSair, aoAvisar, aoRecusarAvisos }) {
  let ws = null, tentativa = 0, relogio = 0, ultimoSinal = 0, encerrada = false, dentro = false, trocando = false;
  let visto = ler('ligada');
  let fila = ler('fila') ?? [];

  const contexto = (c) => momento(c.em);
  function montar() {
    const estado = structuredClone(visto.estado);
    for (const c of fila) {
      // O que não couber mais no estado novo é recusado pelo servidor, que explica o motivo.
      try { aplicar(estado, c, contexto(c), visto.setor); } catch (erro) { console.warn(erro); }
    }
    return estado;
  }
  const mudou = () => visto && aoMudar(montar(), { setor: visto.setor, acessos: visto.acessos ?? [], ligados: visto.ligados ?? [], chaveDosAvisos: visto.chaveDosAvisos, dentro, pendentes: fila.length });
  const mandar = (m) => { if (dentro && ws.readyState === WebSocket.OPEN) { ws.send(JSON.stringify(m)); return true; } return false; };
  const mandarComando = (c) => mandar({ tipo: 'comando', comando: c, ha: Date.now() - c.em });
  const guardarFila = () => { if (!guardar('fila', fila)) aoAvisar('O navegador não deixou guardar. Não feche a página até a internet voltar.'); };

  function sair(motivo) {
    encerrar();
    const ultimo = visto && { ...montar(), setor: visto.setor, dono: acesso.dono };
    for (const k of ['ligacao', 'ligada', 'fila']) apagar(k);
    aoSair(motivo, ultimo);
  }
  function encerrar() {
    encerrada = true;
    clearTimeout(relogio);
    clearInterval(batimento);
    removeEventListener('online', jaVoltou);
    document.removeEventListener('visibilitychange', jaVoltou);
    ws?.close();
  }

  function receber(m) {
    if (m.tipo === 'chave') {
      acesso.chave = m.chave;
      guardar('ligacao', acesso);
      ws.close();
      return;
    }
    if (m.tipo === 'avisosRecusados') aoRecusarAvisos(m.motivo);
    if (m.tipo !== 'estado') return;
    const entrouAgora = !dentro;
    dentro = true;
    tentativa = 0;
    if (acesso.criar) {
      delete acesso.criar;
      guardar('ligacao', acesso);
    }
    if (m.recebido) {
      fila = fila.filter((c) => c.id !== m.recebido);
      guardarFila();
    }
    visto = { estado: m.estado, setor: m.setor, acessos: m.acessos, ligados: m.ligados, chaveDosAvisos: m.chaveDosAvisos };
    guardar('ligada', visto);
    if (entrouAgora) fila.forEach(mandarComando);
    if (m.erro) aoAvisar(m.erro);
    mudou();
  }

  function abrir() {
    clearTimeout(relogio);
    const meu = new WebSocket(`${location.origin.replace(/^http/, 'ws')}/loja/${acesso.loja}`);
    ws = meu;
    ultimoSinal = Date.now();
    trocando = false;
    meu.onopen = () => meu.send(JSON.stringify(acesso.criar ? { tipo: 'criar', chave: acesso.chave, ...acesso.criar } : { tipo: 'entrar', chave: acesso.chave }));
    meu.onmessage = ({ data }) => {
      if (ws !== meu) return;
      ultimoSinal = Date.now();
      if (data !== 'pong') receber(JSON.parse(data));
    };
    meu.onclose = ({ code }) => {
      if (ws !== meu || encerrada) return;
      dentro = false;
      if (code === SEM_ACESSO) return sair('Este celular foi desligado da loja. Peça um QR code novo ao gerente.');
      if (code === LOJA_APAGADA) return sair(acesso.criar ? 'O servidor recusou o cadastro. Nada foi enviado; confira os itens e tente de novo.' : 'A ligação entre os celulares foi encerrada.');
      if (code === EXCESSO && acesso.criar) return sair('O servidor não aceitou o cadastro agora. Nada mudou neste aparelho; tente de novo em alguns minutos.');
      relogio = setTimeout(abrir, Math.min(ESPERA_MAXIMA, 1000 * 2 ** tentativa++) * (0.5 + Math.random() / 2));
      mudou();
    };
  }
  // Wi-Fi que caiu não fecha a conexão sozinho: sem resposta ao sinal, ela é refeita.
  const batimento = setInterval(() => {
    if (Date.now() - ultimoSinal > BATIMENTO * 2.5) refazer();
    else if (ws.readyState === WebSocket.OPEN) ws.send('ping');
  }, BATIMENTO);
  function refazer() {
    const antigo = ws;
    ws = null;
    dentro = false;
    antigo.close();
    abrir();
    mudou();
  }
  function jaVoltou() {
    if (document.visibilityState !== 'visible') return;
    if (ws.readyState > WebSocket.OPEN) { tentativa = 0; abrir(); } else if (ws.readyState === WebSocket.OPEN) ws.send('ping');
  }
  addEventListener('online', jaVoltou);
  document.addEventListener('visibilitychange', jaVoltou);

  guardar('ligacao', acesso);
  abrir();
  // Quem chamou ainda não recebeu a ligação; o que está guardado aparece logo depois.
  queueMicrotask(() => encerrada || mudou());
  return {
    fazer(comando) {
      const c = { ...comando, em: Date.now() };
      const resposta = aplicar(montar(), c, contexto(c), visto.setor);
      if (resposta.erro) return resposta;
      fila.push(c);
      guardarFila();
      mandarComando(c);
      mudou();
      return resposta;
    },
    pedirLista: () => mandar({ tipo: 'estado' }),
    pedirAcesso(setor, trocar) {
      // Um segundo pedido antes da resposta invalidaria a chave que está a caminho.
      if (setor === null) {
        if (trocando) return;
        trocando = true;
      }
      mandar({ tipo: 'acesso', setor, trocar });
    },
    receberAvisos: (endereco, sim) => mandar({ tipo: 'receberAvisos', endereco, ligar: sim }),
    apagarLoja: () => mandar({ tipo: 'apagar' }),
    sair,
    encerrar,
    convitePara: (setor) => {
      const chave = setor === null ? acesso.chave : visto.acessos.find((a) => a.setor === setor)?.chave;
      return chave ? convite(acesso.loja, chave) : null;
    },
  };
}
