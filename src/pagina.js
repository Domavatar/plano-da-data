import { csvDeExemplo, PRAZOS_DE_EXEMPLO } from './exemplo.js';
import { guardar, ler } from './guardar.js';
import { decodificar, importar, lerCabecalho } from './importar.js';
import { picoDoPlano, picoValido } from './loja.js';
import { ErroDeUso, montarPlano, NOMES, proximasDatas, RESSALVAS } from './plano.js';
import { agenda, comSemana, montarTarefas, PRAZO_MAXIMO, textoParaEnviar } from './tarefas.js';

const $ = (id) => document.getElementById(id);
const agora = new Date();
const HOJE = Date.UTC(agora.getFullYear(), agora.getMonth(), agora.getDate()) / 86400000;
const TAMANHO_MAXIMO = 150 * 1024 * 1024;
const MUITOS_SETORES = 60;

const formatar = (opcoes) => {
  const f = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC', ...opcoes });
  return (dia) => f.format(dia * 86400000);
};
const diaCompleto = formatar({ day: '2-digit', month: '2-digit', year: 'numeric' });
const diaCurto = formatar({ day: '2-digit', month: '2-digit' });
const semana = formatar({ weekday: 'short' });
const inteiro = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const numero = (x) => (x < 10 ? decimal : inteiro).format(x);

const SELETORES = { data: $('col-data'), categoria: $('col-categoria'), quantidade: $('col-quantidade') };
let texto, cabecalho, vendas, inventada, plano, tarefas, prazos;

function elemento(tag, conteudo, classe = '') {
  const e = document.createElement(tag);
  e.textContent = conteudo;
  e.className = classe;
  return e;
}
const lista = (id, frases) => {
  $(id).replaceChildren(...frases.map((f) => elemento('li', f)));
  $(id).hidden = !frases.length;
};

function tentar(acao) {
  $('mensagem').hidden = true;
  try {
    acao();
  } catch (erro) {
    if (!(erro instanceof ErroDeUso)) console.error(erro);
    $('mensagem').textContent = erro instanceof ErroDeUso ? erro.message : 'Não consegui ler este arquivo. Confira se ele é um CSV de vendas.';
    $('mensagem').hidden = false;
  }
}

function abrir(conteudo, ehExemplo) {
  $('conferencia').hidden = $('plano').hidden = true;
  tentar(() => {
    texto = conteudo;
    inventada = ehExemplo;
    prazos = inventada ? { ...PRAZOS_DE_EXEMPLO } : lerPrazos();
    cabecalho = lerCabecalho(texto);
    for (const [papel, select] of Object.entries(SELETORES)) {
      select.replaceChildren(new Option('Escolha', -1), ...cabecalho.campos.map((c, i) => new Option(c || `Coluna ${i + 1}`, i)));
      select.value = cabecalho.colunas[papel];
    }
    $('resumo').textContent = '';
    lista('avisos', []);
    $('conferencia').hidden = false;
    conferir();
  });
}

const quantas = (n, um, varios) => `${inteiro.format(n)} ${n === 1 ? um : varios}`;

function conferir() {
  $('plano').hidden = true;
  vendas = importar(texto, cabecalho);
  const { inicio, fim, categorias, lidas, ignoradas, lacunas } = vendas;
  $('resumo').textContent = `${inventada ? 'Loja inventada, só para demonstração. ' : ''}${quantas(lidas, 'linha lida', 'linhas lidas')}, de ${diaCompleto(inicio)} a ${diaCompleto(fim)}, em ${quantas(categorias.size, 'setor', 'setores')}.`;

  const motivos = {
    data: 'sem uma data válida', quantidade: 'com quantidade que não é número',
    impossivel: 'com quantidade acima de 100 mil num dia, provável código de barras no campo errado',
  };
  const avisos = Object.entries(motivos).filter(([m]) => ignoradas[m].length).map(([m, motivo]) =>
    `${quantas(ignoradas[m].length, 'linha ignorada', 'linhas ignoradas')} ${motivo}. Veja a linha ${ignoradas[m][0]} do arquivo.`);
  for (const [de, ate] of lacunas) avisos.push(`Nenhuma venda de ${diaCompleto(de)} a ${diaCompleto(ate)}. Tratei como período que faltou na planilha.`);
  if (categorias.size > MUITOS_SETORES) avisos.push('São muitos setores. Se a coluna escolhida é a de produtos, troque: por produto o cálculo erra demais.');
  lista('avisos', avisos);

  const datas = proximasDatas(HOJE);
  $('data').replaceChildren(...datas.map((d) => new Option(`${NOMES[d.data]}, ${diaCompleto(d.ultimoDia)}`, `${d.data} ${d.ano}`)));
  planejar();
}

function planejar() {
  $('plano').hidden = false;
  $('resultado').hidden = $('usado').hidden = true;
  for (const id of ['cabecalho', 'linhas', 'ressalvas']) $(id).replaceChildren();
  $('base').textContent = '';
  const [data, ano] = $('data').value.split(' ');
  $('titulo-plano').textContent = `${NOMES[data]} de ${ano}${inventada ? ' (loja inventada)' : ''}`;
  plano = montarPlano(vendas, data, Number(ano));

  $('base').textContent = `Semana de ${diaCompleto(plano.dias[0])} a ${diaCompleto(plano.dias[6])}. Parte da venda das últimas 8 semanas da planilha e do que aconteceu nesta data em ${plano.anos.join(', ')}.`;
  const ressalvas = [];
  if (RESSALVAS[data]) ressalvas.push(RESSALVAS[data]);
  lista('ressalvas', ressalvas);

  const titulos = document.createElement('tr');
  titulos.append(elemento('th', 'Setor'), ...plano.dias.map((d) => elemento('th', `${semana(d)}\n${diaCurto(d)}`)),
    elemento('th', 'Total', 'total'), elemento('th', 'Semana\ncomum'), elemento('th', `Em ${ano - 1}`));
  titulos.childNodes.forEach((th) => (th.scope = 'col'));
  $('cabecalho').append(titulos);
  $('linhas').append(...plano.categorias.map((x) => {
    const linha = document.createElement('tr');
    const nome = elemento('th', x.nome);
    nome.scope = 'row';
    const maior = Math.max(...x.previsto);
    linha.append(nome, ...x.previsto.map((q) => elemento('td', numero(q), q === maior ? 'forte' : '')),
      elemento('td', numero(x.total), 'total'), elemento('td', numero(x.semanaComum)),
      elemento('td', x.anoAnterior === null ? 'sem dado' : numero(x.anoAnterior)));
    return linha;
  }));
  mostrarPrazos();
  mostrarTarefas();
  $('resultado').hidden = false;
}

const prazoValido = (x) => Number.isInteger(x) && x >= 0 && x <= PRAZO_MAXIMO;
const lerPrazos = () => Object.fromEntries(Object.entries(ler('prazos') ?? {}).filter(([, x]) => prazoValido(x)));

function mostrarPrazos() {
  $('nota-prazos').textContent = inventada ? 'Os prazos abaixo também são inventados.' : 'Os prazos ficam guardados neste navegador.';
  $('usar').hidden = inventada; // plano de loja inventada não pode entrar na operação de verdade
  $('campos-prazos').replaceChildren(...plano.categorias.map(({ nome }) => {
    const rotulo = elemento('label', nome);
    const campo = document.createElement('input');
    Object.assign(campo, { type: 'number', min: 0, max: PRAZO_MAXIMO, step: 1, inputMode: 'numeric', placeholder: 'dias', value: prazos[nome] ?? '' });
    campo.addEventListener('input', () => {
      const dias = campo.value === '' ? NaN : Number(campo.value);
      if (prazoValido(dias)) prazos[nome] = dias;
      else delete prazos[nome];
      if (!inventada) guardar('prazos', prazos);
      mostrarTarefas();
    });
    rotulo.append(campo);
    return rotulo;
  }));
}

function mostrarTarefas() {
  tarefas = montarTarefas(plano, prazos, HOJE);
  const grupos = [
    ['Antes da semana', tarefas.filter((t) => t.fase === 'antes' && t.dia !== null)],
    ['Pedidos sem data-limite: informe o prazo do fornecedor', tarefas.filter((t) => t.dia === null)],
    ['Na semana da data', tarefas.filter((t) => t.fase === 'semana')],
  ];
  $('grupos').replaceChildren(...grupos.filter(([, itens]) => itens.length).flatMap(([nome, itens]) => {
    const ul = elemento('ul', '', 'tarefas');
    ul.append(...itens.map((t) => {
      const li = document.createElement('li');
      const quando = t.dia === null ? 'Sem prazo' : `${t.vencida ? 'Venceu ' : t.fase === 'antes' ? 'Até ' : ''}${comSemana(t.dia)}`;
      const corpo = document.createElement('div');
      corpo.append(elemento('strong', t.titulo), elemento('span', t.detalhe, 'detalhe'));
      li.append(elemento('span', quando, t.vencida ? 'quando vencida' : 'quando'), corpo);
      return li;
    }));
    return [elemento('h3', nome), ul];
  }));
  $('whatsapp').href = `https://wa.me/?text=${encodeURIComponent(textoParaEnviar($('titulo-plano').textContent, tarefas))}`;
}

$('arquivo').addEventListener('change', async (evento) => {
  const [arquivo] = evento.target.files;
  if (!arquivo) return;
  let conteudo;
  try {
    if (arquivo.size <= TAMANHO_MAXIMO) conteudo = decodificar(await arquivo.arrayBuffer());
  } catch (erro) {
    console.error(erro);
  }
  evento.target.value = '';
  if (conteudo === undefined) {
    $('conferencia').hidden = $('plano').hidden = true;
    tentar(() => { throw new ErroDeUso('Não consegui abrir o arquivo. O limite é 150 MB; se ele for maior, exporte a venda já somada por setor.'); });
    return;
  }
  abrir(conteudo, false);
});
$('exemplo').addEventListener('click', () => abrir(csvDeExemplo(HOJE), true));
$('baixar').addEventListener('click', (evento) => {
  evento.currentTarget.href = URL.createObjectURL(new Blob(['\ufeff', csvDeExemplo(HOJE)], { type: 'text/csv' }));
});
$('data').addEventListener('change', () => tentar(planejar));
$('agenda').addEventListener('click', (evento) => {
  const chave = $('data').value.replace(' ', '-');
  evento.currentTarget.download = `${chave}.ics`;
  evento.currentTarget.href = URL.createObjectURL(new Blob([agenda(chave, $('titulo-plano').textContent, tarefas, HOJE)], { type: 'text/calendar' }));
});
$('usar').addEventListener('click', () => {
  const chave = $('data').value.replace(' ', '-');
  const outros = (ler('picos') ?? []).filter((p) => picoValido(p) && p.chave !== chave);
  const salvou = guardar('picos', [...outros, picoDoPlano(plano, chave, $('titulo-plano').textContent)]);
  $('usado').textContent = salvou
    ? `Pronto. De ${diaCompleto(plano.dias[0])} a ${diaCompleto(plano.dias[6])}, a lista de cada setor já sai com o movimento desta data.`
    : 'O navegador não deixou guardar o plano. Verifique se a navegação é anônima.';
  $('usado').hidden = false;
});
$('imprimir').addEventListener('click', () => print());
for (const [papel, select] of Object.entries(SELETORES)) {
  select.addEventListener('change', () => {
    cabecalho.colunas[papel] = Number(select.value);
    tentar(conferir);
  });
}
