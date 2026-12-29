import { abrirDia, avisar, concluir, decidir, desfazer, entregue, faltar, fecharDia, quantidade, voltar } from './operacao.js';
import { erroDaPessoa, erroDaRotina, erroDoProduto, identificador, picoDoDia, picoValido } from './loja.js';

// Tudo o que alguém pode fazer na loja passa por aqui. A página e o servidor usam o mesmo código:
// o celular mostra o resultado na hora e o servidor decide o que vale.
// estado: { loja, dia, anterior, picos }; anterior é o último dia que ninguém fechou.
const MAXIMO_POR_LISTA = 200;
const MAXIMO_DE_PICOS = 20;
const MAXIMO_DE_REGISTROS = 1500;
const LISTAS = {
  produtos: { erro: erroDoProduto, campos: ['nome', 'setor', 'unidade', 'lote', 'tamanhoLote', 'preco', 'custo', 'vendaComum', 'preparo', 'horarios'] },
  equipe: { erro: erroDaPessoa, campos: ['nome', 'setor', 'sabe', 'entra', 'sai', 'folgas'] },
  rotinas: { erro: erroDaRotina, campos: ['titulo', 'setor', 'hora', 'podeEsperar'] },
};
const falha = (erro) => ({ erro });
const objeto = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);

export const comandoValido = (c) => objeto(c) && identificador(c.id) && typeof c.tipo === 'string';

export function novoCodigo() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}
// O código pode começar com "-" ou "_", que não servem de identificador de item.
export const novoId = () => `n${novoCodigo()}`;

// Dia e minuto do relógio da loja; sem fuso, vale o do aparelho.
export function momento(ms, fuso) {
  const partes = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: fuso, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
  }).formatToParts(ms).map((p) => [p.type, Number(p.value)]));
  return { hoje: Date.UTC(partes.year, partes.month - 1, partes.day) / 86400000, hora: partes.hour * 60 + partes.minute };
}

const listaNova = (e, data) => abrirDia(e.loja, data, picoDoDia(e.picos, data, e.loja));

// A equipe da manhã não pode depender de o gerente ter fechado o dia de ontem.
export function virarDia(estado, hoje) {
  const { dia } = estado;
  if (dia?.data === hoje) return false;
  if (dia && dia.data < hoje && dia.registro.length && !dia.fechamento) estado.anterior = dia;
  estado.dia = listaNova(estado, hoje);
  return true;
}
// Lista já em uso não pode mudar embaixo da equipe; nesse caso a mudança vale no dia seguinte.
function refazerSeIntocada(estado, hoje) {
  const { dia } = estado;
  const refeita = !dia.registro.length && !dia.fechamento && dia.data === hoje;
  if (refeita) estado.dia = listaNova(estado, hoje);
  return { refeita };
}

const CADASTRO = {
  guardar(estado, c, hoje) {
    if (!Object.hasOwn(LISTAS, c.lista) || !objeto(c.item) || !identificador(c.item.id)) return falha('Esse item não pôde ser lido.');
    const { campos, erro } = LISTAS[c.lista];
    const novo = Object.fromEntries(campos.map((k) => [k, c.item[k]]));
    const problema = erro(novo);
    if (problema) return falha(problema);
    const lista = estado.loja[c.lista];
    const atual = lista.find((x) => x.id === c.item.id);
    if (!atual && lista.length >= MAXIMO_POR_LISTA) return falha(`O limite é de ${MAXIMO_POR_LISTA} itens por lista.`);
    if (atual) Object.assign(atual, novo);
    else lista.push({ id: c.item.id, ...novo });
    return refazerSeIntocada(estado, hoje);
  },
  remover(estado, c, hoje) {
    if (!Object.hasOwn(LISTAS, c.lista)) return falha('Esse item não pôde ser lido.');
    const { loja, dia, anterior } = estado;
    if (c.lista === 'produtos' && dia.registro.length && !dia.fechamento) return falha('Feche o dia antes de remover um produto que está na lista.');
    if (c.lista === 'equipe') {
      for (const d of [dia, anterior].filter(Boolean)) {
        d.ausentes = d.ausentes.filter((x) => x !== c.alvo);
        d.trocas = d.trocas.filter((x) => x.pessoa !== c.alvo && x.cobre !== c.alvo);
      }
    }
    loja[c.lista] = loja[c.lista].filter((x) => x.id !== c.alvo);
    return refazerSeIntocada(estado, hoje);
  },
  nome(estado, c) {
    if (typeof c.nome !== 'string' || !c.nome.trim() || c.nome.length > 80) return falha('Dê um nome à loja, com até 80 letras.');
    estado.loja.nome = c.nome.trim();
    return {};
  },
  picos(estado, c, hoje) {
    if (!Array.isArray(c.picos) || !c.picos.every(picoValido)) return falha('O plano da data não pôde ser lido.');
    const chaves = c.picos.map((p) => p.chave);
    estado.picos = [...estado.picos.filter((p) => !chaves.includes(p.chave)), ...c.picos].slice(-MAXIMO_DE_PICOS);
    return refazerSeIntocada(estado, hoje);
  },
  descartar(estado) {
    estado.anterior = null;
    return {};
  },
};

const OPERACAO = {
  concluir: (e, dia, c, hora) => { concluir(e.loja, dia, c.alvo, hora); return {}; },
  desfazer: (e, dia, c) => { desfazer(dia, c.alvo); return {}; },
  avisar: (e, dia, c, hora) => (['acabou', 'acabando', 'parado'].includes(c.aviso)
    ? { alerta: avisar(e.loja, dia, c.alvo, c.aviso, hora) } : falha('Esse aviso não existe.')),
  decidir: (e, dia, c, hora) => { decidir(e.loja, dia, c.alvo, c.aceito === true, hora); return {}; },
  faltar: (e, dia, c, hora) => (e.loja.equipe.some((p) => p.id === c.alvo)
    ? { alerta: faltar(e.loja, dia, c.alvo, hora) } : falha('Essa pessoa não está mais no cadastro.')),
  voltar: (e, dia, c) => { voltar(dia, c.alvo); return {}; },
  fechar(e, dia, c, hora, hoje) {
    if (!objeto(c.sobras)) return falha('As sobras não puderam ser lidas.');
    const sobras = {};
    for (const p of e.loja.produtos) {
      if (!Object.hasOwn(c.sobras, p.id)) continue;
      const x = c.sobras[p.id], feito = entregue(dia, p);
      if (!(typeof x === 'number' && x >= 0 && x <= feito + 1e-9)) return falha(`${p.nome}: a sobra precisa ser um número entre 0 e ${quantidade(feito, p)}.`);
      sobras[p.id] = x;
    }
    const fechamento = fecharDia(e.loja, dia, sobras);
    if (dia === e.anterior) {
      e.anterior = null;
      refazerSeIntocada(e, hoje);
    }
    return { fechamento };
  },
};

// setor: null para o gerente; o celular de um setor só mexe no que é dele.
export function aplicar(estado, c, { hoje, hora }, setor = null) {
  if (Object.hasOwn(CADASTRO, c.tipo)) return setor === null ? CADASTRO[c.tipo](estado, c, hoje) : falha('Só o gerente pode fazer isso.');
  if (!Object.hasOwn(OPERACAO, c.tipo)) return falha('Esse pedido não existe.');
  const dia = [estado.dia, estado.anterior].find((d) => d && d.data === c.dia);
  if (!dia) return falha('A lista mudou de dia. Confira a de hoje.');
  if (dia.fechamento) return falha('Esse dia já foi fechado.');
  // Um QR code de setor em mãos erradas não pode encher o dia a ponto de travar o gerente.
  if (setor !== null && dia.registro.length >= MAXIMO_DE_REGISTROS) return falha('A lista de hoje já tem marcações demais. Fale com o gerente.');
  if (['concluir', 'desfazer', 'avisar'].includes(c.tipo)) {
    const alvo = (c.tipo === 'avisar' ? estado.loja.produtos : dia.tarefas).find((x) => x.id === c.alvo);
    if (!alvo || (c.tipo === 'avisar' && dia.previsao[alvo.id] === undefined)) return falha('Esse item saiu da lista.');
    if (setor !== null && alvo.setor !== setor) return falha('Isso é de outro setor.');
  } else if (setor !== null) return falha('Só o gerente pode fazer isso.');
  const r = OPERACAO[c.tipo](estado, dia, c, dia.data === hoje ? hora : estado.loja.fecha, hoje);
  // Celular e servidor precisam dar o mesmo nome ao alerta, ou a decisão tomada sem internet se perde.
  if (r.alerta) r.alerta.id = `alerta-${c.id}`;
  return r;
}

// O celular do setor recebe só o que usa: sem preço, custo, histórico nem a equipe dos outros.
export function visaoDoSetor({ loja, dia }, setor) {
  const produtos = loja.produtos.filter((p) => p.setor === setor);
  const ids = new Set(produtos.map((p) => p.id));
  const trocas = dia.trocas.filter((t) => t.para === setor || t.de === setor);
  const equipe = loja.equipe.filter((p) => p.setor === setor || trocas.some((t) => t.pessoa === p.id));
  return {
    loja: {
      nome: loja.nome, abre: loja.abre, fecha: loja.fecha, semana: loja.semana, rotinas: [], historico: [],
      produtos: produtos.map(({ preco, custo, ...p }) => p),
      equipe: equipe.map(({ sabe, ...p }) => ({ ...p, sabe: [] })),
    },
    dia: {
      data: dia.data, pico: dia.pico && { chave: dia.pico.chave, nome: dia.pico.nome, fatores: {} },
      previsao: Object.fromEntries(Object.entries(dia.previsao).filter(([id]) => ids.has(id))), ajustes: {},
      tarefas: dia.tarefas.filter((t) => t.setor === setor), avisos: dia.avisos.filter((a) => ids.has(a.produto)),
      alertas: [], registro: dia.registro.map(() => null), ausentes: dia.ausentes.filter((id) => equipe.some((p) => p.id === id)), trocas, fechamento: dia.fechamento && {},
    },
    anterior: null, picos: [],
  };
}
