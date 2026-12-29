import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paraDia } from '../src/calculo.js';
import { aplicar, momento, novoCodigo, novoId, virarDia, visaoDoSetor } from '../src/comandos.js';
import { diaValido, lojaDeExemplo, lojaValida } from '../src/loja.js';
import { qr } from '../src/qr.js';

const SABADO = paraDia(2027, 3, 27);
function preparar() {
  const estado = { loja: lojaDeExemplo(), dia: null, anterior: null, picos: [] };
  virarDia(estado, SABADO);
  const fazer = (c, hora = 540, setor = null, hoje = SABADO) => aplicar(estado, { id: novoId(), dia: SABADO, ...c }, { hoje, hora }, setor);
  return { estado, fazer };
}

test('celular do setor só mexe no próprio setor', () => {
  const { estado, fazer } = preparar();
  const antes = JSON.stringify(estado);
  for (const c of [
    { tipo: 'concluir', alvo: 'frango-630' }, { tipo: 'avisar', alvo: 'frango', aviso: 'acabou' }, { tipo: 'decidir', alvo: 'x', aceito: true },
    { tipo: 'faltar', alvo: 'rosa' }, { tipo: 'fechar', sobras: {} }, { tipo: 'nome', nome: 'Outra' }, { tipo: 'remover', lista: 'produtos', alvo: 'pao' },
    { tipo: 'guardar', lista: 'produtos', item: estado.loja.produtos[0] }, { tipo: 'picos', picos: [] }, { tipo: 'descartar' }, { tipo: 'constructor' },
  ]) assert.ok(fazer(c, 540, 'Padaria').erro, c.tipo);
  assert.equal(JSON.stringify(estado), antes);
  assert.deepEqual(fazer({ tipo: 'concluir', alvo: 'pao-420' }, 420, 'Padaria'), {});
  assert.ok(fazer({ tipo: 'avisar', alvo: 'pao', aviso: 'acabou' }, 540, 'Padaria').alerta);
});

test('o que vai para o celular do setor não leva preço, custo nem dados dos outros', () => {
  const { estado, fazer } = preparar();
  fazer({ tipo: 'concluir', alvo: 'pao-420' });
  fazer({ tipo: 'avisar', alvo: 'pao', aviso: 'acabou' });
  const texto = JSON.stringify(visaoDoSetor(estado, 'Padaria'));
  for (const proibido of ['preco', 'custo', 'Frango', 'Nilo', 'Rotisseria']) assert.ok(!texto.includes(proibido), proibido);
  assert.ok(texto.includes('Pão francês') && texto.includes('Rosa'));
  // O celular aplica o próprio toque sobre essa visão antes de o servidor responder.
  const visao = visaoDoSetor(estado, 'Padaria');
  for (const aviso of ['acabou', 'acabando', 'parado']) assert.equal(aplicar(visao, { id: 'a', dia: SABADO, tipo: 'avisar', alvo: 'bolo', aviso }, { hoje: SABADO, hora: 600 }, 'Padaria').erro, undefined);
});

test('dia que ficou aberto não prende a equipe e ainda pode ser fechado', () => {
  const { estado, fazer } = preparar();
  fazer({ tipo: 'concluir', alvo: 'pao-420' });
  virarDia(estado, SABADO + 1);
  assert.equal(estado.dia.data, SABADO + 1);
  assert.equal(estado.anterior.data, SABADO);
  // Toque de ontem que chegou atrasado cai no dia de ontem.
  fazer({ tipo: 'avisar', alvo: 'pao', aviso: 'acabou' }, 600, 'Padaria', SABADO);
  assert.equal(estado.anterior.avisos.length, 1);
  assert.ok(fazer({ tipo: 'fechar', sobras: { pao: 9999 } }).erro);
  assert.ok(fazer({ tipo: 'fechar', sobras: { pao: 0 } }).fechamento.perdido > 0);
  assert.equal(estado.anterior, null);
  assert.equal(estado.loja.historico.at(-1).data, SABADO);
  assert.ok(estado.loja.produtos[0].ajuste > 1);
  assert.match(fazer({ tipo: 'concluir', alvo: 'pao-420' }).erro, /mudou de dia/);
});

test('cadastro inválido é recusado e o válido não apaga o que a loja aprendeu', () => {
  const { estado, fazer } = preparar();
  const pao = estado.loja.produtos[0];
  pao.ajuste = 1.3;
  const { ajuste, ...item } = pao;
  for (const ruim of [{ ...item, tamanhoLote: 0 }, { ...item, id: '__proto__' }, { ...item, nome: 7 }, null, []]) assert.ok(fazer({ tipo: 'guardar', lista: 'produtos', item: ruim }).erro);
  assert.ok(fazer({ tipo: 'guardar', lista: '__proto__', item }).erro);
  assert.equal(fazer({ tipo: 'guardar', lista: 'produtos', item: { ...item, vendaComum: 90, intruso: 1 } }).refeita, true);
  assert.equal(pao.ajuste, 1.3);
  assert.equal(pao.vendaComum, 90);
  assert.equal(pao.intruso, undefined);
  fazer({ tipo: 'concluir', alvo: 'pao-420' });
  assert.equal(fazer({ tipo: 'guardar', lista: 'produtos', item: { ...item, vendaComum: 10 } }).refeita, false);
  assert.match(fazer({ tipo: 'remover', lista: 'produtos', alvo: 'pao' }).erro, /Feche o dia/);
});

test('hora da loja segue o fuso dela', () => {
  const ms = Date.UTC(2027, 2, 28, 1, 30);
  assert.deepEqual(momento(ms, 'America/Sao_Paulo'), { hoje: SABADO, hora: 22 * 60 + 30 });
  assert.deepEqual(momento(ms, 'America/Manaus'), { hoje: SABADO, hora: 21 * 60 + 30 });
  assert.equal(momento(Date.UTC(2027, 2, 28, 3, 0), 'America/Sao_Paulo').hora, 0);
  assert.throws(() => momento(ms, 'Lugar/Nenhum'));
});

test('QR code cabe o convite e recusa endereço longo demais', () => {
  const m = qr(`https://plano-da-data.exemplo.workers.dev/#loja=${novoCodigo()}&chave=${novoCodigo()}`);
  assert.equal(m.length, 41);
  assert.ok(m.flat().every((x) => typeof x === 'boolean'));
  // Desenho conferido com um leitor independente (jsQR) em 29/12/2026.
  assert.equal(parseInt(qr('a').flat().map(Number).join('').slice(0, 41), 2), 2183668747391);
  assert.throws(() => qr('x'.repeat(135)), RangeError);
});

test('celular de setor não enche o dia a ponto de travar o gerente', () => {
  const { estado, fazer } = preparar();
  let recusado = null;
  for (let i = 0; i < 1600 && !recusado; i++) recusado = fazer({ tipo: 'avisar', alvo: 'bolo', aviso: 'parado' }, 540, 'Padaria').erro;
  assert.match(recusado, /marcações demais/);
  assert.ok(JSON.stringify(estado).length < 1_000_000);
  assert.ok(fazer({ tipo: 'fechar', sobras: {} }).fechamento);
});

test('dia e loja que chegam pela rede são conferidos por inteiro', () => {
  const { estado, fazer } = preparar();
  fazer({ tipo: 'concluir', alvo: 'pao-420' });
  const { alerta } = fazer({ tipo: 'avisar', alvo: 'pao', aviso: 'acabou' });
  fazer({ tipo: 'decidir', alvo: alerta.id, aceito: true });
  fazer({ tipo: 'faltar', alvo: 'davi' }, 360);
  assert.ok(diaValido(estado.dia));
  for (const estrago of [{ alertas: [null] }, { previsao: null }, { registro: [{}] }, { tarefas: [{ id: 'x' }] }, { ausentes: [1] }, { fechamento: {} }]) assert.ok(!diaValido({ ...estado.dia, ...estrago }), JSON.stringify(estrago));
  fazer({ tipo: 'fechar', sobras: { pao: 1 } });
  assert.ok(diaValido(JSON.parse(JSON.stringify(estado.dia))));
  assert.ok(lojaValida(JSON.parse(JSON.stringify(estado.loja))));
  for (const estrago of [{ historico: [null] }, { produtos: [null] }, { equipe: [{ ...estado.loja.equipe[0], id: undefined }] }]) assert.ok(!lojaValida({ ...estado.loja, ...estrago }));
});
