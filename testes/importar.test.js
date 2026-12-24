import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paraDia } from '../src/calculo.js';
import { ErroDeUso } from '../src/plano.js';
import { criarLeitorDeNumero, decodificar, importar, lerCabecalho, lerData, linhasDoCsv } from '../src/importar.js';

const ler = (texto) => importar(texto, lerCabecalho(texto));

test('campos entre aspas, linhas vazias e fim de linha do Windows', () => {
  assert.deepEqual([...linhasDoCsv('a;"b;""c""\nd";e\r\n\r\n1;;', ';')], [['a', 'b;"c"\nd', 'e'], [''], ['1', '', '']]);
  assert.throws(() => [...linhasDoCsv('a;"b', ';')], ErroDeUso);
});

test('datas brasileiras e ISO; data impossível é recusada', () => {
  const esperado = paraDia(2026, 12, 24);
  for (const t of ['24/12/2026', '24/12/26', '24-12-2026', '2026-12-24', '24/12/2026 18:30', '2026-12-24T10:00:00']) {
    assert.equal(lerData(t), esperado, t);
  }
  for (const t of ['31/02/2026', '12/24/2026', 'Total', '', '24/12/20267']) assert.equal(lerData(t), null, t);
});

test('separador decimal é decidido pela coluna inteira', () => {
  const numeros = (v) => v.map(criarLeitorDeNumero(v));
  assert.deepEqual(numeros(['1.234,5', '12', '1.000']), [1234.5, 12, 1000]);
  assert.deepEqual(numeros(['1.234', '12']), [1234, 12]);
  assert.deepEqual(numeros(['1.234', '12.5']), [1.234, 12.5]);
  assert.deepEqual(numeros(['12.000', '3.000']), [12, 3]);
  assert.deepEqual(numeros(['0.350', '1.200', '5']), [0.35, 1.2, 5]);
  assert.deepEqual(numeros(['1,234.50', '2']), [1234.5, 2]);
  assert.deepEqual(numeros(['-3', 'abc', '1e9']), [-3, NaN, NaN]);
});

test('acha o cabeçalho depois do título, soma repetidas e aponta o que ignorou', () => {
  const v = ler([
    'Mercado Exemplo', 'Período: 2026;;;', 'Dt. Venda;Produto;Seção;Qtde.',
    '01/06/2026;Pão;Padaria;10,5', '01/06/2026;Bolo;Padaria;2', '02/06/2026;Pão;Padaria;-4',
    '03/06/2026;Leite;Frios;78996270', '03/06/2026;Leite;;1', 'Total;;;999', '03/06/2026;Pão;Padaria;x',
  ].join('\n'));
  assert.equal(v.inicio, paraDia(2026, 6, 1));
  assert.deepEqual(Object.fromEntries(v.categorias), { Padaria: [12.5, 0, 0], 'Sem setor': [0, 0, 1] });
  assert.equal(v.lidas, 4);
  assert.deepEqual(v.ignoradas, { data: [9], quantidade: [10], impossivel: [7] });
});

test('domingo fechado é venda zero; semana sem nenhuma linha é falta de informação', () => {
  const v = ler('data,setor,qtd\n2026-06-01,A,5\n2026-06-03,A,5\n2026-06-20,A,5');
  const qtd = v.categorias.get('A');
  assert.equal(qtd[1], 0);
  assert.ok(qtd.slice(3, 19).every(Number.isNaN));
  assert.deepEqual(v.lacunas, [[paraDia(2026, 6, 4), paraDia(2026, 6, 19)]]);
});

test('arquivo do Excel, sem colunas ou com coluna repetida gera mensagem clara', () => {
  assert.throws(() => lerCabecalho('PK\u0003\u0004'), /Salvar como/);
  assert.throws(() => lerCabecalho(''), ErroDeUso);
  assert.throws(() => ler('a;b;c\n1;2;3'), /três colunas/);
  assert.equal(decodificar(new Uint8Array([0x53, 0x65, 0xe7, 0xe3, 0x6f])), 'Seção');
});
