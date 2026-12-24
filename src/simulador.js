import * as op from './operacao.js';

export const PASSO = 15;
export const INICIO = 6 * 60;
const ATRASO_SEM_COBERTURA = 45;

// Procura real em relação à prevista. Inventada para o dia ter surpresas dos dois lados.
export const SURPRESAS = { pao: 1.3, peixe: 1.5, frango: 1.25, bolo: 0.65, alface: 0.8, banana: 1.05 };
const FALTA = { pessoa: 'davi', hora: INICIO };
const PARADO_AS = 13 * 60;

export function criarSimulacao(loja, dia, { surpresas = SURPRESAS, falta = FALTA } = {}) {
  const itens = Object.fromEntries(loja.produtos.map((p) =>
    [p.id, { estoque: 0, perdido: 0, procura: (dia.previsao[p.id] / dia.ajustes[p.id]) * (surpresas[p.id] ?? 1), contadas: new Set() }]));
  return { loja, dia, itens, falta, surpresas, hora: INICIO, fim: false, parado: false };
}

function atrasoDoSetor(sim, setor, hora) {
  const { loja, dia } = sim;
  const descoberta = dia.ausentes.some((id) => {
    const p = loja.equipe.find((x) => x.id === id);
    return p.setor === setor && hora < p.sai && !dia.trocas.some((t) => t.cobre === id);
  });
  return descoberta ? ATRASO_SEM_COBERTURA : 0;
}

// Avança um passo. Devolve true quando algo mudou para quem está olhando.
export function avancar(sim) {
  const { loja, dia, itens, hora } = sim;
  const antes = dia.registro.length;
  if (sim.falta && hora === sim.falta.hora) op.faltar(loja, dia, sim.falta.pessoa, hora);
  for (const t of dia.tarefas) {
    if (t.feita === null && !t.cancelada && !t.adiada && hora >= t.hora + atrasoDoSetor(sim, t.setor, hora)) op.concluir(loja, dia, t.id, hora);
  }
  for (const p of loja.produtos) {
    const item = itens[p.id];
    for (const t of dia.tarefas) {
      if (t.produto === p.id && t.feita !== null && !item.contadas.has(t.id)) {
        item.estoque += t.qtd;
        item.contadas.add(t.id);
      }
    }
    const procura = item.procura * op.fatia(loja, p, hora, hora + PASSO);
    const vendido = Math.min(item.estoque, procura);
    item.estoque -= vendido;
    item.perdido += procura - vendido;
    if (procura - vendido > 1e-9 && item.contadas.size) op.avisar(loja, dia, p.id, 'acabou', hora);
    const lento = (sim.surpresas[p.id] ?? 1) < 0.9 && item.estoque >= p.tamanhoLote;
    if (hora === PARADO_AS && lento) op.avisar(loja, dia, p.id, 'parado', hora);
  }
  sim.hora += PASSO;
  if (sim.hora >= loja.fecha) sim.fim = true;
  return dia.registro.length !== antes;
}

export const sobrasReais = (sim) => Object.fromEntries(Object.entries(sim.itens).map(([id, x]) => [id, Math.round(x.estoque * 10) / 10]));

export function resultado(sim) {
  const valor = (campo, por) => sim.loja.produtos.reduce((s, p) => s + sim.itens[p.id][campo] * p[por], 0);
  return { sobra: valor('estoque', 'custo'), perdido: valor('perdido', 'preco') };
}

// O mesmo dia, com alguém decidindo sempre igual.
export function rodar(sim, aceitar) {
  while (!sim.fim) {
    avancar(sim);
    for (const a of sim.dia.alertas) if (a.estado === 'aberto') op.decidir(sim.loja, sim.dia, a.id, aceitar, sim.hora - PASSO);
  }
  return resultado(sim);
}
