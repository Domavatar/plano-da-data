import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../src/calculo.js';

const iso = (d) => new Date(d * 86400000).toISOString().slice(0, 10);

test('datas móveis e fixas', () => {
  assert.deepEqual([2024, 2025, 2026, 2027].map((a) => iso(c.pascoa(a))),
    ['2024-03-31', '2025-04-20', '2026-04-05', '2027-03-28']);
  assert.equal(iso(c.DATAS.maes(2027)), '2027-05-09');
  assert.equal(iso(c.DATAS.pais(2027)), '2027-08-08');
  assert.equal(iso(c.DATAS.blackfriday(2027)), '2027-11-26');
  assert.equal(iso(c.DATAS.blackfriday(2024)), '2024-11-29');
  assert.equal(c.diaDaSemana(c.DATAS.namorados(2027)), 6);
});

test('base ignora a semana de outra data e o que vem depois da origem', () => {
  const inicio = c.paraDia(2024, 4, 1);
  const qtd = Array.from({ length: 90 }, (_, i) => (c.emJanelaDeData(inicio + i) ? 1000 : 10));
  const origem = c.paraDia(2024, 5, 30);
  for (let i = origem - inicio; i < 90; i++) qtd[i] = 9999;
  assert.deepEqual(c.linhaDeBase({ inicio, qtd }, origem, 8), Array(7).fill(10));
  assert.equal(c.linhaDeBase({ inicio, qtd }, inicio, 8), null);
});

test('forma distribui a semana sem mudar o tamanho; ajuste é amortecido', () => {
  const base = Array(7).fill(100);
  const pico = [{ base, real: [100, 100, 100, 100, 100, 300, 600] }];
  const fator = c.fatorDaData(pico), forma = c.formaDaData(pico);
  assert.equal(fator, 2);
  assert.deepEqual(forma, [0.5, 0.5, 0.5, 0.5, 0.5, 1.5, 3]);
  const previsto = c.prever(base, forma, c.ajusteDaCategoria(4));
  assert.equal(previsto.reduce((s, x) => s + x), 1400);
  assert.equal(c.ajusteDoProduto(pico, 2), 1);
  assert.equal(c.ajusteDoProduto([], 2), 1);
});

test('código de barras no campo de quantidade não contamina a base', () => {
  const inicio = c.paraDia(2024, 6, 17);
  const qtd = Array(28).fill(10);
  qtd[5] = c.limparQuantidade(78996270);
  assert.equal(c.limparQuantidade(-3), 0);
  assert.deepEqual(c.linhaDeBase({ inicio, qtd }, inicio + 28, 4), Array(7).fill(10));
});
