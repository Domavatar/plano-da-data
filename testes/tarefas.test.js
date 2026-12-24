import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paraDia } from '../src/calculo.js';
import { agenda, comparar, montarTarefas, textoParaEnviar } from '../src/tarefas.js';

const inicio = paraDia(2027, 3, 22);
const HOJE = paraDia(2026, 12, 24);
const setor = (nome, razoes, extra = {}) => {
  const comum = Array(7).fill(100), previsto = razoes.map((r) => 100 * r);
  return { nome, comum, previsto, total: previsto.reduce((s, x) => s + x), semanaComum: 700, crescimentoAnterior: 1.3, semHistorico: false, picoForte: false, ...extra };
};
const plano = (categorias, antecedencia = 10) => ({ dias: Array.from({ length: 7 }, (_, i) => inicio + i), antecedencia, categorias });
const achar = (tarefas, id) => tarefas.find((t) => t.id === id);

test('comparação arredonda de 5 em 5 e vira "vezes" a partir do dobro', () => {
  assert.equal(comparar(1.16), 'cerca de 15% a mais que numa semana comum');
  assert.equal(comparar(0.88), 'cerca de 10% a menos que numa semana comum');
  assert.equal(comparar(1.02), 'o mesmo de uma semana comum');
  assert.equal(comparar(1.96), 'cerca de 95% a mais que numa semana comum');
  assert.equal(comparar(2.24), '2,2 vezes o de uma semana comum');
});

test('prazo do pedido conta para trás e sai do fim de semana', () => {
  const p = plano([setor('Bebidas', Array(7).fill(1.16)), setor('Frios', Array(7).fill(1)), setor('Sem prazo', Array(7).fill(1))]);
  const t = montarTarefas(p, { Bebidas: 10, Frios: 8 }, HOJE);
  assert.equal(achar(t, 'pedido-Bebidas').dia, paraDia(2027, 3, 12));
  assert.match(achar(t, 'pedido-Bebidas').titulo, /15% a mais/);
  assert.equal(achar(t, 'pedido-Frios').dia, paraDia(2027, 3, 12)); // 14/03 é domingo
  assert.equal(achar(t, 'pedido-Sem prazo').dia, null);
  assert.equal(t.at(-1).id, 'pedido-Sem prazo');
});

test('pico forte e falta de histórico não viram ordem fechada', () => {
  const t = montarTarefas(plano([
    setor('Chocolates', Array(7).fill(2.2), { picoForte: true, crescimentoAnterior: 4.8 }),
    setor('Novo', Array(7).fill(1), { semHistorico: true, crescimentoAnterior: null }),
    setor('Sazonal', Array(7).fill(0), { total: 0, semanaComum: 0 }),
  ]), {}, HOJE);
  assert.match(achar(t, 'pedido-Chocolates').titulo, /pelo menos 2,2 vezes/);
  assert.match(achar(t, 'pedido-Chocolates').detalhe, /4,8 vezes/);
  assert.match(achar(t, 'pedido-Novo').titulo, /decida a quantidade/);
  assert.match(achar(t, 'pedido-Sazonal').titulo, /decida se vai pedir/);
});

test('reforço por dia alimenta a escala; dia sem venda pede confirmação', () => {
  const t = montarTarefas(plano([setor('Padaria', [1, 1, 1, 1, 0, 1.5, 1.1]), setor('Carnes', [1, 1, 1, 1, 0, 2.1, 1])]), {}, HOJE);
  assert.deepEqual(t.filter((x) => x.fase === 'semana').map((x) => x.id), ['dia-4', 'dia-5']);
  assert.match(achar(t, 'dia-4').titulo, /Confirme se a loja abre/);
  assert.match(achar(t, 'dia-5').detalhe, /Carnes \(2,1 vezes\), Padaria \(\+50%\)/);
  const soUm = montarTarefas(plano([setor('A', Array(7).fill(3)), setor('B', Array(7).fill(1)), setor('C', Array(7).fill(1))]), { A: 1 }, HOJE);
  assert.equal(soUm.some((x) => x.fase === 'semana' || x.id === 'escala'), false);
  assert.match(achar(soUm, 'pedido-A').detalhe, /^Primeira entrega/);
  assert.match(achar(t, 'escala').detalhe, /: sábado, 27\/03\.$/);
  assert.equal(achar(t, 'escala').dia, paraDia(2027, 3, 15));
});

test('prazo vencido é marcado e vendas antigas pedem novo plano', () => {
  const p = plano([setor('A', Array(7).fill(1)), setor('B', Array(7).fill(1))], 88);
  const t = montarTarefas(p, { A: 120, B: 10 }, HOJE);
  assert.equal(t[0].id, 'pedido-A');
  assert.equal(t[0].vencida, true);
  assert.equal(achar(t, 'refazer').dia, paraDia(2027, 3, 9));
  assert.equal(achar(montarTarefas(plano(p.categorias), { B: 10 }, HOJE), 'refazer'), undefined);
});

test('texto e agenda trazem as tarefas; agenda escapa e dobra linhas', () => {
  const t = montarTarefas(plano([setor('Pães, bolos; tortas à moda da casa', Array(7).fill(1.5)), setor('X', Array(7).fill(1))]), { 'Pães, bolos; tortas à moda da casa': 120 }, HOJE);
  const texto = textoParaEnviar('Páscoa de 2027', t);
  assert.match(texto, /prazo vencido/);
  assert.match(texto, /\*Pedidos sem prazo definido\*\n- X:/);
  const ics = agenda('pascoa-2027', 'Páscoa de 2027', t, HOJE);
  assert.ok(ics.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75));
  const inteiro = ics.replaceAll('\r\n ', '');
  assert.match(inteiro, /SUMMARY:ATRASADO: Pães\\, bolos\\; tortas/);
  assert.match(inteiro, /DTSTART;VALUE=DATE:20261224/);
  assert.equal(inteiro.match(/BEGIN:VEVENT/g).length, t.filter((x) => x.dia !== null).length);
});
