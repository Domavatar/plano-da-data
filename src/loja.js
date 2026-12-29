import { DIAS_JANELA } from './calculo.js';
import { simplificar } from './importar.js';

// Loja inventada: serve à simulação e de ponto de partida para quem cadastra a própria.
const h = (hora, min = 0) => hora * 60 + min;

export const lojaDeExemplo = () => ({
  nome: 'Mercado Exemplo',
  abre: h(7),
  fecha: h(21),
  semana: [0.8, 0.8, 0.85, 0.9, 0.95, 1.25, 1.45],
  produtos: [
    { id: 'pao', nome: 'Pão francês', setor: 'Padaria', unidade: 'kg', lote: 'fornada', tamanhoLote: 10, preco: 18, custo: 7, vendaComum: 60, preparo: 40, horarios: [h(7), h(11), h(16)] },
    { id: 'queijo', nome: 'Pão de queijo', setor: 'Padaria', unidade: 'un', lote: 'assadeira', tamanhoLote: 30, preco: 3.5, custo: 1.2, vendaComum: 150, preparo: 30, horarios: [h(7), h(15)] },
    { id: 'bolo', nome: 'Bolo caseiro', setor: 'Padaria', unidade: 'un', lote: 'leva', tamanhoLote: 4, preco: 22, custo: 9, vendaComum: 14, preparo: 90, horarios: [h(8), h(14)] },
    { id: 'frango', nome: 'Frango assado', setor: 'Rotisseria', unidade: 'un', lote: 'leva', tamanhoLote: 8, preco: 45, custo: 24, vendaComum: 34, preparo: 75, horarios: [h(10, 30), h(17)] },
    { id: 'lasanha', nome: 'Lasanha', setor: 'Rotisseria', unidade: 'un', lote: 'assadeira', tamanhoLote: 6, preco: 32, custo: 14, vendaComum: 16, preparo: 60, horarios: [h(10, 30), h(16, 30)] },
    { id: 'peixe', nome: 'Filé de peixe', setor: 'Açougue', unidade: 'kg', lote: 'bandeja', tamanhoLote: 5, preco: 48, custo: 34, vendaComum: 20, preparo: 20, horarios: [h(7), h(13)] },
    { id: 'moida', nome: 'Carne moída', setor: 'Açougue', unidade: 'kg', lote: 'bandeja', tamanhoLote: 5, preco: 36, custo: 26, vendaComum: 38, preparo: 20, horarios: [h(7), h(11), h(16, 30)] },
    { id: 'banana', nome: 'Banana', setor: 'Hortifruti', unidade: 'kg', lote: 'caixa', tamanhoLote: 18, preco: 6, custo: 3.2, vendaComum: 85, preparo: 15, horarios: [h(7), h(12), h(16, 30)] },
    { id: 'alface', nome: 'Alface', setor: 'Hortifruti', unidade: 'un', lote: 'caixa', tamanhoLote: 12, preco: 4, custo: 1.6, vendaComum: 60, preparo: 15, horarios: [h(7), h(15)] },
  ],
  equipe: [
    { id: 'rosa', nome: 'Rosa', setor: 'Padaria', sabe: ['Padaria'], entra: h(5), sai: h(13), folgas: [1, 2] },
    { id: 'davi', nome: 'Davi', setor: 'Padaria', sabe: ['Padaria', 'Rotisseria'], entra: h(6), sai: h(14), folgas: [2, 3] },
    { id: 'lia', nome: 'Lia', setor: 'Padaria', sabe: ['Padaria'], entra: h(13), sai: h(21), folgas: [1, 3] },
    { id: 'nilo', nome: 'Nilo', setor: 'Rotisseria', sabe: ['Rotisseria'], entra: h(8), sai: h(16), folgas: [1, 2] },
    { id: 'cida', nome: 'Cida', setor: 'Rotisseria', sabe: ['Rotisseria', 'Padaria'], entra: h(6), sai: h(14), folgas: [3, 4] },
    { id: 'otto', nome: 'Otto', setor: 'Açougue', sabe: ['Açougue'], entra: h(6), sai: h(14), folgas: [1, 2] },
    { id: 'bia', nome: 'Bia', setor: 'Açougue', sabe: ['Açougue'], entra: h(13), sai: h(21), folgas: [2, 3] },
    { id: 'gil', nome: 'Gil', setor: 'Hortifruti', sabe: ['Hortifruti', 'Açougue'], entra: h(6), sai: h(14), folgas: [1, 4] },
    { id: 'nina', nome: 'Nina', setor: 'Hortifruti', sabe: ['Hortifruti'], entra: h(13), sai: h(21), folgas: [2, 4] },
  ],
  rotinas: [
    { id: 'validade', titulo: 'Conferir validade da geladeira', setor: 'Rotisseria', hora: h(9), podeEsperar: false },
    { id: 'embalagens', titulo: 'Organizar o estoque de embalagens', setor: 'Padaria', hora: h(10), podeEsperar: true },
    { id: 'forno', titulo: 'Limpeza pesada do forno', setor: 'Rotisseria', hora: h(14), podeEsperar: true },
    { id: 'banca', titulo: 'Tirar fruta machucada da banca', setor: 'Hortifruti', hora: h(10), podeEsperar: false },
    { id: 'camara', titulo: 'Conferir temperatura da câmara fria', setor: 'Açougue', hora: h(8), podeEsperar: false },
  ],
  historico: [],
});

const texto = (x, max = 80) => typeof x === 'string' && x.trim() !== '' && x.length <= max;
const faixa = (x, min, max) => typeof x === 'number' && x >= min && x <= max;
const minutos = (x) => Number.isInteger(x) && x >= 0 && x <= 1440;

export function erroDoProduto(p) {
  if (!texto(p.nome)) return 'Dê um nome ao produto.';
  if (!texto(p.setor)) return 'Informe o setor.';
  if (!texto(p.unidade, 12) || !texto(p.lote, 20)) return 'Informe a unidade e o nome da leva, como kg e fornada.';
  if (!faixa(p.tamanhoLote, 0.01, 1e5)) return 'A leva precisa ter um tamanho maior que zero.';
  if (!faixa(p.vendaComum, 0, 1e5)) return 'A venda num dia comum precisa ser um número.';
  if (p.vendaComum / p.tamanhoLote > 500) return 'A leva está pequena demais para essa venda.';
  if (!faixa(p.preco, 0.01, 1e5) || !faixa(p.custo, 0, 1e5)) return 'Informe preço e custo em reais.';
  if (!Number.isInteger(p.preparo) || !faixa(p.preparo, 0, 600)) return 'O preparo vai de 0 a 600 minutos.';
  if (!Array.isArray(p.horarios) || !p.horarios.length || p.horarios.length > 12 || !p.horarios.every(minutos)) return 'Informe os horários das levas, como 7:00, 11:00.';
  if (p.horarios.some((x, i) => i && x <= p.horarios[i - 1])) return 'Coloque os horários em ordem, sem repetir.';
  return null;
}
export function erroDaPessoa(p) {
  if (!texto(p.nome)) return 'Dê um nome à pessoa.';
  if (!texto(p.setor)) return 'Informe o setor.';
  if (!Array.isArray(p.sabe) || !p.sabe.every((s) => texto(s))) return 'Informe os setores que a pessoa sabe fazer.';
  if (!minutos(p.entra) || !minutos(p.sai) || p.sai <= p.entra) return 'A saída precisa ser depois da entrada.';
  if (!Array.isArray(p.folgas) || !p.folgas.every((d) => Number.isInteger(d) && d >= 0 && d < 7)) return 'Escreva as folgas como dom, seg, ter.';
  return null;
}
export const erroDaRotina = (r) => (!texto(r.titulo) ? 'Descreva a tarefa.' : !texto(r.setor) ? 'Informe o setor.' : !minutos(r.hora) ? 'Informe a hora.' : null);

export const identificador = (x) => typeof x === 'string' && /^[a-z0-9][\w-]{0,99}$/i.test(x);
const todos = (lista, teste) => Array.isArray(lista) && lista.every((x) => Boolean(x) && typeof x === 'object' && teste(x));
const formato = (x, campos) => Boolean(x) && typeof x === 'object' && Object.entries(campos).every(([k, tipo]) => typeof x[k] === tipo);
const comFormato = (lista, campos) => todos(lista, (x) => formato(x, campos));

// O armazenamento do navegador pode ter versão antiga ou ter sido editado, e a loja também chega pela rede.
export function lojaValida(l) {
  return Boolean(l) && texto(l.nome) && minutos(l.abre) && minutos(l.fecha) && l.fecha > l.abre
    && Array.isArray(l.semana) && l.semana.length === 7 && l.semana.every((x) => faixa(x, 0, 10))
    && todos(l.produtos, (p) => identificador(p.id) && !erroDoProduto(p))
    && todos(l.equipe, (p) => identificador(p.id) && !erroDaPessoa(p))
    && todos(l.rotinas, (r) => identificador(r.id) && !erroDaRotina(r))
    && todos(l.historico, (d) => formato(d, { data: 'number', perda: 'number', perdido: 'number' }) && Array.isArray(d.acabou));
}
export function diaValido(d) {
  return formato(d, { data: 'number', previsao: 'object', ajustes: 'object' }) && Number.isInteger(d.data)
    && Boolean(d.previsao) && Object.values(d.previsao).every((x) => typeof x === 'number') && Boolean(d.ajustes)
    && todos(d.tarefas, (t) => identificador(t.id) && formato(t, { setor: 'string', hora: 'number' }) && (t.feita === null || typeof t.feita === 'number')
      && (t.produto ? formato(t, { produto: 'string', qtd: 'number' }) : formato(t, { titulo: 'string' })))
    && comFormato(d.avisos, { produto: 'string', tipo: 'string', hora: 'number', ordem: 'number' })
    && comFormato(d.alertas, { id: 'string', setor: 'string', titulo: 'string', texto: 'string', estado: 'string', hora: 'number', acao: 'object' })
    && comFormato(d.registro, { texto: 'string', hora: 'number' })
    && comFormato(d.trocas, { pessoa: 'string', de: 'string', para: 'string', das: 'number', ate: 'number' })
    && Array.isArray(d.ausentes) && d.ausentes.every(identificador)
    && (d.pico === null || formato(d.pico, { chave: 'string', nome: 'string', fatores: 'object' }))
    && (d.fechamento === null || (formato(d.fechamento, { perda: 'number', perdido: 'number' }) && comFormato(d.fechamento.porProduto, { produto: 'string', mudanca: 'number' })));
}
export const setoresDa = (loja) => [...new Set([...loja.produtos, ...loja.equipe, ...loja.rotinas].map((x) => x.setor))];

// Plano salvo na página de datas: quanto cada setor cresce em cada dia da semana da data.
export function picoDoPlano(plano, chave, nome) {
  return { chave, nome, inicio: plano.dias[0], setores: Object.fromEntries(plano.categorias.map((x) =>
    [simplificar(x.nome), x.previsto.map((q, i) => (x.comum[i] > 0 ? Math.min(10, q / x.comum[i]) : 1))])) };
}
export const picoValido = (p) => Boolean(p) && texto(p.chave) && texto(p.nome) && Number.isInteger(p.inicio)
  && Boolean(p.setores) && Object.values(p.setores).every((v) => Array.isArray(v) && v.length === DIAS_JANELA && v.every((x) => faixa(x, 0, 10)));

export function picoDoDia(picos, data, loja) {
  const pico = picos.find((p) => data >= p.inicio && data < p.inicio + DIAS_JANELA);
  if (!pico) return null;
  const fatores = Object.fromEntries(setoresDa(loja).filter((s) => pico.setores[simplificar(s)])
    .map((s) => [s, pico.setores[simplificar(s)][data - pico.inicio]]));
  return { chave: pico.chave, nome: pico.nome, fatores };
}
