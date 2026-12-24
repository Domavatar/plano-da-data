// Uso: node avaliacao/demonstracao.js [diasDeAntecedencia]
// Confere em 2023-2024 o mesmo código que a página usa, com as vendas já somadas por categoria.
import { readFileSync } from 'node:fs';
import * as c from '../src/calculo.js';
import { montarPlano } from '../src/plano.js';

const LEAD = Number(process.argv[2] ?? 7);
const lojas = {};
for (const linha of readFileSync('dados/series.jsonl', 'utf8').trimEnd().split('\n')) {
  const s = JSON.parse(linha);
  const [loja, categoria] = s.grupo.split('|');
  const dias = ((lojas[loja] ??= {})[categoria] ??= []);
  s.qtd.forEach((q, i) => {
    const limpa = c.limparQuantidade(q);
    if (limpa >= 0) dias[s.inicio + i] = (dias[s.inicio + i] ?? 0) + limpa;
  });
}

const total = (v) => v.reduce((a, b) => a + b, 0);
const erros = {};
for (const [loja, categorias] of Object.entries(lojas)) {
  const inicio = Math.min(...Object.values(categorias).map((d) => Number(Object.keys(d)[0])));
  for (const data of Object.keys(c.DATAS)) for (const ano of [2023, 2024]) {
    const comeco = c.inicioDaJanela(data, ano);
    const fim = comeco - LEAD - 1;
    const vendas = { inicio, fim, categorias: new Map(Object.entries(categorias).map(([nome, d]) =>
      [nome, Array.from({ length: fim - inicio + 1 }, (_, i) => d[inicio + i] ?? 0)])) };
    const semana = (d, de) => Array.from({ length: 7 }, (_, i) => d[de + i] ?? 0);
    for (const x of montarPlano(vendas, data, ano).categorias) {
      const real = semana(categorias[x.nome], comeco);
      const recentes = c.basePorDia(c.linhaDeBase({ inicio, qtd: vendas.categorias.get(x.nome) }, fim + 1, 8), comeco)
        .map((b, i) => (data === 'pascoa' && (i === 4 || i === 6) ? 0 : b));
      const metodos = { anterior: semana(categorias[x.nome], c.inicioDaJanela(data, ano - 1)), recentes, ferramenta: x.previsto };
      for (const chave of [data, ['pascoa', 'maes', 'namorados', 'natal'].includes(data) ? 'AS 4 DATAS' : 'AS OUTRAS 3']) {
        const e = (erros[chave] ??= { real: 0, anterior: [0, 0], recentes: [0, 0], ferramenta: [0, 0] });
        e.real += total(real);
        for (const [m, prev] of Object.entries(metodos)) {
          e[m][0] += total(prev.map((p, i) => Math.abs(p - real[i])));
          e[m][1] += Math.abs(total(prev) - total(real));
        }
      }
    }
  }
}
const pct = (x) => (100 * x).toFixed(1).padStart(7) + '%';
console.log(`${LEAD} dias de antecedência`.padEnd(28), 'dia: anterior recentes ferram. ganho | semana: idem');
for (const [chave, e] of Object.entries(erros)) {
  console.log(chave.padEnd(28), [0, 1].map((k) => {
    const [a, r, f] = ['anterior', 'recentes', 'ferramenta'].map((m) => e[m][k] / e.real);
    return [a, r, f, 1 - f / Math.min(a, r)].map(pct).join(' ');
  }).join(' | '));
}
