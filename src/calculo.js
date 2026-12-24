// Dias são inteiros contados desde 01/01/1970 (UTC), para não depender de fuso.
const MS_DIA = 86400000;

export const paraDia = (ano, mes, dia) => Date.UTC(ano, mes - 1, dia) / MS_DIA;
export const diaDaSemana = (d) => (((d + 4) % 7) + 7) % 7; // 0 = domingo

const domingoDoMes = (ano, mes, ordem) => {
  const primeiro = paraDia(ano, mes, 1);
  return primeiro + ((7 - diaDaSemana(primeiro)) % 7) + 7 * (ordem - 1);
};

// Algoritmo gregoriano anônimo (Meeus/Jones/Butcher).
export function pascoa(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return paraDia(ano, Math.floor(n / 31), (n % 31) + 1);
}

// Último dia forte de venda. No Natal é a véspera, porque a loja fecha ou quase não vende no dia 25.
export const DATAS = {
  pascoa,
  maes: (ano) => domingoDoMes(ano, 5, 2),
  namorados: (ano) => paraDia(ano, 6, 12),
  pais: (ano) => domingoDoMes(ano, 8, 2),
  criancas: (ano) => paraDia(ano, 10, 12),
  blackfriday: (ano) => {
    const primeiro = paraDia(ano, 11, 1);
    return primeiro + ((4 - diaDaSemana(primeiro) + 7) % 7) + 21 + 1; // sexta após a 4ª quinta
  },
  natal: (ano) => paraDia(ano, 12, 24),
};

export const DIAS_JANELA = 7;
export const inicioDaJanela = (data, ano) => DATAS[data](ano) - DIAS_JANELA + 1;

const janelasPorAno = new Map();
export function emJanelaDeData(dia) {
  const ano = new Date(dia * MS_DIA).getUTCFullYear();
  if (!janelasPorAno.has(ano)) {
    janelasPorAno.set(ano, new Set(Object.values(DATAS).flatMap((ultimoDia) =>
      Array.from({ length: DIAS_JANELA }, (_, i) => ultimoDia(ano) - i))));
  }
  return janelasPorAno.get(ano).has(dia);
}

// Acima disso é código de barras digitado no campo de quantidade, não venda.
export const QTD_MAXIMA_DIA = 100000;
// Devolução vira zero; valor impossível vira NaN, que a base ignora.
export const limparQuantidade = (q) => (q > QTD_MAXIMA_DIA ? NaN : Math.max(0, q));

// serie: { inicio, qtd } com uma posição por dia. Devolve a venda média de cada dia da semana,
// usando só dias anteriores a `origem` e fora das janelas de datas, que inflariam a base.
export function linhaDeBase(serie, origem, semanas) {
  const soma = Array(7).fill(0), n = Array(7).fill(0);
  for (let d = origem - 7 * semanas; d < origem; d++) {
    const i = d - serie.inicio;
    if (i < 0 || i >= serie.qtd.length || Number.isNaN(serie.qtd[i]) || emJanelaDeData(d)) continue;
    soma[diaDaSemana(d)] += serie.qtd[i];
    n[diaDaSemana(d)]++;
  }
  const total = n.reduce((s, x) => s + x, 0);
  if (!total) return null;
  const media = soma.reduce((s, x) => s + x, 0) / total;
  return soma.map((s, i) => (n[i] ? s / n[i] : media));
}

export const basePorDia = (base, inicio) =>
  Array.from({ length: DIAS_JANELA }, (_, i) => base[diaDaSemana(inicio + i)]);

export const vendasNaJanela = (serie, inicio) =>
  Array.from({ length: DIAS_JANELA }, (_, i) => serie.qtd[inicio + i - serie.inicio]);

const somar = (v) => v.reduce((s, x) => s + x, 0);

// ocorrencias: [{ base: [7], real: [7] }], uma por produto e ano anterior.
export function fatorDaData(ocorrencias) {
  const base = somar(ocorrencias.flatMap((o) => o.base));
  return base > 0 ? somar(ocorrencias.flatMap((o) => o.real)) / base : 1;
}

// Como a semana da data se distribui por dia em relação a uma semana comum, sem o tamanho do pico.
export function formaDaData(ocorrencias) {
  const fator = fatorDaData(ocorrencias);
  return Array.from({ length: DIAS_JANELA }, (_, i) => {
    const base = somar(ocorrencias.map((o) => o.base[i]));
    return base > 0 && fator > 0 ? somar(ocorrencias.map((o) => o.real[i])) / base / fator : 1;
  });
}

// Pico de um ano tende a encolher no seguinte, por isso os fatores entram amortecidos.
// Expoentes e peso escolhidos em 2020-2022; ver docs/fase-0.md.
export const AMORTECIMENTO_CATEGORIA = 0.5;
export const AMORTECIMENTO_PRODUTO = 0.25;
const PESO_PRODUTO = 20; // unidades

export const ajusteDaCategoria = (fatorCategoria) => fatorCategoria ** AMORTECIMENTO_CATEGORIA;

// Quanto o produto reage à data a mais ou a menos que a própria categoria.
export function ajusteDoProduto(ocorrencias, fatorCategoria) {
  const real = somar(ocorrencias.flatMap((o) => o.real));
  const esperado = fatorCategoria * somar(ocorrencias.flatMap((o) => o.base));
  return ((real + PESO_PRODUTO) / (esperado + PESO_PRODUTO)) ** AMORTECIMENTO_PRODUTO;
}

export const prever = (base, forma, ajuste) => base.map((b, i) => b * forma[i] * ajuste);
