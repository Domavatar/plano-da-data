import { diaDaSemana } from './calculo.js';

// Horas são minutos desde a meia-noite. Quantidades seguem a unidade do produto.
const ATRASO_TOLERADO = 15;
const APRENDIZADO = 0.3; // um dia atípico não pode virar a previsão do avesso
const VENDA_MINIMA_PARA_RITMO = 0.05;
const DESCONTO_MAXIMO = 50;
const HORA_DE_BAIXAR_PRECO = 17 * 60;
const SOBREPOSICAO_MINIMA = 120;

// Movimento de cada hora do dia. É um palpite inicial, igual para todas as lojas.
const MOVIMENTO = { 7: 8, 8: 9, 9: 6, 10: 6, 11: 8, 12: 7, 13: 4, 14: 4, 15: 5, 16: 7, 17: 11, 18: 12, 19: 8, 20: 5 };

const limitar = (x, min, max) => Math.min(max, Math.max(min, x));
const somar = (v) => v.reduce((s, x) => s + x, 0);

export const relogio = (min) => `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`;
const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
export const quantidade = (qtd, produto) => `${numero.format(qtd)} ${produto.unidade}`;
export function emLotes(qtd, produto) {
  const n = Math.round(qtd / produto.tamanhoLote);
  return `${n} ${produto.lote}${n === 1 ? '' : 's'} (${quantidade(n * produto.tamanhoLote, produto)})`;
}

function movimento(de, ate) {
  let total = 0;
  for (let h = Math.floor(de / 60); h * 60 < ate; h++) {
    total += (MOVIMENTO[h] ?? 2) * Math.max(0, Math.min(ate, (h + 1) * 60) - Math.max(de, h * 60)) / 60;
  }
  return total;
}
const comecoDaVenda = (loja, produto) => Math.max(loja.abre, produto.horarios[0]);

// Parte da venda do dia que cai entre duas horas. Frango que só sai às 10h30 não vende às 8h.
export function fatia(loja, produto, de, ate) {
  const comeco = comecoDaVenda(loja, produto);
  const a = Math.max(de, comeco), b = Math.min(ate, loja.fecha);
  return b > a ? movimento(a, b) / movimento(comeco, loja.fecha) : 0;
}

const ajusteAtual = (produto, pico) =>
  (pico ? (produto.ajustePico?.chave === pico.chave ? produto.ajustePico.valor : 1) : produto.ajuste ?? 1);

function ondas(loja, produto, previsao) {
  const tarefas = [];
  let sobra = 0;
  produto.horarios.forEach((hora, i) => {
    const fim = produto.horarios[i + 1] ?? loja.fecha;
    const falta = previsao * fatia(loja, produto, i ? hora : 0, fim) - sobra;
    // A última leva arredonda para o mais perto: o que passar dela vira sobra no fechamento.
    const ultima = i === produto.horarios.length - 1;
    const lotes = Math.max(0, (ultima ? Math.round : Math.ceil)(falta / produto.tamanhoLote - 1e-9));
    sobra = lotes * produto.tamanhoLote - falta;
    if (lotes) tarefas.push({ id: `${produto.id}-${hora}`, tipo: 'producao', produto: produto.id, setor: produto.setor, hora, qtd: lotes * produto.tamanhoLote, feita: null });
  });
  return tarefas;
}

// pico: { chave, nome, fatores: { setor: razão sobre um dia comum } } ou null.
export function abrirDia(loja, data, pico = null) {
  const semana = diaDaSemana(data);
  const previsao = Object.fromEntries(loja.produtos.map((p) =>
    [p.id, p.vendaComum * loja.semana[semana] * (pico?.fatores[p.setor] ?? 1) * ajusteAtual(p, pico)]));
  const rotinas = loja.rotinas.map((r) => ({ id: `rotina-${r.id}`, tipo: 'rotina', titulo: r.titulo, setor: r.setor, hora: r.hora, podeEsperar: r.podeEsperar, feita: null }));
  const ajustes = Object.fromEntries(loja.produtos.map((p) => [p.id, ajusteAtual(p, pico)]));
  return {
    data, pico, previsao, ajustes,
    tarefas: [...loja.produtos.flatMap((p) => ondas(loja, p, previsao[p.id])), ...rotinas].sort((a, b) => a.hora - b.hora),
    avisos: [], alertas: [], registro: [], ausentes: [], trocas: [], fechamento: null,
  };
}

const acharProduto = (loja, id) => loja.produtos.find((p) => p.id === id);
const pendentes = (dia, produto) => dia.tarefas.filter((t) => t.produto === produto.id && t.feita === null && !t.cancelada);
export const entregue = (dia, produto, ate = Infinity) =>
  somar(dia.tarefas.filter((t) => t.produto === produto.id && t.feita !== null && t.feita <= ate).map((t) => t.qtd));
export const atrasada = (tarefa, hora) => tarefa.feita === null && !tarefa.cancelada && !tarefa.adiada && hora > tarefa.hora + ATRASO_TOLERADO;

// Intervalos em que a gôndola ficou vazia: do aviso até a próxima leva pronta. A ordem de registro
// desempata aviso e entrega no mesmo minuto; sem entrega depois, o intervalo continua aberto.
export function vazios(dia, produto, ate) {
  const lista = [];
  for (const aviso of dia.avisos.filter((a) => a.produto === produto.id && a.tipo === 'acabou' && a.hora <= ate)) {
    if (lista.length && (lista.at(-1).aberto || aviso.hora < lista.at(-1).ate)) continue;
    const entregas = dia.tarefas.filter((t) => t.produto === produto.id && t.feita !== null && t.ordem > aviso.ordem && t.feita <= ate).map((t) => t.feita);
    lista.push({ de: aviso.hora, ate: Math.min(ate, ...entregas), aberto: !entregas.length });
  }
  return lista;
}
export const semEstoque = (dia, produto, hora) => Boolean(vazios(dia, produto, hora).at(-1)?.aberto);

// Quanto a venda real corre em relação à prevista, sem contar o tempo de gôndola vazia.
export function ritmo(loja, dia, produto, hora) {
  const parado = somar(vazios(dia, produto, hora).map((v) => fatia(loja, produto, v.de, v.ate)));
  const disponivel = fatia(loja, produto, 0, hora) - parado;
  if (disponivel < VENDA_MINIMA_PARA_RITMO || !dia.previsao[produto.id]) return 1;
  return limitar(entregue(dia, produto, hora) / (dia.previsao[produto.id] * disponivel), 0.5, 2);
}

// Estimativa em reais, a preço de venda, do que faltou na gôndola.
export function naoVendido(loja, dia, produto, hora) {
  const r = Math.max(1, dia.ritmos?.[produto.id] ?? 1);
  const parte = somar(vazios(dia, produto, hora).map((v) => fatia(loja, produto, v.de, v.ate)));
  return dia.previsao[produto.id] * r * parte;
}

const anotar = (dia, hora, texto, setor) => dia.registro.push({ hora, texto, setor });

export function concluir(loja, dia, id, hora) {
  const t = dia.tarefas.find((x) => x.id === id);
  if (!t || t.feita !== null || t.cancelada) return;
  t.feita = hora;
  t.ordem = dia.registro.length;
  const produto = t.produto && acharProduto(loja, t.produto);
  anotar(dia, hora, produto ? `${produto.nome}: ${emLotes(t.qtd, produto)} na gôndola` : `${t.titulo}: feito`, t.setor);
}
export function desfazer(dia, id) {
  const t = dia.tarefas.find((x) => x.id === id);
  if (t) t.feita = null;
}

function responderFalta(loja, dia, produto, hora, acabou) {
  const pronto = hora + produto.preparo;
  const r = ritmo(loja, dia, produto, hora);
  (dia.ritmos ??= {})[produto.id] = r;
  const abertas = pendentes(dia, produto);
  const devida = abertas.find((t) => t.hora <= hora);
  const estado = acabou ? 'acabou' : 'está acabando';
  if (devida) {
    return {
      titulo: `${produto.nome} ${estado} e a leva das ${relogio(devida.hora)} não saiu`,
      texto: `Faça agora ${emLotes(devida.qtd, produto)}. Fica pronto às ${relogio(pronto)}.`,
      acao: { tipo: 'adiantar', tarefa: devida.id, hora: pronto, qtd: devida.qtd }, botao: 'Mandar fazer agora',
    };
  }
  const lotes = (de, ate) => Math.round((dia.previsao[produto.id] * r * fatia(loja, produto, de, ate)) / produto.tamanhoLote);
  const [proxima, ...depois] = abertas;
  const reforcos = [];
  const reforcar = (t, i, lista) => {
    const n = lotes(t.hora, lista[i + 1]?.hora ?? loja.fecha) * produto.tamanhoLote;
    if (n > t.qtd) reforcos.push({ tarefa: t.id, qtd: n });
  };
  const porque = r >= 1.1 ? `A venda está ${Math.round((r - 1) * 20) * 5}% mais rápida que o previsto. ` : '';
  if (proxima && proxima.hora <= pronto) {
    abertas.forEach(reforcar);
    const maior = reforcos.find((x) => x.tarefa === proxima.id);
    if (!reforcos.length) return { titulo: `${produto.nome} ${estado}`, texto: `A leva das ${relogio(proxima.hora)} já resolve. Uma extra não ficaria pronta antes dela.`, acao: null };
    if (!maior || pronto >= (depois[0]?.hora ?? loja.fecha)) {
      return { titulo: `${produto.nome} ${estado}`, texto: `${porque}A leva das ${relogio(proxima.hora)} chega primeiro. Aumente as que ainda não começaram.`, acao: { tipo: 'reforcar', reforcos: reforcos.filter((x) => x !== maior) }, botao: 'Aumentar' };
    }
    // Essa leva já está em preparo: o que falta nela sai numa extra, no tempo que o preparo permite.
    const falta = maior.qtd - proxima.qtd;
    return {
      titulo: `${produto.nome} ${estado}`,
      texto: `${porque}A leva das ${relogio(proxima.hora)} já deve estar em preparo, mas não vai bastar. Comece mais ${emLotes(falta, produto)} agora, pronto às ${relogio(pronto)}.`,
      acao: { tipo: 'produzir', produto: produto.id, hora: pronto, qtd: falta, reforcos: reforcos.filter((x) => x !== maior) }, botao: 'Mandar fazer',
    };
  }
  // Leva marcada para logo depois do preparo: vale mais adiantar do que fazer duas seguidas.
  if (proxima && proxima.hora <= pronto + 30) {
    const fim = depois[0]?.hora ?? loja.fecha;
    const qtd = Math.max(proxima.qtd, lotes(pronto, fim) * produto.tamanhoLote);
    depois.forEach(reforcar);
    return {
      titulo: `${produto.nome} ${estado}`,
      texto: `${porque}Adiante a leva das ${relogio(proxima.hora)}: ${emLotes(qtd, produto)}, pronto às ${relogio(pronto)}.`,
      acao: { tipo: 'adiantar', tarefa: proxima.id, hora: pronto, qtd, reforcos }, botao: 'Adiantar',
    };
  }
  const fim = proxima?.hora ?? loja.fecha;
  const extra = lotes(pronto, fim) * produto.tamanhoLote;
  abertas.forEach(reforcar);
  const aumento = reforcos.length ? ' As próximas levas também sobem.' : '';
  if (extra) {
    return {
      titulo: `${produto.nome} ${estado}`,
      texto: `${porque}Faça mais ${emLotes(extra, produto)}: fica pronto às ${relogio(pronto)} e cobre a venda até ${relogio(fim)}.${aumento}`,
      acao: { tipo: 'produzir', produto: produto.id, hora: pronto, qtd: extra, reforcos }, botao: 'Mandar fazer',
    };
  }
  if (reforcos.length) {
    return { titulo: `${produto.nome} ${estado}`, texto: `${porque}Outra leva agora não compensa, mas aumente a das ${relogio(proxima.hora)}.`, acao: { tipo: 'reforcar', reforcos }, botao: 'Aumentar' };
  }
  return { titulo: `${produto.nome} ${estado}`, texto: `Não compensa fazer mais: ficaria pronto às ${relogio(pronto)} e venderia menos de meia ${produto.lote} até ${relogio(fim)}.`, acao: null };
}

function responderParado(loja, dia, produto, hora) {
  const proxima = pendentes(dia, produto)[0];
  if (proxima) {
    const qtd = proxima.qtd - produto.tamanhoLote;
    return {
      titulo: `${produto.nome} está parado`,
      texto: qtd > 0 ? `Reduza a leva das ${relogio(proxima.hora)} para ${emLotes(qtd, produto)}.` : `Pule a leva das ${relogio(proxima.hora)}, de ${emLotes(proxima.qtd, produto)}.`,
      acao: { tipo: 'reduzir', tarefa: proxima.id, qtd }, botao: qtd > 0 ? 'Reduzir' : 'Pular a leva',
    };
  }
  const desconto = Math.floor(limitar((1 - produto.custo / produto.preco) * 100, 0, DESCONTO_MAXIMO) / 5) * 5;
  if (hora >= HORA_DE_BAIXAR_PRECO && desconto) {
    return {
      titulo: `${produto.nome} pode sobrar`,
      texto: `Não há mais leva hoje. Um desconto de até ${desconto}% ainda cobre o custo e evita jogar fora.`,
      acao: { tipo: 'desconto', produto: produto.id, setor: produto.setor, desconto, hora }, botao: 'Pedir para baixar o preço',
    };
  }
  return { titulo: `${produto.nome} está parado`, texto: 'Não há mais leva hoje. Deixe em ponto de destaque e avise de novo depois das 17h se continuar assim.', acao: null };
}

let contador = 0;
const abrirAlerta = (dia, alerta) => {
  const novo = { id: `alerta-${Date.now()}-${contador++}`, estado: alerta.acao ? 'aberto' : 'informado', ...alerta };
  dia.alertas.push(novo);
  return novo;
};

// tipo: acabou | acabando | parado
export function avisar(loja, dia, idProduto, tipo, hora) {
  const produto = acharProduto(loja, idProduto);
  if (tipo === 'acabou' && semEstoque(dia, produto, hora)) return null;
  dia.avisos.push({ produto: idProduto, tipo, hora, ordem: dia.registro.length });
  const resposta = tipo === 'parado' ? responderParado(loja, dia, produto, hora) : responderFalta(loja, dia, produto, hora, tipo === 'acabou');
  for (const antigo of dia.alertas) if (antigo.produto === idProduto && antigo.estado === 'aberto') antigo.estado = 'substituido';
  const rotulo = { acabou: 'acabou', acabando: 'está acabando', parado: 'está parado' }[tipo];
  anotar(dia, hora, `${produto.nome} ${rotulo}`, produto.setor);
  return abrirAlerta(dia, { produto: idProduto, setor: produto.setor, hora, ...resposta });
}

export function decidir(loja, dia, idAlerta, aceito, hora) {
  const alerta = dia.alertas.find((a) => a.id === idAlerta);
  if (!alerta || alerta.estado !== 'aberto') return;
  alerta.estado = aceito ? 'aceito' : 'ignorado';
  anotar(dia, hora, `Gerente ${aceito ? 'aprovou' : 'dispensou'}: ${alerta.titulo}`, alerta.setor);
  if (!aceito) return;
  const { acao } = alerta;
  const achar = (id) => dia.tarefas.find((t) => t.id === id);
  // Entre o aviso e a decisão o preparo ainda não começou.
  const pronto = acao.hora + Math.max(0, hora - alerta.hora);
  if (acao.tipo === 'produzir') {
    const p = acharProduto(loja, acao.produto);
    dia.tarefas.push({ id: `extra-${alerta.id}`, tipo: 'producao', produto: p.id, setor: p.setor, hora: pronto, qtd: acao.qtd, feita: null, extra: true });
  } else if (acao.tipo === 'adiantar') {
    const t = achar(acao.tarefa);
    Object.assign(t, { hora: t.hora > hora ? Math.min(pronto, t.hora) : pronto, qtd: acao.qtd, extra: true });
  } else if (acao.tipo === 'reduzir') {
    Object.assign(achar(acao.tarefa), acao.qtd > 0 ? { qtd: acao.qtd } : { cancelada: true });
  } else if (acao.tipo === 'desconto') {
    const p = acharProduto(loja, acao.produto);
    dia.tarefas.push({ id: `extra-${alerta.id}`, tipo: 'rotina', titulo: `Baixar o preço de ${p.nome} em até ${acao.desconto}%`, setor: acao.setor, hora, feita: null, extra: true });
  } else if (acao.tipo === 'troca') {
    dia.trocas.push({ pessoa: acao.pessoa, de: acao.de, para: alerta.setor, das: acao.das, ate: acao.ate, cobre: acao.cobre });
  }
  for (const r of acao.reforcos ?? []) achar(r.tarefa).qtd = r.qtd;
  for (const id of acao.adiar ?? []) achar(id).adiada = true;
  dia.tarefas.sort((a, b) => a.hora - b.hora);
}

const deFolga = (pessoa, dia) => pessoa.folgas.includes(diaDaSemana(dia.data));
export const disponivel = (pessoa, dia) => !deFolga(pessoa, dia) && !dia.ausentes.includes(pessoa.id);
export function equipeDoSetor(loja, dia, setor) {
  return loja.equipe.filter((p) => disponivel(p, dia)).flatMap((p) => {
    const troca = dia.trocas.find((t) => t.pessoa === p.id);
    if (troca?.para === setor) return [{ ...p, emprestada: true }];
    return p.setor === setor && !troca ? [p] : [];
  });
}

export function faltar(loja, dia, idPessoa, hora) {
  const pessoa = loja.equipe.find((p) => p.id === idPessoa);
  if (!disponivel(pessoa, dia)) return null;
  dia.ausentes.push(idPessoa);
  dia.trocas = dia.trocas.filter((t) => t.pessoa !== idPessoa);
  anotar(dia, hora, `${pessoa.nome} faltou`, pessoa.setor);

  const comum = (p) => Math.min(p.sai, pessoa.sai) - Math.max(p.entra, pessoa.entra, hora);
  const [substituto] = loja.equipe
    .filter((p) => disponivel(p, dia) && p.setor !== pessoa.setor && p.sabe.includes(pessoa.setor)
      && !dia.trocas.some((t) => t.pessoa === p.id) && comum(p) >= SOBREPOSICAO_MINIMA
      && equipeDoSetor(loja, dia, p.setor).some((c) => c.id !== p.id && Math.min(c.sai, p.sai) - Math.max(c.entra, p.entra) >= SOBREPOSICAO_MINIMA))
    .sort((a, b) => comum(b) - comum(a));
  const setores = [pessoa.setor, substituto?.setor];
  const adiar = dia.tarefas.filter((t) => t.podeEsperar && t.feita === null && setores.includes(t.setor));
  const deixar = adiar.length ? ` Deixe para amanhã: ${adiar.map((t) => t.titulo.toLowerCase()).join(', ')}.` : '';
  const titulo = `${pessoa.nome} faltou em ${pessoa.setor}`;
  const base = { setor: pessoa.setor, hora, pessoa: idPessoa, titulo };
  if (substituto) {
    const das = Math.max(substituto.entra, pessoa.entra, hora), ate = Math.min(substituto.sai, pessoa.sai);
    return abrirAlerta(dia, {
      ...base, texto: `${substituto.nome}, de ${substituto.setor}, sabe fazer e pode cobrir das ${relogio(das)} às ${relogio(ate)}, sem hora extra.${deixar}`,
      acao: { tipo: 'troca', pessoa: substituto.id, de: substituto.setor, das, ate, cobre: idPessoa, adiar: adiar.map((t) => t.id) }, botao: `Chamar ${substituto.nome}`,
    });
  }
  if (adiar.length) {
    return abrirAlerta(dia, { ...base, texto: `Ninguém disponível sabe este setor.${deixar}`, acao: { tipo: 'adiar', adiar: adiar.map((t) => t.id) }, botao: 'Adiar essas tarefas' });
  }
  return abrirAlerta(dia, { ...base, texto: 'Ninguém disponível sabe este setor, e não há tarefa que possa esperar. Concentre a equipe nas levas da lista.', acao: null });
}

export function voltar(dia, idPessoa) {
  dia.ausentes = dia.ausentes.filter((id) => id !== idPessoa);
  dia.trocas = dia.trocas.filter((t) => t.cobre !== idPessoa);
  for (const a of dia.alertas) if (a.pessoa === idPessoa && a.estado === 'aberto') a.estado = 'substituido';
}

// sobras: { produto: quantidade }; sem valor informado, o produto não ensina nada e não entra na conta.
export function fecharDia(loja, dia, sobras) {
  const porProduto = loja.produtos.filter((p) => dia.previsao[p.id] !== undefined).map((p) => {
    const feito = entregue(dia, p), sobra = sobras[p.id] ?? null;
    const faltou = naoVendido(loja, dia, p, loja.fecha);
    const acabouAs = dia.avisos.find((a) => a.produto === p.id && a.tipo === 'acabou')?.hora ?? null;
    const antes = ajusteAtual(p, dia.pico);
    let depois = antes;
    if (feito > 0 && (sobra !== null || acabouAs !== null) && dia.previsao[p.id] > 0) {
      // Produto que acabou nunca baixa a previsão: se a conta der menos, foi leva que ninguém marcou.
      const procura = Math.max(0, feito - (sobra ?? 0)) + faltou;
      depois = limitar(antes * (1 + APRENDIZADO * (limitar(procura / dia.previsao[p.id], acabouAs === null ? 0.5 : 1, 2) - 1)), 0.4, 2.5);
    }
    return { produto: p.id, feito, sobra, faltou, acabouAs, perda: Math.min(sobra ?? 0, feito) * p.custo, perdido: faltou * p.preco, mudanca: depois / antes - 1, depois };
  });
  for (const x of porProduto) {
    const p = acharProduto(loja, x.produto);
    if (dia.pico) p.ajustePico = { chave: dia.pico.chave, valor: x.depois };
    else p.ajuste = x.depois;
  }
  dia.fechamento = { porProduto, perda: somar(porProduto.map((x) => x.perda)), perdido: somar(porProduto.map((x) => x.perdido)) };
  loja.historico = [...loja.historico.filter((h) => h.data !== dia.data), {
    data: dia.data, perda: dia.fechamento.perda, perdido: dia.fechamento.perdido,
    acabou: porProduto.filter((x) => x.acabouAs !== null).map((x) => x.produto),
  }].sort((a, b) => a.data - b.data).slice(-60);
  return dia.fechamento;
}

export function diasSeguidosAcabando(loja, idProduto) {
  let n = 0;
  for (const h of loja.historico.toReversed()) {
    if (!h.acabou.includes(idProduto)) break;
    n++;
  }
  return n;
}
