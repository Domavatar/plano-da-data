import { diaDaSemana } from './calculo.js';

const REFORCO = 1.2; // abaixo disso a diferença se confunde com o erro do cálculo
const LOJA_FECHADA = 0.2;
const VENDAS_ANTIGAS = 28;
const DIAS_PARA_ESCALA = 7;
const ENTREGA_FREQUENTE = 2;
export const PRAZO_MAXIMO = 180;

const NOMES_DOS_DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const somar = (v) => v.reduce((s, x) => s + x, 0);
export const diaMes = (dia) => new Date(dia * 86400000).toISOString().slice(5, 10).split('-').reverse().join('/');
export const comSemana = (dia) => `${NOMES_DOS_DIAS[diaDaSemana(dia)]}, ${diaMes(dia)}`;

// Arredonda de 5 em 5 porque o erro do cálculo não sustenta mais precisão que isso.
const porcento = (razao) => Math.round(Math.abs(razao - 1) * 20) * 5;
const vezes = (razao) => `${razao.toFixed(1).replace('.', ',')} vezes`;
export function comparar(razao) {
  if (razao >= 1.975) return `${vezes(razao)} o de uma semana comum`;
  if (!porcento(razao)) return 'o mesmo de uma semana comum';
  return `cerca de ${porcento(razao)}% a ${razao > 1 ? 'mais' : 'menos'} que numa semana comum`;
}

function diaUtilAte(dia) {
  const semana = diaDaSemana(dia);
  return dia - (semana === 0 ? 2 : semana === 6 ? 1 : 0);
}

function pedido(setor, prazo, inicio) {
  const tarefa = { id: `pedido-${setor.nome}`, fase: 'antes', dia: Number.isInteger(prazo) ? diaUtilAte(inicio - prazo) : null };
  if (!setor.semanaComum) {
    return { ...tarefa, titulo: `${setor.nome}: decida se vai pedir`, detalhe: 'Não teve venda recente, mas vendeu nesta data no ano anterior.' };
  }
  const razao = setor.total / setor.semanaComum;
  const chegada = prazo <= ENTREGA_FREQUENTE
    ? `Primeira entrega até ${comSemana(inicio)}; divida o resto da semana conforme a venda de cada dia.`
    : `Para chegar até ${comSemana(inicio)}.`;
  if (setor.semHistorico) {
    return { ...tarefa, titulo: `${setor.nome}: decida a quantidade com o gerente`, detalhe: `${chegada} A planilha não mostra este setor nesta data em anos anteriores.` };
  }
  if (setor.picoForte) {
    return {
      ...tarefa,
      titulo: `${setor.nome}: peça pelo menos ${comparar(razao)}`,
      detalhe: `${chegada} No ano anterior vendeu ${vezes(setor.crescimentoAnterior)} o normal nesta data, e o cálculo costuma ficar baixo em setores assim. Decida com o gerente.`,
    };
  }
  const anterior = setor.crescimentoAnterior === null ? '' : ` No ano anterior vendeu ${comparar(setor.crescimentoAnterior)}.`;
  return { ...tarefa, titulo: `${setor.nome}: peça ${comparar(razao)}`, detalhe: chegada + anterior };
}

function diaDaData(plano, i) {
  const dia = plano.dias[i];
  const comum = somar(plano.categorias.map((x) => x.comum[i]));
  const previsto = somar(plano.categorias.map((x) => x.previsto[i]));
  const tarefa = { id: `dia-${i}`, fase: 'semana', dia };
  if (comum > 0 && previsto < LOJA_FECHADA * comum) {
    return { ...tarefa, titulo: 'Confirme se a loja abre', detalhe: 'Quase não houve venda neste dia em anos anteriores.' };
  }
  const ativos = plano.categorias.filter((x) => x.comum[i] > 0);
  const setores = ativos
    .filter((x) => x.previsto[i] / x.comum[i] >= REFORCO)
    .map((x) => ({ nome: x.nome, razao: x.previsto[i] / x.comum[i] }))
    .sort((a, b) => b.razao - a.razao);
  // Um setor sozinho em alta já está no pedido dele; escala só muda quando a loja toda enche.
  if (!setores.length || setores.length < ativos.length / 2) return null;
  const lista = setores.map((x) => `${x.nome} (${x.razao >= 1.975 ? vezes(x.razao) : `+${porcento(x.razao)}%`})`).join(', ');
  return { ...tarefa, reforco: true, titulo: 'Reforce equipe e reposição', detalhe: `Venda esperada em relação ao mesmo dia numa semana comum: ${lista}.` };
}

// prazos: { nome do setor: dias que o fornecedor leva }. Tarefa sem prazo informado sai com dia null.
export function montarTarefas(plano, prazos, hoje) {
  const inicio = plano.dias[0];
  const pedidos = plano.categorias.map((x) => pedido(x, prazos[x.nome], inicio));
  const naSemana = plano.dias.map((_, i) => diaDaData(plano, i)).filter(Boolean);
  const antes = [...pedidos];

  const reforcos = naSemana.filter((t) => t.reforco);
  if (reforcos.length) antes.push({
    id: 'escala', fase: 'antes', dia: diaUtilAte(inicio - DIAS_PARA_ESCALA),
    titulo: 'Feche a escala da equipe', detalhe: `Dias que pedem reforço: ${reforcos.map((t) => comSemana(t.dia)).join('; ')}.`,
  });
  const primeiroPedido = Math.min(...pedidos.map((t) => t.dia).filter((dia) => dia !== null && dia >= hoje));
  if (plano.antecedencia > VENDAS_ANTIGAS && Number.isFinite(primeiroPedido)) antes.push({
    id: 'refazer', fase: 'antes', dia: Math.max(hoje, diaUtilAte(primeiroPedido - 3)),
    titulo: 'Refaça este plano com as vendas mais novas', detalhe: 'Antes do primeiro pedido, para as quantidades partirem do movimento atual.',
  });
  return [...antes, ...naSemana]
    .map((t) => ({ ...t, vencida: t.dia !== null && t.dia < hoje }))
    .sort((a, b) => (a.dia ?? Infinity) - (b.dia ?? Infinity) || 0);
}

export function textoParaEnviar(titulo, tarefas) {
  const bloco = (nome, itens) => (itens.length ? [`\n*${nome}*`, ...itens] : []);
  const comData = (t) => `- ${comSemana(t.dia)}${t.vencida ? ' (prazo vencido)' : ''}: ${t.titulo}. ${t.detalhe}`;
  return [
    `*${titulo}*`,
    ...bloco('Antes da semana', tarefas.filter((t) => t.fase === 'antes' && t.dia !== null).map(comData)),
    ...bloco('Pedidos sem prazo definido', tarefas.filter((t) => t.dia === null).map((t) => `- ${t.titulo}. ${t.detalhe}`)),
    ...bloco('Na semana da data', tarefas.filter((t) => t.fase === 'semana').map(comData)),
  ].join('\n');
}

const escaparIcs = (s) => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
// A norma limita a linha a 75 bytes, e letra acentuada ocupa dois.
function dobrar(linha) {
  const partes = [''];
  let bytes = 0;
  for (const letra of linha) {
    const n = new TextEncoder().encode(letra).length;
    if (bytes + n > 73) { partes.push(''); bytes = 0; }
    partes[partes.length - 1] += letra;
    bytes += n;
  }
  return partes.join('\r\n ');
}

export function agenda(chave, titulo, tarefas, hoje) {
  const dataIcs = (dia) => new Date(dia * 86400000).toISOString().slice(0, 10).replaceAll('-', '');
  const eventos = tarefas.filter((t) => t.dia !== null).flatMap((t) => [
    'BEGIN:VEVENT',
    `UID:${chave}-${encodeURIComponent(t.id)}@plano-da-data`,
    `DTSTAMP:${dataIcs(hoje)}T000000Z`,
    `DTSTART;VALUE=DATE:${dataIcs(Math.max(t.dia, hoje))}`,
    `SUMMARY:${escaparIcs(`${t.vencida ? 'ATRASADO: ' : ''}${t.titulo}`)}`,
    `DESCRIPTION:${escaparIcs(`${titulo}. ${t.detalhe}`)}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escaparIcs(t.titulo)}`, 'TRIGGER:PT8H', 'END:VALARM',
    'END:VEVENT',
  ]);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Plano da Data//PT-BR', ...eventos, 'END:VCALENDAR', ''].map(dobrar).join('\r\n');
}
