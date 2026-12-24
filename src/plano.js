import * as c from './calculo.js';

export class ErroDeUso extends Error {}

export const NOMES = {
  pascoa: 'Páscoa', maes: 'Dia das Mães', namorados: 'Dia dos Namorados', pais: 'Dia dos Pais',
  criancas: 'Dia das Crianças', blackfriday: 'Black Friday', natal: 'Natal',
};

// Onde o cálculo foi mal na prova com vendas reais; ver docs/fase-0.md.
export const RESSALVAS = {
  maes: 'No teste com dois mercados, o plano do Dia das Mães quase empatou com a média das últimas semanas. Use como ponto de partida.',
  pais: 'No teste com dois mercados, o plano do Dia dos Pais não acertou os dias melhor que a média das últimas semanas. Confie mais no total da semana.',
  natal: 'No teste com dois mercados, o total da semana do Natal ficou mais perto do ano anterior do que deste plano. Compare com a coluna do ano anterior antes de fechar o pedido.',
};
export const SEMANAS_DA_BASE = 8;
// A partir daqui o amortecimento deixa o plano baixo; medido em docs/fase-0.md.
const PICO_FORTE = 1.5;
const ANTECEDENCIA_MINIMA = 7;
const ANTECEDENCIA_MAXIMA = 365;

const somar = (v) => v.reduce((s, x) => s + x, 0);

export function proximasDatas(hoje) {
  const ano = new Date(hoje * 86400000).getUTCFullYear();
  return [ano, ano + 1]
    .flatMap((a) => Object.keys(NOMES).map((data) => ({ data, ano: a, ultimoDia: c.DATAS[data](a) })))
    .filter((d) => c.inicioDaJanela(d.data, d.ano) > hoje)
    .sort((a, b) => a.ultimoDia - b.ultimoDia)
    .slice(0, 4);
}

function baseAntesDe(serie, inicio, antecedencia) {
  const origem = inicio - antecedencia;
  if (serie.inicio > origem - 7 * SEMANAS_DA_BASE) return null;
  const base = c.linhaDeBase(serie, origem, SEMANAS_DA_BASE);
  return base && c.basePorDia(base, inicio);
}

// vendas: { inicio, fim, categorias: Map(nome -> quantidade por dia) }, com NaN nos dias sem informação.
export function montarPlano(vendas, data, ano) {
  const inicio = c.inicioDaJanela(data, ano);
  const antecedencia = Math.max(ANTECEDENCIA_MINIMA, inicio - vendas.fim - 1);
  if (antecedencia > ANTECEDENCIA_MAXIMA) {
    throw new ErroDeUso(`As vendas da planilha terminam mais de um ano antes de ${NOMES[data]} de ${ano}. Envie um arquivo com vendas recentes.`);
  }
  const primeiroAno = new Date(vendas.inicio * 86400000).getUTCFullYear();

  const itens = [];
  for (const [nome, qtd] of vendas.categorias) {
    const serie = { inicio: vendas.inicio, qtd };
    const base = baseAntesDe(serie, inicio, antecedencia);
    if (!base) continue;
    const passado = [];
    for (let a = ano - 1; a >= primeiroAno; a--) {
      const inicioPassado = c.inicioDaJanela(data, a);
      const basePassada = baseAntesDe(serie, inicioPassado, antecedencia);
      const real = c.vendasNaJanela(serie, inicioPassado);
      if (basePassada && somar(basePassada) > 0 && real.every((q) => q >= 0)) passado.push({ ano: a, base: basePassada, real });
    }
    itens.push({ nome, base, passado });
  }
  if (!itens.length) {
    throw new ErroDeUso('Não há vendas suficientes logo antes desta data. A planilha precisa ter pelo menos 8 semanas seguidas de vendas recentes.');
  }
  const todoPassado = itens.flatMap((x) => x.passado);
  if (!todoPassado.length) {
    throw new ErroDeUso(`A planilha não mostra ${NOMES[data]} de um ano anterior com as 8 semanas de venda que vieram antes. Envie um período maior; dois anos costumam bastar.`);
  }

  const forma = c.formaDaData(todoPassado);
  return {
    dias: forma.map((_, i) => inicio + i),
    antecedencia,
    anos: [...new Set(todoPassado.map((o) => o.ano))].sort(),
    categorias: itens.map(({ nome, base, passado }) => {
      const previsto = c.prever(base, forma, c.ajusteDaCategoria(c.fatorDaData(passado)));
      const anterior = passado.find((o) => o.ano === ano - 1);
      return {
        nome,
        comum: base,
        previsto,
        total: somar(previsto),
        semanaComum: somar(base),
        anoAnterior: anterior ? somar(anterior.real) : null,
        crescimentoAnterior: anterior ? somar(anterior.real) / somar(anterior.base) : null,
        semHistorico: !passado.length,
        picoForte: Boolean(anterior) && somar(anterior.real) >= PICO_FORTE * somar(anterior.base),
      };
    }).filter((x) => x.total > 0 || x.anoAnterior > 0).sort((a, b) => b.total - a.total),
  };
}
