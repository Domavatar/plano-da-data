// Uso: node avaliacao/backtest.js ajuste|prova [diasDeAntecedencia] [fechado]
// "fechado" zera Sexta-feira Santa e domingo de Páscoa na régua das semanas recentes: o gerente já sabe que não abre.
import { readFileSync } from 'node:fs';
import * as c from '../src/calculo.js';

const [modo = 'ajuste', antecedencia = '7', fechado] = process.argv.slice(2);
const ANOS = { ajuste: [2020, 2021, 2022], prova: [2023, 2024] }[modo];
const LEAD = Number(antecedencia);
const SEMANAS = 8;

let invalidos = 0;
const series = readFileSync('dados/series.jsonl', 'utf8').trimEnd().split('\n').map((linha) => {
  const s = JSON.parse(linha);
  s.qtd = s.qtd.map(c.limparQuantidade);
  invalidos += s.qtd.filter(Number.isNaN).length;
  return s;
});

function ocorrencia(s, data, ano) {
  const inicio = c.inicioDaJanela(data, ano);
  const origem = inicio - LEAD;
  if (s.inicio > origem - 7 * SEMANAS) return null;
  const base = c.linhaDeBase(s, origem, SEMANAS);
  const real = c.vendasNaJanela(s, inicio);
  return base && !real.some(Number.isNaN) ? { base: c.basePorDia(base, inicio), real } : null;
}

const semFeriado = (base, data) =>
  (fechado && data === 'pascoa' ? base.map((b, i) => (i === 4 || i === 6 ? 0 : b)) : base);

const total = (v) => v.reduce((a, b) => a + b, 0);
const erros = { PRODUTO: {}, CATEGORIA: {} };
function registrar(nivel, chaves, previsoes, real) {
  for (const [metodo, prev] of Object.entries(previsoes)) {
    for (const chave of chaves) {
      const e = ((erros[nivel][chave] ??= {})[metodo] ??= { dia: 0, janela: 0, vies: 0, real: 0 });
      prev.forEach((x, i) => (e.dia += Math.abs(x - real[i])));
      e.janela += Math.abs(total(prev) - total(real));
      e.vies += total(prev) - total(real);
      e.real += total(real);
    }
  }
}

for (const data of ['pascoa', 'maes', 'namorados', 'natal']) for (const ano of ANOS) {
  const lojas = {};
  for (const s of series) {
    const atual = ocorrencia(s, data, ano);
    const passado = [];
    for (let a = ano - 1; a >= 2019; a--) {
      const o = ocorrencia(s, data, a);
      if (o) passado.push(o);
    }
    if (atual && passado.length) ((lojas[s.grupo[0]] ??= {})[s.grupo] ??= []).push({ atual, passado });
  }
  for (const [loja, grupos] of Object.entries(lojas)) {
    const forma = c.formaDaData(Object.values(grupos).flat().flatMap((x) => x.passado));
    const chaves = ['TOTAL', data, `${data} ${ano} loja ${loja}`];
    for (const itens of Object.values(grupos)) {
      const fator = c.fatorDaData(itens.flatMap((x) => x.passado));
      for (const { atual, passado } of itens) registrar('PRODUTO', chaves, {
        'ano anterior': passado[0].real,
        'semanas recentes': semFeriado(atual.base, data),
        ferramenta: c.prever(atual.base, forma, c.ajusteDoProduto(passado, fator)),
      }, atual.real);
      const somaDias = (f) => forma.map((_, i) => total(itens.map((x) => f(x)[i])));
      const base = somaDias((x) => x.atual.base);
      registrar('CATEGORIA', chaves, {
        'ano anterior': somaDias((x) => x.passado[0].real),
        'semanas recentes': semFeriado(base, data),
        ferramenta: c.prever(base, forma, c.ajusteDaCategoria(fator)),
      }, somaDias((x) => x.atual.real));
    }
  }
}

console.log(`${modo} ${ANOS.join(', ')}; ${series.length} produtos; ${invalidos} dias com quantidade impossível; ${LEAD} dias de antecedência`);
const pct = (x) => (100 * x).toFixed(1).padStart(6) + '%';
for (const [nivel, porChave] of Object.entries(erros)) {
  console.log(`\n${nivel}`.padEnd(29), 'erro/dia: ano ant.  recentes  ferram.   ganho | erro/janela: ano ant.  recentes  ferram.   ganho | viés');
  for (const [chave, t] of Object.entries(porChave)) {
    const colunas = ['dia', 'janela'].map((k) => {
      const [a, r, f] = ['ano anterior', 'semanas recentes', 'ferramenta'].map((m) => t[m][k] / t[m].real);
      return [a, r, f, 1 - f / Math.min(a, r)].map(pct).join('  ');
    });
    console.log(chave.padEnd(28), colunas.join(' | '), '|', pct(t.ferramenta.vies / t.ferramenta.real));
  }
}
