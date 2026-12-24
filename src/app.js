import { DATAS } from './calculo.js';
import { csvDeExemplo } from './exemplo.js';
import { guardar, ler } from './guardar.js';
import { importar, lerCabecalho } from './importar.js';
import { erroDaPessoa, erroDaRotina, erroDoProduto, lojaDeExemplo, lojaValida, picoDoDia, picoDoPlano, picoValido, setoresDa } from './loja.js';
import * as op from './operacao.js';
import { montarPlano } from './plano.js';
import * as simulador from './simulador.js';
import { comSemana } from './tarefas.js';

const $ = (id) => document.getElementById(id);
const agora = () => new Date();
const hoje = () => { const d = agora(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000; };
const reais = (x) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(x);
const PASSO_MS = { 1: 450, 3: 150 };
const SIGLAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

// modo: inicio | loja | simulacao
const app = { modo: 'inicio', aba: 'painel', setor: null, loja: null, dia: null, sim: null, picos: [], tocando: false, velocidade: 1 };

function h(tag, props = {}, ...filhos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v;
    else if (k in e && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...filhos.flat().filter((x) => x !== null && x !== undefined && x !== false));
  return e;
}
const botao = (id, texto, acao, extra = {}) => h('button', { id, type: 'button', onclick: acao, ...extra }, texto);

const naSimulacao = () => app.modo === 'simulacao';
function horaAtual() {
  if (naSimulacao()) return app.sim.fim ? app.loja.fecha : Math.max(simulador.INICIO, app.sim.hora - simulador.PASSO);
  if (app.dia.data < hoje()) return app.loja.fecha;
  const d = agora();
  return d.getHours() * 60 + d.getMinutes();
}

function avisar(texto) {
  $('aviso-geral').textContent = texto;
  $('aviso-geral').hidden = false;
  clearTimeout(avisar.tempo);
  avisar.tempo = setTimeout(() => ($('aviso-geral').hidden = true), 6000);
}
function salvar() {
  if (naSimulacao()) return;
  if (!(guardar('loja', app.loja) && guardar('dia', app.dia))) avisar('O navegador não deixou guardar. Se fechar a página, o que você marcou se perde.');
}
function mudar(acao) {
  acao();
  salvar();
  desenhar();
}

const novoDia = (data) => op.abrirDia(app.loja, data, picoDoDia(app.picos, data, app.loja));
function abrirLoja() {
  app.modo = 'loja';
  app.aba = 'painel';
  app.setor = null;
  const dia = ler('dia');
  app.dia = Number.isInteger(dia?.data) && Array.isArray(dia.tarefas) && !(dia.fechamento && dia.data < hoje()) && dia.data <= hoje() ? dia : novoDia(hoje());
  salvar();
  desenhar();
}

function comecarSimulacao() {
  const ano = agora().getFullYear();
  const domingo = DATAS.pascoa(ano) > hoje() + 7 ? DATAS.pascoa(ano) : DATAS.pascoa(ano + 1);
  const texto = csvDeExemplo(hoje());
  const plano = montarPlano(importar(texto, lerCabecalho(texto)), 'pascoa', new Date(domingo * 86400000).getUTCFullYear());
  app.picosDaSimulacao = [picoDoPlano(plano, 'simulacao', 'Páscoa')];
  app.loja = lojaDeExemplo();
  app.modo = 'simulacao';
  app.setor = 'Padaria';
  simularDia(domingo - 1, simulador.criarSimulacao);
}
function simularDia(data, criar) {
  const pico = picoDoDia(app.picosDaSimulacao, data, app.loja);
  const copia = structuredClone(app.loja);
  app.semReagir = simulador.rodar(criar(copia, op.abrirDia(copia, data, pico)), false);
  app.dia = op.abrirDia(app.loja, data, pico);
  app.sim = criar(app.loja, app.dia);
  Object.assign(app, { aba: 'painel', tocando: true });
  desenhar();
  scrollTo(0, 0);
}
const decisaoPendente = () => app.dia.alertas.some((a) => a.estado === 'aberto');
function bater() {
  if (!naSimulacao() || !app.tocando || app.sim.fim || decisaoPendente()) return;
  const mudou = simulador.avancar(app.sim);
  app.setor = app.dia.alertas.find((a) => a.estado === 'aberto')?.setor ?? app.setor;
  if (app.sim.fim) {
    op.fecharDia(app.loja, app.dia, simulador.sobrasReais(app.sim));
    app.aba = 'fechamento';
    app.tocando = false;
  }
  if (mudou || app.sim.fim) desenhar();
  else atualizarRelogio();
}
function ligarRelogio() {
  clearInterval(ligarRelogio.id);
  ligarRelogio.id = setInterval(bater, PASSO_MS[app.velocidade]);
}
function atualizarRelogio() {
  const r = $('relogio');
  if (r) r.textContent = op.relogio(horaAtual());
}

function sair() {
  Object.assign(app, { modo: 'inicio', sim: null, dia: null, tocando: false });
  const guardada = ler('loja');
  app.loja = lojaValida(guardada) ? guardada : null;
  desenhar();
  scrollTo(0, 0);
}

function telaInicial() {
  return [
    h('section', { class: 'abertura' },
      h('h1', {}, 'A loja cheia, sem ninguém perdido'),
      h('p', {}, 'Cada setor recebe a lista do dia. Quando algo acaba, sobra ou alguém falta, a ferramenta diz o que fazer na hora e corrige a lista de amanhã.'),
      h('div', { class: 'acoes' },
        botao('simular', 'Viver um sábado de Páscoa', comecarSimulacao),
        app.loja
          ? botao('entrar', `Abrir ${app.loja.nome}`, abrirLoja, { class: 'secundario' })
          : botao('criar', 'Usar na minha loja', () => {
            app.loja = { ...lojaDeExemplo(), nome: 'Minha loja' };
            abrirLoja();
            app.aba = 'loja';
            desenhar();
          }, { class: 'secundario' })),
      h('p', { class: 'nota' }, 'A simulação dura poucos minutos: um mercado inventado, com produto acabando antes da hora e um funcionário que falta. Você é o gerente.')),
    h('section', {},
      h('h2', {}, 'Uma data forte está chegando?'),
      h('p', {}, 'Envie as vendas do ano passado e veja o que pedir ao fornecedor e até quando. Esse movimento também entra na lista de cada dia.'),
      h('a', { href: 'datas.html', class: 'botao secundario' }, 'Planejar uma data')),
  ];
}

function barraDaSimulacao() {
  const { sim } = app;
  const espera = decisaoPendente();
  return h('div', { class: 'barra' },
    h('div', {}, h('strong', { id: 'relogio' }, op.relogio(horaAtual())),
      h('span', {}, sim.fim ? 'Loja fechada' : espera ? 'O relógio espera a sua decisão' : app.tocando ? 'Simulação andando' : 'Simulação parada')),
    !sim.fim && h('div', { class: 'acoes' },
      botao('tocar', app.tocando ? 'Pausar' : 'Continuar', () => { app.tocando = !app.tocando; desenhar(); }, { class: 'secundario' }),
      botao('rapido', app.velocidade === 1 ? 'Acelerar' : 'Velocidade normal', () => { app.velocidade = app.velocidade === 1 ? 3 : 1; ligarRelogio(); desenhar(); }, { class: 'secundario' })));
}

function cartaoDeDecisao(a) {
  const decidir = (sim) => () => mudar(() => op.decidir(app.loja, app.dia, a.id, sim, horaAtual()));
  return h('article', { class: 'decisao' },
    h('p', { class: 'quando' }, `${op.relogio(a.hora)}, ${a.setor}`),
    h('h3', {}, a.titulo),
    h('p', {}, a.texto),
    h('div', { class: 'acoes' },
      botao(`sim-${a.id}`, a.botao, decidir(true)),
      botao(`nao-${a.id}`, 'Agora não', decidir(false), { class: 'secundario' })));
}

function cartaoDoSetor(setor, hora) {
  const { loja, dia } = app;
  const tarefas = dia.tarefas.filter((t) => t.setor === setor && !t.cancelada && !t.adiada);
  const feitas = tarefas.filter((t) => t.feita !== null).length;
  const atrasadas = tarefas.filter((t) => op.atrasada(t, hora)).length;
  const faltando = loja.produtos.filter((p) => p.setor === setor && op.semEstoque(dia, p, hora)).map((p) => p.nome);
  const pessoas = op.equipeDoSetor(loja, dia, setor).filter((p) => p.entra <= hora && hora < p.sai).map((p) => p.nome);
  const estado = faltando.length ? `Acabou: ${faltando.join(', ')}` : atrasadas ? `${atrasadas} ${atrasadas === 1 ? 'tarefa atrasada' : 'tarefas atrasadas'}` : 'Em dia';
  return botao(`setor-${setor}`, [
    h('strong', {}, setor),
    h('span', { class: faltando.length || atrasadas ? 'alerta' : 'ok' }, estado),
    h('span', { class: 'nota' }, `${feitas} de ${tarefas.length} tarefas. ${pessoas.length ? pessoas.join(', ') : 'Ninguém neste horário'}`),
  ], () => { app.setor = setor; app.aba = 'setor'; desenhar(); }, { class: `cartao-setor${app.setor === setor ? ' ativo' : ''}` });
}

function painel(hora) {
  const { loja, dia } = app;
  const abertos = dia.alertas.filter((a) => a.estado === 'aberto');
  const informados = dia.alertas.filter((a) => a.estado === 'informado').slice(-2).reverse();
  const perdido = loja.produtos.reduce((s, p) => s + (dia.previsao[p.id] === undefined ? 0 : op.naoVendido(loja, dia, p, hora) * p.preco), 0);
  return h('div', { class: 'coluna painel' },
    h('h2', {}, 'Precisa de você'),
    abertos.length ? abertos.map(cartaoDeDecisao) : h('p', { class: 'vazio' }, 'Nenhuma decisão pendente. Quando um setor avisar que algo acabou, a sugestão aparece aqui.'),
    informados.map((a) => h('p', { class: 'informado' }, h('strong', {}, `${op.relogio(a.hora)} ${a.titulo}. `), a.texto)),
    h('p', { class: 'perdido' }, 'Venda perdida até agora por falta de produto, estimada: ', h('strong', {}, reais(perdido))),
    h('h2', {}, 'Setores'),
    h('div', { class: 'setores' }, setoresDa(loja).map((s) => cartaoDoSetor(s, hora))),
    dia.registro.length > 0 && h('details', { id: 'registro', open: app.registroAberto, ontoggle: (e) => (app.registroAberto = e.target.open) },
      h('summary', {}, 'O que aconteceu hoje'),
      h('ol', { class: 'registro' }, dia.registro.toReversed().slice(0, 30).map((r) => h('li', {}, h('span', { class: 'quando' }, op.relogio(r.hora)), r.texto)))));
}

function itemDaLista(t, hora) {
  const { loja, dia } = app;
  const p = t.produto && loja.produtos.find((x) => x.id === t.produto);
  if (t.produto && !p) return null;
  const travado = naSimulacao() || dia.fechamento;
  const titulo = p ? `${p.nome}: ${op.emLotes(t.qtd, p)}` : t.titulo;
  const comecar = p && t.feita === null && p.preparo ? `Comece às ${op.relogio(t.hora - p.preparo)}` : null;
  return h('li', { class: `${t.feita !== null ? 'feita' : op.atrasada(t, hora) ? 'atrasada' : ''}${t.extra && t.feita === null ? ' extra' : ''}` },
    h('div', {},
      h('span', { class: 'quando' }, t.feita !== null ? `Feito às ${op.relogio(t.feita)}` : `${p ? 'Pronto às' : 'Às'} ${op.relogio(t.hora)}`),
      h('strong', {}, titulo),
      h('span', { class: 'nota' }, [t.extra && t.feita === null ? 'Pedido do gerente' : null, comecar].filter(Boolean).join('. '))),
    !travado && (t.feita === null
      ? botao(`feito-${t.id}`, 'Feito', () => mudar(() => op.concluir(loja, dia, t.id, horaAtual())), { 'aria-label': `Feito: ${titulo}` })
      : botao(`desfazer-${t.id}`, 'Desfazer', () => mudar(() => op.desfazer(dia, t.id)), { class: 'secundario', 'aria-label': `Desfazer: ${titulo}` })));
}

function telaDoSetor(hora) {
  const { loja, dia } = app;
  const setores = setoresDa(loja);
  if (!setores.includes(app.setor)) app.setor = setores[0];
  const { setor } = app;
  const minhas = dia.tarefas.filter((t) => t.setor === setor && !t.cancelada);
  const [abertas, feitas, adiadas] = [minhas.filter((t) => t.feita === null && !t.adiada), minhas.filter((t) => t.feita !== null), minhas.filter((t) => t.adiada && t.feita === null)];
  const pessoas = op.equipeDoSetor(loja, dia, setor);
  const produtos = loja.produtos.filter((p) => p.setor === setor && dia.previsao[p.id] !== undefined);
  const avisarProduto = (p, tipo) => () => mudar(() => {
    const a = op.avisar(loja, dia, p.id, tipo, horaAtual());
    avisar(a ? 'Avisado. A sugestão já está com o gerente.' : 'Esse aviso já foi dado.');
  });
  return h('div', { class: 'coluna celular' },
    h('label', { class: 'campo' }, 'Celular do setor',
      h('select', { id: 'escolher-setor', onchange: (e) => { app.setor = e.target.value; desenhar(); } }, setores.map((s) => h('option', { value: s, selected: s === setor }, s)))),
    h('p', { class: 'nota' }, pessoas.length ? pessoas.map((p) => `${p.nome} ${op.relogio(p.entra)}-${op.relogio(p.sai)}${p.emprestada ? ' (cobrindo)' : ''}`).join(', ') : 'Ninguém escalado hoje.'),
    h('h2', {}, 'Para fazer'),
    abertas.length ? h('ul', { class: 'lista' }, abertas.map((t) => itemDaLista(t, hora))) : h('p', { class: 'vazio' }, 'Tudo feito.'),
    adiadas.length > 0 && h('p', { class: 'nota' }, `Ficou para amanhã: ${adiadas.map((t) => t.titulo).join(', ')}.`),
    produtos.length > 0 && !dia.fechamento && h('div', {}, h('h2', {}, 'Avisar o gerente'),
      naSimulacao() && h('p', { class: 'nota' }, 'Na simulação, a equipe avisa sozinha.'),
      produtos.map((p) => h('div', { class: 'produto' },
        h('strong', {}, p.nome, op.semEstoque(dia, p, hora) && h('span', { class: 'alerta' }, ' acabou')),
        h('div', { class: 'toques' }, [['acabou', 'Acabou'], ['acabando', 'Acabando'], ['parado', 'Parado']].map(([tipo, rotulo]) =>
          botao(`${tipo}-${p.id}`, rotulo, avisarProduto(p, tipo), { class: 'secundario', disabled: naSimulacao() || (tipo === 'acabou' && op.semEstoque(dia, p, hora)), 'aria-label': `${p.nome}: ${rotulo}` })))))),
    feitas.length > 0 && h('details', { open: app.feitasAbertas, ontoggle: (e) => (app.feitasAbertas = e.target.open) },
      h('summary', {}, `Já feitas (${feitas.length})`), h('ul', { class: 'lista' }, feitas.map((t) => itemDaLista(t, hora)))));
}

function telaDaEquipe(hora) {
  const { loja, dia } = app;
  return h('div', { class: 'coluna' },
    h('h2', {}, 'Quem está hoje'),
    dia.alertas.filter((a) => a.estado === 'aberto' && a.pessoa).map(cartaoDeDecisao),
    dia.alertas.filter((a) => a.estado === 'informado' && a.pessoa && dia.ausentes.includes(a.pessoa)).map((a) => h('p', { class: 'informado' }, h('strong', {}, `${a.titulo}. `), a.texto)),
    h('ul', { class: 'lista' }, loja.equipe.map((p) => {
      const troca = dia.trocas.find((t) => t.pessoa === p.id);
      const ausente = dia.ausentes.includes(p.id);
      const folga = !ausente && !op.disponivel(p, dia);
      const estado = folga ? 'De folga' : ausente ? 'Faltou' : troca ? `Cobrindo ${troca.para} das ${op.relogio(troca.das)} às ${op.relogio(troca.ate)}` : `${op.relogio(p.entra)} às ${op.relogio(p.sai)}`;
      return h('li', { class: ausente ? 'atrasada' : '' },
        h('div', {}, h('strong', {}, p.nome), h('span', { class: 'nota' }, `${p.setor}. ${estado}`)),
        !naSimulacao() && !folga && !dia.fechamento && (ausente
          ? botao(`veio-${p.id}`, 'Chegou', () => mudar(() => op.voltar(dia, p.id)), { class: 'secundario', 'aria-label': `${p.nome} chegou` })
          : botao(`faltou-${p.id}`, 'Faltou', () => mudar(() => op.faltar(loja, dia, p.id, hora)), { class: 'secundario', 'aria-label': `${p.nome} faltou` })));
    })));
}

const motivo = (x) => {
  if (x.acabouAs === null) return x.sobra > 0 ? `sobrou ${op.quantidade(x.sobra, produtoDe(x))}` : 'vendeu tudo sem avisar falta';
  const seguidos = op.diasSeguidosAcabando(app.loja, x.produto);
  return `acabou às ${op.relogio(x.acabouAs)}${seguidos > 1 ? `, ${seguidos} dias seguidos` : ''}`;
};
const produtoDe = (x) => app.loja.produtos.find((p) => p.id === x.produto);

function telaDoFechamento() {
  const { loja, dia } = app;
  const f = dia.fechamento;
  if (!f) {
    if (naSimulacao()) return h('div', { class: 'coluna' }, h('h2', {}, 'Fechamento'), h('p', { class: 'vazio' }, 'Aparece sozinho quando a loja fechar, às 21h.'));
    const campos = new Map();
    const erro = h('p', { class: 'erro', role: 'alert', hidden: true });
    const vendidos = loja.produtos.filter((p) => op.entregue(dia, p) > 0);
    return h('div', { class: 'coluna' }, h('h2', {}, 'Fechar o dia'),
      h('p', {}, 'Diga quanto sobrou de cada produto. Escreva 0 se não sobrou nada e deixe em branco o que não contou.'),
      vendidos.length ? h('div', { class: 'campos' }, vendidos.map((p) => {
        const campo = h('input', { id: `sobra-${p.id}`, type: 'text', inputmode: 'decimal', placeholder: p.unidade });
        campos.set(p, campo);
        return h('label', {}, `${p.nome} (de ${op.quantidade(op.entregue(dia, p), p)})`, campo);
      })) : h('p', { class: 'vazio' }, 'Nenhuma leva foi marcada como feita, então ainda não há o que contar.'),
      erro,
      vendidos.length > 0 && botao('fechar', 'Fechar o dia', () => {
        const sobras = {};
        for (const [p, campo] of campos) {
          if (!campo.value.trim()) continue;
          const x = lerNumero(campo.value);
          if (!(x >= 0 && x <= op.entregue(dia, p) + 1e-9)) {
            erro.textContent = `${p.nome}: a sobra precisa ser um número entre 0 e ${op.quantidade(op.entregue(dia, p), p)}.`;
            erro.hidden = false;
            campo.focus();
            return;
          }
          sobras[p.id] = x;
        }
        mudar(() => op.fecharDia(loja, dia, sobras));
      }),
      historico());
  }
  const mudancas = f.porProduto.filter((x) => produtoDe(x) && Math.abs(x.mudanca) >= 0.02).sort((a, b) => Math.abs(b.mudanca) - Math.abs(a.mudanca));
  const amanha = dia.data + 1;
  const picos = naSimulacao() ? app.picosDaSimulacao : app.picos;
  const lista = op.abrirDia(loja, amanha, picoDoDia(picos, amanha, loja));
  return h('div', { class: 'coluna' },
    h('h2', {}, 'Como foi o dia'),
    naSimulacao() ? comparacao() : h('p', { class: 'perdido' }, 'Jogado fora, a preço de custo: ', h('strong', {}, reais(f.perda)), '. Venda perdida por falta, estimada: ', h('strong', {}, reais(f.perdido)), '.'),
    h('h2', {}, 'O que muda na próxima lista'),
    mudancas.length ? h('ul', { class: 'mudancas' }, mudancas.map((x) => h('li', {},
      h('strong', { class: x.mudanca > 0 ? 'sobe' : 'desce' }, `${x.mudanca > 0 ? '+' : '-'}${Math.round(Math.abs(x.mudanca) * 100)}%`), ` ${produtoDe(x).nome}: ${motivo(x)}`)))
      : h('p', { class: 'vazio' }, 'O dia saiu perto do previsto. A lista continua igual.'),
    naSimulacao() && !app.segundoDia && botao('continuar', 'Viver o domingo com a lista corrigida', () => {
      app.segundoDia = true;
      simularDia(amanha, (l, d) => simulador.criarSimulacao(l, d, { falta: null }));
    }),
    naSimulacao() && botao('minha', 'Voltar ao início', () => { app.segundoDia = false; sair(); }, { class: 'secundario' }),
    h('details', {}, h('summary', {}, `Ver a lista de ${comSemana(amanha)}`),
      h('ul', { class: 'lista' }, lista.tarefas.map((t) => {
        const p = produtoDe(t);
        return h('li', {}, h('div', {}, h('span', { class: 'quando' }, `${op.relogio(t.hora)}, ${t.setor}`), h('strong', {}, p ? `${p.nome}: ${op.emLotes(t.qtd, p)}` : t.titulo)));
      }))),
    !naSimulacao() && historico());
}

function comparacao() {
  const com = simulador.resultado(app.sim), sem = app.semReagir;
  const linha = (nome, r) => h('tr', {}, h('th', { scope: 'row' }, nome), h('td', {}, reais(r.perdido)), h('td', {}, reais(r.sobra)));
  return h('div', {},
    h('div', { class: 'rolagem' }, h('table', { class: 'comparacao' },
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'O mesmo dia'), h('th', { scope: 'col' }, 'Deixou de vender'), h('th', { scope: 'col' }, 'Sobrou, a custo'))),
      h('tbody', {}, linha('Sem ninguém reagir', sem), linha('Com as suas decisões', com)))),
    h('p', { class: 'nota' }, 'Mercado, vendas e surpresas são inventados. O resultado mostra como a ferramenta funciona, não quanto a sua loja ganharia.'));
}

function historico() {
  const dias = app.loja.historico.slice(-7).reverse();
  if (!dias.length) return null;
  return h('div', {}, h('h2', {}, 'Últimos dias'), h('div', { class: 'rolagem' }, h('table', {},
    h('thead', {}, h('tr', {}, ['Dia', 'Jogado fora', 'Venda perdida (estimada)'].map((t) => h('th', { scope: 'col' }, t)))),
    h('tbody', {}, dias.map((d) => h('tr', {}, h('th', { scope: 'row' }, comSemana(d.data)), h('td', {}, reais(d.perda)), h('td', {}, reais(d.perdido))))))));
}

const lerNumero = (s) => (/^\d+([.,]\d+)?$/.test(s.trim()) ? Number(s.trim().replace(',', '.')) : NaN);
const lerHora = (s) => {
  const m = /^(\d{1,2})(?:[:h](\d{2})?)?$/.exec(s.trim());
  return m && Number(m[1]) < 24 && Number(m[2] ?? 0) < 60 ? Number(m[1]) * 60 + Number(m[2] ?? 0) : NaN;
};
const escreverHora = (min) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
const separar = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);
const escreverNumero = (x) => String(x).replace('.', ',');
const TIPOS = {
  texto: { ler: (s) => s.trim(), escrever: (x) => x },
  numero: { ler: lerNumero, escrever: escreverNumero },
  hora: { ler: lerHora, escrever: escreverHora },
  horas: { ler: (s) => separar(s).map(lerHora), escrever: (v) => v.map(escreverHora).join(', ') },
  nomes: { ler: separar, escrever: (v) => v.join(', ') },
  dias: { ler: (s) => separar(s).map((x) => SIGLAS.findIndex((d) => d[0] === x[0]?.toLowerCase() && d.slice(0, 2).replace('á', 'a') === x.slice(0, 2).toLowerCase().replace('á', 'a'))), escrever: (v) => v.map((d) => SIGLAS[d]).join(', ') },
  simNao: {},
};
const EDITORES = {
  produtos: { titulo: 'Produtos', novo: 'Adicionar produto', erro: erroDoProduto, modelo: { nome: 'Produto novo', setor: 'Padaria', unidade: 'un', lote: 'leva', tamanhoLote: 10, preco: 10, custo: 5, vendaComum: 20, preparo: 30, horarios: [420, 900] },
    campos: [['nome', 'Nome', 'texto'], ['setor', 'Setor', 'texto'], ['vendaComum', 'Venda num dia comum', 'numero'], ['unidade', 'Unidade', 'texto'], ['lote', 'Nome da leva', 'texto'], ['tamanhoLote', 'Quanto rende uma leva', 'numero'], ['preco', 'Preço de venda (R$)', 'numero'], ['custo', 'Custo (R$)', 'numero'], ['preparo', 'Preparo (minutos)', 'numero'], ['horarios', 'Levas prontas às', 'horas']] },
  equipe: { titulo: 'Equipe', novo: 'Adicionar pessoa', erro: erroDaPessoa, modelo: { nome: 'Pessoa nova', setor: 'Padaria', sabe: ['Padaria'], entra: 420, sai: 900, folgas: [] },
    campos: [['nome', 'Nome', 'texto'], ['setor', 'Setor', 'texto'], ['sabe', 'Sabe trabalhar em', 'nomes'], ['entra', 'Entra', 'hora'], ['sai', 'Sai', 'hora'], ['folgas', 'Folgas (seg, ter)', 'dias']] },
  rotinas: { titulo: 'Tarefas de todo dia', novo: 'Adicionar tarefa', erro: erroDaRotina, modelo: { titulo: 'Tarefa nova', setor: 'Padaria', hora: 600, podeEsperar: true },
    campos: [['titulo', 'Tarefa', 'texto'], ['setor', 'Setor', 'texto'], ['hora', 'Hora', 'hora'], ['podeEsperar', 'Pode ficar para amanhã', 'simNao']] },
};

// Lista já em uso não pode mudar embaixo da equipe; nesse caso o cadastro vale no dia seguinte.
function depoisDeEditar() {
  const { dia } = app;
  const intocado = !dia.registro.length && !dia.fechamento && dia.data === hoje();
  if (intocado) app.dia = novoDia(hoje());
  salvar();
  avisar(intocado ? 'Guardado. A lista de hoje foi refeita.' : 'Guardado. Vale a partir da próxima lista.');
}

function editorDeItem(tipo, item) {
  const { campos, erro } = EDITORES[tipo];
  const mensagem = h('p', { class: 'erro', role: 'alert', hidden: true });
  const resumo = h('summary', {}, item.nome ?? item.titulo);
  const entradas = campos.map(([chave, rotulo, t]) => {
    const campo = t === 'simNao' ? h('input', { type: 'checkbox', checked: item[chave] }) : h('input', { type: 'text', value: TIPOS[t].escrever(item[chave]) });
    campo.id = `${tipo}-${item.id}-${chave}`;
    campo.addEventListener('change', () => {
      const proposta = { ...item };
      for (const [i, [k, , tk]] of campos.entries()) proposta[k] = tk === 'simNao' ? entradas[i][1].checked : TIPOS[tk].ler(entradas[i][1].value);
      const problema = erro(proposta);
      mensagem.textContent = problema ? `${problema} Ainda não foi guardado.` : '';
      mensagem.hidden = !problema;
      if (problema) return;
      Object.assign(item, proposta);
      resumo.textContent = item.nome ?? item.titulo;
      depoisDeEditar();
    });
    return [rotulo, campo];
  });
  return h('details', { class: 'item' }, resumo,
    h('div', { class: 'campos' }, entradas.map(([rotulo, campo]) => h('label', {}, rotulo, campo))), mensagem,
    botao(`remover-${tipo}-${item.id}`, 'Remover', () => {
      if (!confirm(`Remover ${item.nome ?? item.titulo}?`)) return;
      if (tipo === 'produtos' && app.dia.registro.length && !app.dia.fechamento) { avisar('Feche o dia antes de remover um produto que está na lista.'); return; }
      if (tipo === 'equipe') {
        app.dia.ausentes = app.dia.ausentes.filter((x) => x !== item.id);
        app.dia.trocas = app.dia.trocas.filter((x) => x.pessoa !== item.id && x.cobre !== item.id);
      }
      app.loja[tipo] = app.loja[tipo].filter((x) => x !== item);
      depoisDeEditar();
      desenhar();
    }, { class: 'secundario' }));
}

function telaDaLoja() {
  const { loja } = app;
  const nome = h('input', { id: 'nome-loja', type: 'text', value: loja.nome, maxlength: '80', onchange: (e) => {
    if (e.target.value.trim()) loja.nome = e.target.value.trim();
    salvar();
    desenhar();
  } });
  return h('div', { class: 'coluna' }, h('h2', {}, 'Cadastro da loja'),
    h('p', {}, 'Os itens abaixo são de um mercado inventado. Troque pelos seus: comece pelos cinco produtos que mais faltam ou sobram.'),
    h('p', { class: 'nota' }, 'Tudo fica só neste navegador. Limpar os dados do navegador apaga o cadastro.'),
    h('div', { class: 'campos' }, h('label', {}, 'Nome da loja', nome)),
    Object.entries(EDITORES).map(([tipo, e]) => h('div', {}, h('h3', {}, e.titulo),
      loja[tipo].map((item) => editorDeItem(tipo, item)),
      botao(`novo-${tipo}`, e.novo, () => {
        loja[tipo].push({ ...structuredClone(e.modelo), id: crypto.randomUUID() });
        depoisDeEditar();
        desenhar();
        const ultimo = [...document.querySelectorAll(`[id^="remover-${tipo}-"]`)].at(-1).closest('details');
        ultimo.open = true;
        ultimo.querySelector('input').select();
      }, { class: 'secundario' }))));
}

function topo() {
  if (app.modo === 'inicio') return [h('p', { class: 'marca' }, 'Plano da Data')];
  const abas = [['painel', 'Gerente'], ['setor', 'Setor'], ['equipe', 'Equipe'], ['fechamento', 'Fechamento'], ...(naSimulacao() ? [] : [['loja', 'Cadastro']])];
  const pendentes = app.dia.alertas.filter((a) => a.estado === 'aberto').length;
  return [
    h('div', { class: 'linha' },
      h('div', {}, h('p', { class: 'marca' }, naSimulacao() ? 'Mercado Exemplo (simulação)' : app.loja.nome),
        h('p', { class: 'nota' }, `${comSemana(app.dia.data)}${app.dia.pico ? `, movimento de ${app.dia.pico.nome}` : ''}`)),
      botao('sair', 'Sair', () => { app.segundoDia = false; sair(); }, { class: 'secundario' })),
    naSimulacao() && barraDaSimulacao(),
    h('nav', { 'aria-label': 'Telas' }, abas.map(([id, nome]) => botao(`aba-${id}`, id === 'painel' && pendentes ? `${nome} (${pendentes})` : nome,
      () => { app.aba = id; desenhar(); }, { class: 'aba', 'aria-current': app.aba === id ? 'page' : null }))),
  ].filter(Boolean);
}

function desenhar() {
  const foco = document.activeElement?.id;
  $('topo').replaceChildren(...topo());
  if (app.modo === 'inicio') $('conteudo').replaceChildren(...telaInicial());
  else {
    const hora = horaAtual();
    const { aba } = app;
    const antigo = !naSimulacao() && app.dia.data < hoje();
    const telas = aba === 'painel' || aba === 'setor'
      ? h('div', { class: `duas mostra-${aba}` }, painel(hora), telaDoSetor(hora))
      : { equipe: () => telaDaEquipe(hora), fechamento: telaDoFechamento, loja: telaDaLoja }[aba]();
    $('conteudo').replaceChildren(...[
      antigo && h('div', { class: 'decisao' }, h('p', {}, `O dia ${comSemana(app.dia.data)} ficou aberto. Feche em "Fechamento" para a ferramenta aprender com ele.`),
        botao('pular-dia', 'Ir para hoje sem fechar', () => mudar(() => { app.dia = novoDia(hoje()); }), { class: 'secundario' })),
      telas].filter(Boolean));
  }
  if (foco) $(foco)?.focus({ preventScroll: true });
}

app.picos = (Array.isArray(ler('picos')) ? ler('picos') : []).filter(picoValido);
sair();
ligarRelogio();
// Na loja de verdade a tela precisa notar atraso e virada do dia, sem apagar o que alguém digita.
setInterval(() => {
  if (app.modo !== 'loja' || !['painel', 'setor', 'equipe'].includes(app.aba)) return;
  if (app.dia.fechamento && app.dia.data < hoje()) { app.dia = novoDia(hoje()); salvar(); }
  desenhar();
}, 60000);
