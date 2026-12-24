import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emJanelaDeData, inicioDaJanela, paraDia } from '../src/calculo.js';
import { csvDeExemplo } from '../src/exemplo.js';
import { importar, lerCabecalho } from '../src/importar.js';
import { ErroDeUso, montarPlano, proximasDatas } from '../src/plano.js';

function loja(inicio, fim, picos) {
  const maes = inicioDaJanela('maes', 2025);
  return { inicio, fim, categorias: new Map(Object.entries(picos).map(([nome, pico]) => [nome,
    Array.from({ length: fim - inicio + 1 }, (_, i) => {
      const dia = inicio + i;
      if (dia >= maes && dia < maes + 7) return 10 * pico;
      return emJanelaDeData(dia) ? 999 : 10;
    })])) };
}

test('categoria que dobrou no ano anterior cresce pela raiz do fator', () => {
  const v = loja(paraDia(2025, 1, 1), paraDia(2026, 4, 20), { Carnes: 4, Limpeza: 1 });
  const p = montarPlano(v, 'maes', 2026);
  const [carnes, limpeza] = p.categorias;
  assert.equal(p.dias[6], paraDia(2026, 5, 10));
  assert.equal(p.antecedencia, 13);
  assert.deepEqual(p.anos, [2025]);
  assert.ok(Math.abs(carnes.total - 140) < 1e-9);
  assert.ok(Math.abs(limpeza.total - 70) < 1e-9);
  assert.equal(carnes.semanaComum, 70);
  assert.equal(carnes.anoAnterior, 280);
  assert.deepEqual([carnes.picoForte, limpeza.picoForte], [true, false]);
});

test('sem ano anterior ou sem vendas recentes, recusa em vez de inventar', () => {
  const curta = loja(paraDia(2026, 1, 1), paraDia(2026, 4, 20), { A: 1 });
  assert.throws(() => montarPlano(curta, 'maes', 2026), (e) => e instanceof ErroDeUso && /ano anterior/.test(e.message));
  const minima = loja(paraDia(2026, 4, 1), paraDia(2026, 4, 20), { A: 1 });
  assert.throws(() => montarPlano(minima, 'maes', 2026), /8 semanas seguidas/);
  assert.throws(() => montarPlano(curta, 'natal', 2027), /mais de um ano/);
});

test('próximas datas incluem a virada do ano', () => {
  assert.deepEqual(proximasDatas(paraDia(2026, 12, 18)).map((d) => `${d.data} ${d.ano}`),
    ['pascoa 2027', 'maes 2027', 'namorados 2027', 'pais 2027']);
});

test('o exemplo gera plano para todas as datas oferecidas, em qualquer mês', () => {
  for (let mes = 1; mes <= 12; mes++) {
    const hoje = paraDia(2027, mes, 15);
    const texto = csvDeExemplo(hoje);
    const v = importar(texto, lerCabecalho(texto));
    for (const { data, ano } of proximasDatas(hoje)) assert.equal(montarPlano(v, data, ano).categorias.length, 6);
  }
});
