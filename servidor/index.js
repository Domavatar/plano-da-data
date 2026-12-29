import { DurableObject } from 'cloudflare:workers';
import { aplicar, comandoValido, momento, novoCodigo, virarDia, visaoDoSetor } from '../src/comandos.js';
import { diaValido, lojaValida, picoValido, setoresDa } from '../src/loja.js';
import { enderecoValido, entregar, novasChaves, VALIDADE_DO_AVISO } from './push.js';

const CODIGO = /^[\w-]{22}$/;
const MAXIMO_POR_MENSAGEM = 100_000;
const MAXIMO_GUARDADO = 1_500_000; // o Durable Object recusa valores acima de 2 MB
const MAXIMO_DE_CELULARES = 60;
const MAXIMO_NA_PORTA = 20;
const MENSAGENS_POR_MINUTO = 600;
const COMANDOS_POR_DIA = 3000; // a cota gratuita é uma só para todas as lojas
const PRAZO_PARA_ENTRAR = 10_000;
const DIA = 86_400_000;
const DIAS_SEM_USO = 60;
const DIAS_SEM_SEGUNDO_CELULAR = 2;
const CELULARES_COM_AVISO = 10;
const AVISOS_POR_DIA = 300;
const ENTRE_CHAMADAS = 2 * 60_000;
const COMANDOS_LEMBRADOS = 500;
// Códigos de fechamento que a página entende (src/ligacao.js).
const SEM_ACESSO = 4001, LOJA_APAGADA = 4004, EXCESSO = 4008;

export default {
  async fetch(pedido, env) {
    const url = new URL(pedido.url);
    const [, rota, codigo, resto] = url.pathname.split('/');
    if (rota !== 'loja' || resto !== undefined || !CODIGO.test(codigo ?? '')) return new Response('Não encontrado', { status: 404 });
    if (pedido.headers.get('Upgrade') !== 'websocket') return new Response('Use a página', { status: 426 });
    if (pedido.headers.get('Origin') !== url.origin) return new Response('Origem recusada', { status: 403 });
    const { success } = await env.LIMITE.limit({ key: pedido.headers.get('CF-Connecting-IP') ?? 'local' });
    if (!success) return new Response('Muitas tentativas', { status: 429 });
    return env.LOJA.getByName(codigo).fetch(pedido);
  },
};

function estadoInicial({ loja, dia, anterior, picos }, fuso) {
  momento(0, fuso); // fuso desconhecido lança erro aqui, antes de guardar
  if (typeof fuso !== 'string' || !lojaValida(loja) || !Array.isArray(picos) || !picos.every(picoValido)) return null;
  if ([dia, anterior].some((d) => d && !diaValido(d))) return null;
  return { loja, dia: dia ?? null, anterior: anterior ?? null, picos };
}

// Tocar de novo no mesmo produto troca a sugestão. Com decisão pendente, só chama outra vez quando o aviso
// anterior já venceu, porque ele pode não ter chegado.
function marcarChamada(antes, depois) {
  const { push } = depois;
  const pendentes = (g) => g.dia?.alertas.filter((a) => a.estado === 'aberto' && a.produto) ?? [];
  const jaEstavam = pendentes(antes);
  const agora = Date.now();
  const nova = pendentes(depois).find((a) => {
    if (jaEstavam.some((x) => x.id === a.id)) return false;
    const ultima = Object.hasOwn(push.chamadas, a.produto) ? push.chamadas[a.produto] : 0;
    return agora - ultima >= (jaEstavam.some((x) => x.produto === a.produto) ? VALIDADE_DO_AVISO * 1000 : ENTRE_CHAMADAS);
  });
  if (!nova || !push.enderecos.length || push.enviados >= AVISOS_POR_DIA) return false;
  push.enviados++;
  push.chamadas[nova.produto] = agora;
  return true;
}

// Uma loja. O estado inteiro é um valor só, relido quando o objeto acorda.
export class Loja extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.ritmo = { minuto: 0, n: 0 };
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    ctx.blockConcurrencyWhile(async () => { this.guardado = await ctx.storage.get('guardado'); });
  }

  fetch(pedido) {
    // Quem só conhece o endereço da loja não pode ocupar o lugar de quem tem a chave.
    const naPorta = this.abertas().filter(([, a]) => !a.entrou);
    const atrasados = naPorta.filter(([, a]) => Date.now() - a.desde > PRAZO_PARA_ENTRAR);
    for (const [ws] of atrasados) this.expulsar(ws, SEM_ACESSO, 'Não entrou a tempo');
    if (this.ligados().length >= MAXIMO_DE_CELULARES || naPorta.length - atrasados.length >= MAXIMO_NA_PORTA) return new Response('Celulares demais nesta loja', { status: 503 });
    const [cliente, servidor] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(servidor);
    servidor.serializeAttachment({ entrou: false, desde: Date.now(), ip: pedido.headers.get('CF-Connecting-IP') ?? 'local' });
    return new Response(null, { status: 101, webSocket: cliente });
  }

  async webSocketMessage(ws, bruto) {
    const acesso = ws.deserializeAttachment();
    if (acesso.fora) return undefined;
    if (typeof bruto !== 'string' || bruto.length > MAXIMO_POR_MENSAGEM || !this.dentroDoRitmo()) return this.expulsar(ws, EXCESSO, 'Mensagens demais');
    let m;
    try { m = JSON.parse(bruto); } catch { return this.expulsar(ws, EXCESSO, 'Mensagem ilegível'); }
    if (!acesso.entrou) return this.entrar(ws, m);
    if (m?.tipo === 'comando') return this.comando(ws, acesso, m);
    if (m?.tipo === 'estado') {
      if (this.virar(this.guardado)) { await this.salvar(); return this.avisarTodos(); }
      return this.mostrar(ws);
    }
    if (acesso.setor !== null) return undefined;
    if (m?.tipo === 'acesso') return this.acesso(ws, m);
    if (m?.tipo === 'receberAvisos') return this.receberAvisos(ws, m);
    if (m?.tipo === 'apagar') return this.apagar();
    return undefined;
  }
  webSocketClose(ws) {
    if (this.guardado && ws.deserializeAttachment().entrou) this.avisarTodos({ soGerente: true, menos: ws });
  }

  dentroDoRitmo() {
    const minuto = Math.floor(Date.now() / 60_000);
    if (this.ritmo.minuto !== minuto) this.ritmo = { minuto, n: 0 };
    return ++this.ritmo.n <= MENSAGENS_POR_MINUTO;
  }
  // Um cliente malicioso pode ignorar o fechamento e continuar mandando; a marca faz o servidor não ouvir mais.
  expulsar(ws, codigo, motivo) {
    ws.serializeAttachment({ entrou: false, fora: true });
    ws.close(codigo, motivo);
  }
  agora(ha = 0) { return momento(Date.now() - ha, this.guardado.fuso); }

  async entrar(ws, m) {
    const chave = typeof m?.chave === 'string' && CODIGO.test(m.chave) ? m.chave : null;
    if (!chave) return this.expulsar(ws, SEM_ACESSO, 'Sem acesso');
    let mudou = false;
    // Quem cria repete o pedido se a conexão cair antes da resposta; a loja que já existe só abre com a chave.
    if (!this.guardado) {
      if (m.tipo !== 'criar') return this.expulsar(ws, LOJA_APAGADA, 'Loja não encontrada');
      const { success } = await this.env.LIMITE_DE_LOJAS.limit({ key: ws.deserializeAttachment().ip });
      if (!success) return this.expulsar(ws, EXCESSO, 'Lojas demais');
      let inicial = null;
      try { inicial = estadoInicial(m.estado, m.fuso); } catch { /* cadastro ilegível é recusado abaixo */ }
      if (!inicial) return this.expulsar(ws, LOJA_APAGADA, 'Cadastro recusado');
      this.guardado = { ...inicial, fuso: m.fuso, acessos: { gerente: chave, proxima: null, setores: [] }, vistos: [], comandos: 0, emUso: false, push: { chaves: await novasChaves(), passes: {}, enderecos: [], enviados: 0, chamadas: {} } };
      mudou = true;
    }
    const { acessos } = this.guardado;
    let setor;
    if (chave === acessos.gerente) setor = null;
    else if (chave === acessos.proxima) {
      // A chave antiga só deixa de valer quando a nova chega ao aparelho que a pediu. O celular de gerente
      // que se perdeu também conhecia as chaves dos setores, então elas caem junto.
      Object.assign(acessos, { gerente: chave, proxima: null, setores: [] });
      this.guardado.push.enderecos = [];
      this.desligar();
      setor = null;
      mudou = true;
    } else setor = acessos.setores.find((a) => a.chave === chave)?.setor;
    if (setor === undefined) return this.expulsar(ws, SEM_ACESSO, 'Sem acesso');
    ws.serializeAttachment({ entrou: true, setor });
    if (!this.guardado.emUso && this.ligados().length > 1) this.guardado.emUso = mudou = true;
    if (this.virar(this.guardado) || mudou) await this.salvar();
    return this.avisarTodos();
  }
  virar(guardado) {
    const virou = virarDia(guardado, this.agora().hoje);
    if (virou) {
      guardado.comandos = 0;
      Object.assign(guardado.push, { enviados: 0, chamadas: {} });
    }
    return virou;
  }

  async comando(ws, { setor }, { comando: c, ha }) {
    if (!comandoValido(c)) return this.expulsar(ws, EXCESSO, 'Pedido ilegível');
    if (this.guardado.vistos.includes(c.id)) return this.mostrar(ws, { recebido: c.id });
    // Um erro no meio não pode deixar a loja com metade da mudança.
    const antes = this.guardado;
    const novo = structuredClone(antes);
    this.virar(novo);
    if (++novo.comandos > COMANDOS_POR_DIA) return this.mostrar(ws, { recebido: c.id, erro: 'A loja passou do limite de toques de hoje.' });
    const atraso = Number.isFinite(ha) ? Math.min(3 * DIA, Math.max(0, ha)) : 0;
    let resposta;
    try {
      resposta = aplicar(novo, c, this.agora(atraso), setor);
    } catch (erro) {
      console.error('comando', c.tipo, erro.message);
      resposta = { erro: 'Não deu para fazer isso agora.' };
    }
    if (resposta.erro) return this.mostrar(ws, { recebido: c.id, erro: resposta.erro });
    // Conta antes de guardar: o objeto pode dormir logo depois de responder.
    const chamar = setor !== null && marcarChamada(antes, novo);
    novo.vistos = [...novo.vistos, c.id].slice(-COMANDOS_LEMBRADOS);
    try {
      if (JSON.stringify(novo).length > MAXIMO_GUARDADO) throw new Error('estado grande demais');
      await this.salvar(novo);
    } catch (erro) {
      console.error('guardar', c.tipo, erro.message);
      return this.mostrar(ws, { recebido: c.id, erro: 'O servidor não conseguiu guardar isso.' });
    }
    if (chamar) this.ctx.waitUntil(this.chamarGerentes());
    return this.avisarTodos({ de: ws, recebido: c.id });
  }

  async receberAvisos(ws, { endereco, ligar }) {
    const recusar = (motivo) => ws.send(JSON.stringify({ tipo: 'avisosRecusados', motivo }));
    if (!enderecoValido(endereco)) return recusar('Este navegador não é aceito para receber avisos. Tente com o Chrome.');
    const { push } = this.guardado;
    if (push.enderecos.includes(endereco) === (ligar === true)) return undefined;
    const outros = push.enderecos.filter((e) => e !== endereco);
    if (ligar === true && outros.length >= CELULARES_COM_AVISO) return recusar(`A loja já tem ${CELULARES_COM_AVISO} celulares recebendo avisos.`);
    push.enderecos = ligar === true ? [...outros, endereco] : outros;
    return this.salvar();
  }
  async chamarGerentes() {
    const { push } = this.guardado;
    const { mortos, passes } = await entregar(push.enderecos, push);
    // Durante a entrega a loja pode ter mudado ou sido apagada.
    if (!this.guardado) return;
    const atual = this.guardado.push;
    if (!mortos.length && Object.keys(passes).every((o) => atual.passes[o]?.vence === passes[o].vence)) return;
    atual.passes = passes;
    atual.enderecos = atual.enderecos.filter((e) => !mortos.includes(e));
    await this.salvar();
  }

  async acesso(ws, { setor, trocar }) {
    const { acessos, loja } = this.guardado;
    if (setor === null) {
      acessos.proxima = novoCodigo();
      await this.salvar();
      return ws.send(JSON.stringify({ tipo: 'chave', chave: acessos.proxima }));
    }
    if (!setoresDa(loja).includes(setor)) return undefined;
    const atual = acessos.setores.find((a) => a.setor === setor);
    if (atual && trocar === true) {
      atual.chave = novoCodigo();
      this.desligar(setor);
    } else if (!atual) acessos.setores.push({ setor, chave: novoCodigo() });
    await this.salvar();
    return this.avisarTodos({ soGerente: true });
  }
  // Sem setor, desliga todos.
  desligar(setor) {
    for (const [ws, a] of this.ligados()) if (setor === undefined || a.setor === setor) this.expulsar(ws, SEM_ACESSO, 'Acesso trocado');
  }

  async apagar() {
    this.guardado = undefined;
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
    for (const [ws] of this.abertas()) this.expulsar(ws, LOJA_APAGADA, 'Loja apagada');
  }
  async alarm() {
    // A lista só vira de dia quando alguém abre a loja, então a data dela diz quando foi o último uso.
    const { dia, emUso } = this.guardado;
    const faltam = (dia.data + 1 + (emUso ? DIAS_SEM_USO : DIAS_SEM_SEGUNDO_CELULAR)) * DIA - Date.now();
    if (faltam > 0) return this.ctx.storage.setAlarm(Date.now() + faltam);
    return this.apagar();
  }

  // A memória só muda depois do disco; senão o celular ouviria "recebido" de algo que se perdeu.
  async salvar(novo = this.guardado) {
    await this.ctx.storage.put('guardado', novo);
    this.guardado = novo;
    if (await this.ctx.storage.getAlarm() === null) await this.ctx.storage.setAlarm(Date.now() + DIAS_SEM_SEGUNDO_CELULAR * DIA);
  }

  abertas() {
    return this.ctx.getWebSockets().filter((ws) => ws.readyState === WebSocket.OPEN).map((ws) => [ws, ws.deserializeAttachment()]).filter(([, a]) => !a.fora);
  }
  ligados() { return this.abertas().filter(([, a]) => a.entrou); }
  mostrar(ws, extra = {}, menos = null) {
    const { setor } = ws.deserializeAttachment();
    const { loja, dia, anterior, picos, acessos } = this.guardado;
    const mensagem = { tipo: 'estado', setor, ...extra };
    if (setor !== null) mensagem.estado = visaoDoSetor(this.guardado, setor);
    else {
      mensagem.estado = { loja, dia, anterior, picos };
      mensagem.acessos = acessos.setores;
      mensagem.chaveDosAvisos = this.guardado.push.chaves.publica;
      mensagem.ligados = this.ligados().filter(([w]) => w !== menos).map(([, a]) => a.setor);
    }
    try { ws.send(JSON.stringify(mensagem)); } catch { /* conexão que caiu recebe tudo ao voltar */ }
  }
  avisarTodos({ de, recebido, soGerente, menos } = {}) {
    for (const [ws, a] of this.ligados()) {
      if (ws !== menos && !(soGerente && a.setor !== null)) this.mostrar(ws, ws === de ? { recebido } : {}, menos);
    }
  }
}
