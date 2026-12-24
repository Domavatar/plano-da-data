import { DATAS, DIAS_JANELA, diaDaSemana } from './calculo.js';

// Loja inventada. [venda num dia comum, quanto a semana da data cresce]
const CATEGORIAS = {
  Padaria: [420, { pascoa: 1.2, maes: 1.35, namorados: 1.1, natal: 1.5, blackfriday: 1.05 }],
  'Açougue': [180, { pascoa: 0.9, maes: 1.6, namorados: 1.2, natal: 1.9, pais: 1.7 }],
  Hortifruti: [310, { pascoa: 1.15, maes: 1.2, namorados: 1.05, natal: 1.4 }],
  Rotisseria: [90, { pascoa: 1.4, maes: 1.7, namorados: 1.3, natal: 2 }],
  Bebidas: [520, { pascoa: 1.3, maes: 1.4, namorados: 1.3, natal: 2.1, blackfriday: 1.8, pais: 1.4 }],
  Chocolates: [60, { pascoa: 5, maes: 1.8, namorados: 2.4, natal: 2.2, criancas: 1.9 }],
  'Laticínios': [240, { pascoa: 1.1, maes: 1.15, namorados: 1.05, natal: 1.3 }],
};
export const PRAZOS_DE_EXEMPLO = { Padaria: 2, 'Açougue': 4, Hortifruti: 1, Rotisseria: 3, Bebidas: 10, Chocolates: 45, 'Laticínios': 5 };
const SEMANA = [0.8, 0.8, 0.85, 0.9, 0.95, 1.25, 1.45];
const SUBIDA = [0.7, 0.75, 0.8, 0.9, 1.05, 1.3, 1.5];

export function csvDeExemplo(hoje) {
  let semente = 7;
  const acaso = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  const linhas = ['Data;Setor;Quantidade'];
  for (let dia = hoje - 800; dia < hoje; dia++) {
    const data = new Date(dia * 86400000);
    const ano = data.getUTCFullYear();
    if (data.getUTCMonth() === 11 && data.getUTCDate() === 25) continue;
    const dataBr = data.toISOString().slice(0, 10).split('-').reverse().join('/');
    for (const [nome, [comum, picos]] of Object.entries(CATEGORIAS)) {
      let qtd = comum * SEMANA[diaDaSemana(dia)] * (0.88 + 0.24 * acaso());
      for (const [festa, pico] of Object.entries(picos)) {
        const posicao = dia - DATAS[festa](ano) + DIAS_JANELA - 1;
        if (posicao >= 0 && posicao < DIAS_JANELA) qtd *= pico * SUBIDA[posicao];
      }
      linhas.push(`${dataBr};${nome};${qtd.toFixed(1).replace('.', ',')}`);
    }
  }
  return linhas.join('\r\n');
}
