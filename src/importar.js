import { paraDia, QTD_MAXIMA_DIA } from './calculo.js';
import { ErroDeUso } from './plano.js';

// Exportação de caixa no Brasil costuma sair em Windows-1252, que não é UTF-8 válido.
export function decodificar(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

export function* linhasDoCsv(texto, separador) {
  let campos = [], i = 0;
  while (i < texto.length) {
    let campo;
    if (texto[i] === '"') {
      let fim = i + 1;
      while ((fim = texto.indexOf('"', fim)) !== -1 && texto[fim + 1] === '"') fim += 2;
      if (fim === -1) throw new ErroDeUso('O arquivo tem aspas abertas que nunca fecham. Exporte a planilha de novo em CSV.');
      campo = texto.slice(i + 1, fim).replaceAll('""', '"');
      i = fim + 1;
    } else {
      const comeco = i;
      while (i < texto.length && texto[i] !== separador && texto[i] !== '\n' && texto[i] !== '\r') i++;
      campo = texto.slice(comeco, i);
    }
    campos.push(campo.trim());
    if (texto[i] === separador) {
      i++;
      if (i < texto.length) continue;
      campos.push('');
    }
    while (i < texto.length && texto[i] !== '\n' && texto[i] !== '\r') i++;
    if (texto[i] === '\r' && texto[i + 1] === '\n') i++;
    i++;
    yield campos;
    campos = [];
  }
}

const NOMES_DE_COLUNA = {
  data: ['data', 'dt', 'dia', 'emissao'],
  categoria: ['categoria', 'setor', 'secao', 'departamento', 'depto', 'grupo'],
  quantidade: ['quantidade', 'qtde', 'qtd', 'quant', 'qt'],
};
export const simplificar = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function acharColunas(campos) {
  const palavras = campos.map((campo) => simplificar(campo).split(/[^a-z]+/));
  return Object.fromEntries(Object.entries(NOMES_DE_COLUNA).map(([papel, nomes]) => {
    const nome = nomes.find((n) => palavras.some((p) => p.includes(n)));
    return [papel, nome ? palavras.findIndex((p) => p.includes(nome)) : -1];
  }));
}

// Relatório de caixa costuma trazer título e filial antes do cabeçalho.
export function lerCabecalho(texto) {
  if (texto.startsWith('PK') || texto.startsWith('\u00d0\u00cf')) {
    throw new ErroDeUso('Este arquivo é do Excel. Abra a planilha, use "Salvar como", escolha CSV e envie o arquivo novo.');
  }
  const comeco = texto.slice(0, 20000);
  let melhor = null;
  for (const separador of [';', '\t', ',']) {
    let linha = 0;
    for (const campos of linhasDoCsv(comeco.replaceAll('"', ''), separador)) {
      if (linha >= 20) break;
      const colunas = acharColunas(campos);
      const achadas = new Set(Object.values(colunas).filter((x) => x >= 0)).size;
      if (campos.length >= 3 && (!melhor || achadas > melhor.achadas)) melhor = { separador, linha, campos, colunas, achadas };
      linha++;
    }
  }
  if (!melhor) throw new ErroDeUso('Não encontrei colunas neste arquivo. Ele precisa ser um CSV com data, setor e quantidade.');
  return melhor;
}

export function lerData(texto) {
  const br = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)/.exec(texto);
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})(?!\d)/.exec(texto);
  if (!br && !iso) return null;
  let [ano, mes, dia] = (iso ? iso.slice(1) : [br[3], br[2], br[1]]).map(Number);
  if (ano < 100) ano += 2000;
  const d = paraDia(ano, mes, dia);
  const volta = new Date(d * 86400000);
  return ano >= 2000 && ano < 2100 && volta.getUTCMonth() === mes - 1 && volta.getUTCDate() === dia ? d : null;
}

// "1.234" é milhar numa planilha brasileira e 1,234 kg em outras; só a coluna inteira diz qual.
export function criarLeitorDeNumero(valores) {
  let virgula = false, pontoDecimal = false, semPonto = false, virgulaMilhar = false;
  for (const v of valores) {
    if (!v) continue;
    if (/,\d+\.\d+$/.test(v)) virgulaMilhar = true;
    else if (v.includes(',')) virgula = true;
    else if (!v.includes('.')) semPonto = true;
    else if (!/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(v)) pontoDecimal = true;
  }
  const decimalPonto = virgulaMilhar || (!virgula && (pontoDecimal || !semPonto));
  return (v) => {
    const limpo = decimalPonto ? v.replaceAll(',', '') : v.replaceAll('.', '').replace(',', '.');
    return /^-?\d+(\.\d+)?$/.test(limpo) ? Number(limpo) : NaN;
  };
}

const LACUNA = 7; // loja fechada por menos dias que isso vendeu zero; a partir daí falta informação

export function importar(texto, { separador, linha: linhaCabecalho, colunas }) {
  if (new Set(Object.values(colunas)).size < 3 || Object.values(colunas).some((x) => x < 0)) {
    throw new ErroDeUso('Escolha três colunas diferentes: data, setor e quantidade.');
  }
  const linhas = function* () {
    let n = 0;
    for (const campos of linhasDoCsv(texto, separador)) {
      n++;
      if (n > linhaCabecalho + 1 && campos.some(Boolean)) yield [n, campos];
    }
  };
  const quantidades = function* () {
    for (const [, campos] of linhas()) yield campos[colunas.quantidade];
  };
  const lerNumero = criarLeitorDeNumero(quantidades());

  const porCategoria = new Map(), diasComVenda = new Set(), datas = new Map();
  const ignoradas = { data: [], quantidade: [], impossivel: [] };
  let lidas = 0;
  for (const [n, campos] of linhas()) {
    const textoData = campos[colunas.data] ?? '';
    if (!datas.has(textoData)) datas.set(textoData, lerData(textoData));
    const dia = datas.get(textoData);
    const qtd = lerNumero(campos[colunas.quantidade] ?? '');
    if (dia === null) { ignoradas.data.push(n); continue; }
    if (Number.isNaN(qtd)) { ignoradas.quantidade.push(n); continue; }
    if (Math.abs(qtd) > QTD_MAXIMA_DIA) { ignoradas.impossivel.push(n); continue; }
    const nome = campos[colunas.categoria] || 'Sem setor';
    if (!porCategoria.has(nome)) porCategoria.set(nome, new Map());
    const dias = porCategoria.get(nome);
    dias.set(dia, (dias.get(dia) ?? 0) + qtd);
    diasComVenda.add(dia);
    lidas++;
  }
  if (!lidas) throw new ErroDeUso('Nenhuma linha pôde ser lida. Confira se as colunas de data e quantidade são as certas.');

  const ordenados = [...diasComVenda].sort((a, b) => a - b);
  const inicio = ordenados[0], fim = ordenados.at(-1);
  const modelo = Array(fim - inicio + 1).fill(0);
  const lacunas = [];
  ordenados.forEach((dia, i) => {
    const anterior = ordenados[i - 1];
    if (i && dia - anterior - 1 >= LACUNA) {
      modelo.fill(NaN, anterior + 1 - inicio, dia - inicio);
      lacunas.push([anterior + 1, dia - 1]);
    }
  });
  const categorias = new Map([...porCategoria].map(([nome, dias]) => {
    const qtd = modelo.slice();
    for (const [dia, q] of dias) qtd[dia - inicio] = Math.max(0, q);
    return [nome, qtd];
  }));
  return { inicio, fim, categorias, lidas, ignoradas, lacunas };
}
