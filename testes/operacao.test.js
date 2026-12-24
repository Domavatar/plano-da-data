import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paraDia } from '../src/calculo.js';
import { erroDaPessoa, erroDoProduto, lojaDeExemplo, lojaValida, picoDoDia, picoDoPlano, picoValido } from '../src/loja.js';
import * as op from '../src/operacao.js';
import { criarSimulacao, rodar } from '../src/simulador.js';

const SABADO = paraDia(2027, 3, 27);
const PICO = { chave: 'p', nome: 'Páscoa', fatores: { Padaria: 1.4, Rotisseria: 1.4, 'Açougue': 1.25, Hortifruti: 1.4 } };
function preparar(ajustar = () => {}) {
  const loja = lojaDeExemplo();
  ajustar(loja);
  return { loja, dia: op.abrirDia(loja, SABADO), achar: (id) => loja.produtos.find((p) => p.id === id) };
}
const levas = (dia, id) => dia.tarefas.filter((t) => t.produto === id && !t.cancelada);

test('levas do dia cobrem a previsão e a data forte aumenta a lista', () => {
  const { loja, dia, achar } = preparar();
  const pao = achar('pao');
  const total = levas(dia, 'pao').reduce((s, t) => s + t.qtd, 0);
  assert.ok(Math.abs(total - dia.previsao.pao) <= pao.tamanhoLote / 2);
  assert.ok(Math.abs(op.fatia(loja, pao, 0, 1440) - 1) < 1e-9);
  assert.equal(op.fatia(loja, achar('frango'), 0, 630), 0);
  assert.ok(Math.abs(op.abrirDia(loja, SABADO, PICO).previsao.pao / dia.previsao.pao - 1.4) < 1e-9);
});

test('acabou antes da hora: sugere leva extra e aumenta as seguintes; aceitar muda a lista', () => {
  const { loja, dia } = preparar();
  op.concluir(loja, dia, 'pao-420', 420);
  const a = op.avisar(loja, dia, 'pao', 'acabou', 9 * 60);
  assert.equal(a.acao.tipo, 'produzir');
  assert.match(a.texto, /mais rápida que o previsto/);
  assert.equal(op.avisar(loja, dia, 'pao', 'acabou', 9 * 60 + 5), null);
  const antes = levas(dia, 'pao').find((t) => t.id === 'pao-960').qtd;
  op.decidir(loja, dia, a.id, true, 9 * 60 + 10);
  const extra = levas(dia, 'pao').find((t) => t.extra);
  assert.equal(extra.hora, 9 * 60 + 50);
  assert.ok(levas(dia, 'pao').find((t) => t.id === 'pao-960').qtd > antes);
  op.decidir(loja, dia, a.id, true, 9 * 60 + 10);
  assert.equal(levas(dia, 'pao').filter((t) => t.extra).length, 1);
});

test('leva atrasada vem antes de leva extra; perto de fechar não manda produzir', () => {
  const { loja, dia } = preparar();
  assert.match(op.avisar(loja, dia, 'pao', 'acabou', 8 * 60).titulo, /leva das 7h não saiu/);
  for (const t of levas(dia, 'pao')) op.concluir(loja, dia, t.id, t.hora);
  const tarde = op.avisar(loja, dia, 'pao', 'acabou', 20 * 60 + 15);
  assert.equal(tarde.estado, 'informado');
  assert.match(tarde.texto, /Não compensa/);
});

test('nenhuma sugestão promete leva antes do tempo de preparo nem depois de fechar', () => {
  for (const id of lojaDeExemplo().produtos.map((p) => p.id)) for (let hora = 420; hora < 1260; hora += 15) {
    const { loja, dia, achar } = preparar();
    for (const t of levas(dia, id)) if (t.hora <= hora) op.concluir(loja, dia, t.id, t.hora);
    const proxima = levas(dia, id).find((t) => t.feita === null);
    const { acao } = op.avisar(loja, dia, id, 'acabou', hora);
    assert.ok(acao === null || acao.tipo !== 'reforcar' || acao.reforcos.length, `${id} ${hora}`);
    if (acao?.tipo === 'adiantar' || acao?.tipo === 'produzir') {
      assert.equal(acao.hora, hora + achar(id).preparo);
      assert.ok(acao.hora < loja.fecha, `${id} ${hora}`);
      if (acao.tipo === 'adiantar') assert.ok(acao.hora < proxima.hora, `${id} ${hora}`);
    }
  }
});

test('produto parado reduz a próxima leva; sem leva, desconto nunca passa do custo', () => {
  const { loja, dia, achar } = preparar();
  const antes = levas(dia, 'moida')[0].qtd;
  const a = op.avisar(loja, dia, 'moida', 'parado', 6 * 60);
  op.decidir(loja, dia, a.id, true, 6 * 60);
  assert.equal(levas(dia, 'moida')[0].qtd, antes - 5);
  for (const t of levas(dia, 'moida')) op.concluir(loja, dia, t.id, t.hora);
  const { acao } = op.avisar(loja, dia, 'moida', 'parado', 18 * 60);
  const p = achar('moida');
  assert.equal(acao.tipo, 'desconto');
  assert.ok(p.preco * (1 - acao.desconto / 100) >= p.custo);
});

test('falta chama quem sabe o setor, sem esvaziar o outro nem passar do horário', () => {
  const { loja, dia } = preparar();
  const a = op.faltar(loja, dia, 'davi', 360);
  assert.deepEqual([a.acao.pessoa, a.acao.das, a.acao.ate], ['cida', 360, 840]);
  assert.equal(op.faltar(loja, dia, 'davi', 360), null);
  op.decidir(loja, dia, a.id, true, 360);
  assert.ok(op.equipeDoSetor(loja, dia, 'Padaria').some((p) => p.id === 'cida'));
  assert.ok(!op.equipeDoSetor(loja, dia, 'Rotisseria').some((p) => p.id === 'cida'));
  assert.ok(dia.tarefas.find((t) => t.id === 'rotina-embalagens').adiada);
  op.voltar(dia, 'davi');
  assert.equal(dia.trocas.length, 0);

  const outro = preparar((l) => { l.equipe.find((p) => p.id === 'nilo').folgas = [6]; });
  assert.equal(op.faltar(outro.loja, outro.dia, 'davi', 360).acao.tipo, 'adiar');
});

test('fechamento conta perda e falta, e corrige aos poucos o dia seguinte', () => {
  const { loja, dia, achar } = preparar();
  for (const id of ['pao', 'bolo', 'alface']) op.concluir(loja, dia, levas(dia, id)[0].id, levas(dia, id)[0].hora);
  op.avisar(loja, dia, 'pao', 'acabou', 9 * 60);
  const f = op.fecharDia(loja, dia, { bolo: 10 });
  const de = (id) => f.porProduto.find((x) => x.produto === id);
  assert.equal(f.perda, 90);
  assert.ok(f.perdido > 0);
  assert.ok(achar('pao').ajuste > 1 && achar('pao').ajuste <= 1.3);
  assert.ok(achar('bolo').ajuste < 1 && achar('bolo').ajuste >= 0.85);
  assert.equal(de('alface').mudanca, 0);
  assert.equal(op.diasSeguidosAcabando(loja, 'pao'), 1);
});

test('dia de data forte não mexe na previsão dos dias comuns', () => {
  const loja = lojaDeExemplo();
  const dia = op.abrirDia(loja, SABADO, PICO);
  op.concluir(loja, dia, 'pao-420', 420);
  op.avisar(loja, dia, 'pao', 'acabou', 540);
  op.fecharDia(loja, dia, {});
  const comum = lojaDeExemplo();
  assert.equal(op.abrirDia(loja, SABADO + 7).previsao.pao, op.abrirDia(comum, SABADO + 7).previsao.pao);
  assert.ok(op.abrirDia(loja, SABADO + 1, PICO).previsao.pao > op.abrirDia(comum, SABADO + 1, PICO).previsao.pao);
});

test('simulação: reagir perde menos venda, e o cadastro não é alterado pela comparação', () => {
  const correr = (aceitar) => {
    const loja = lojaDeExemplo();
    return rodar(criarSimulacao(loja, op.abrirDia(loja, SABADO, PICO)), aceitar);
  };
  const com = correr(true), sem = correr(false);
  assert.ok(com.perdido < sem.perdido / 2);
  assert.deepEqual(correr(false), sem);
});

test('cadastro inválido é recusado e plano de data casa setor com ou sem acento', () => {
  const loja = lojaDeExemplo();
  assert.ok(lojaValida(loja) && lojaValida(JSON.parse(JSON.stringify(loja))));
  for (const errada of [null, {}, { ...loja, produtos: [{ ...loja.produtos[0], horarios: [900, 420] }] }, { ...loja, semana: [1] }]) assert.equal(lojaValida(errada), false);
  assert.match(erroDoProduto({ ...loja.produtos[0], tamanhoLote: 0 }), /leva/);
  assert.match(erroDoProduto({ ...loja.produtos[0], preco: NaN }), /preço/);
  assert.match(erroDaPessoa({ ...loja.equipe[0], folgas: [-1] }), /folgas/);
  const pico = picoDoPlano({ dias: [SABADO - 5], categorias: [{ nome: 'ACOUGUE', comum: Array(7).fill(10), previsto: Array(7).fill(15) }] }, 'pascoa-2027', 'Páscoa');
  assert.ok(picoValido(pico));
  assert.deepEqual(picoDoDia([pico], SABADO, loja).fatores, { 'Açougue': 1.5 });
  assert.equal(picoDoDia([pico], SABADO + 2, loja), null);
});

test('aviso e entrega no mesmo minuto valem na ordem em que foram dados', () => {
  const { loja, dia, achar } = preparar();
  const pao = achar('pao');
  op.concluir(loja, dia, 'pao-420', 600);
  op.avisar(loja, dia, 'pao', 'acabou', 600);
  assert.equal(op.semEstoque(dia, pao, 600), true);
  assert.ok(op.naoVendido(loja, dia, pao, 720) > 0);
  op.concluir(loja, dia, 'pao-660', 600);
  assert.equal(op.semEstoque(dia, pao, 600), false);
  assert.equal(op.naoVendido(loja, dia, pao, 720), 0);
});

test('produto que acabou não tem a previsão reduzida por leva sem marcar', () => {
  const { loja, dia, achar } = preparar();
  op.concluir(loja, dia, 'pao-960', 20 * 60);
  op.avisar(loja, dia, 'pao', 'acabou', 20 * 60 + 50);
  op.fecharDia(loja, dia, { pao: 0 });
  assert.ok((achar('pao').ajuste ?? 1) >= 1);
});
