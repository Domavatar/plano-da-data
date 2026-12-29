// QR code de tamanho único: versão 6, correção L, máscara 0. Cabem 134 bytes, e o convite usa cerca de 110.
const LADO = 41;
const BLOCOS = 2, DADOS = 68, CORRECAO = 18;
const FORMATO = 0b111011111000100; // correção L com máscara 0, já codificado como a norma pede

const EXP = [], LOG = [];
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = x;
  LOG[x] = i;
  x = (x << 1) ^ (x & 128 ? 0x11d : 0);
}
const vezes = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);

function correcao(dados) {
  let gerador = [1];
  for (let i = 0; i < CORRECAO; i++) {
    gerador = [...gerador, 0].map((g, j) => g ^ vezes(gerador[j - 1] ?? 0, EXP[i]));
  }
  const resto = [...dados, ...Array(CORRECAO).fill(0)];
  for (let i = 0; i < dados.length; i++) {
    const f = resto[i];
    gerador.forEach((g, j) => (resto[i + j] ^= vezes(g, f)));
  }
  return resto.slice(dados.length);
}

function palavras(texto) {
  const bytes = [...new TextEncoder().encode(texto)];
  if (bytes.length > BLOCOS * DADOS - 2) throw new RangeError('Endereço longo demais para o QR code');
  const bits = `0100${bytes.length.toString(2).padStart(8, '0')}${bytes.map((b) => b.toString(2).padStart(8, '0')).join('')}0000`;
  const dados = bits.match(/.{8}/g).map((b) => parseInt(b, 2));
  for (let i = 0; dados.length < BLOCOS * DADOS; i++) dados.push(i % 2 ? 0x11 : 0xec);
  const blocos = [dados.slice(0, DADOS), dados.slice(DADOS)];
  const extras = blocos.map(correcao);
  return [blocos, extras].flatMap((b) => b[0].flatMap((x, i) => [x, b[1][i]]));
}

export function qr(texto) {
  const m = Array.from({ length: LADO }, () => Array(LADO).fill(null));
  const por = (l, c, v) => { if (l >= 0 && c >= 0 && l < LADO && c < LADO) m[l][c] = Boolean(v); };
  for (const [l0, c0] of [[0, 0], [0, LADO - 7], [LADO - 7, 0]]) {
    for (let l = -1; l < 8; l++) for (let c = -1; c < 8; c++) {
      const anel = Math.max(Math.abs(l - 3), Math.abs(c - 3));
      por(l0 + l, c0 + c, anel !== 2 && anel !== 4);
    }
  }
  for (let l = -2; l < 3; l++) for (let c = -2; c < 3; c++) por(34 + l, 34 + c, Math.max(Math.abs(l), Math.abs(c)) !== 1);
  for (let i = 8; i < LADO - 8; i++) { por(6, i, i % 2 === 0); por(i, 6, i % 2 === 0); }
  for (let i = 0; i < 15; i++) {
    const v = (FORMATO >> i) & 1;
    por(i < 6 ? i : i < 8 ? i + 1 : LADO - 15 + i, 8, v);
    por(8, i < 8 ? LADO - 1 - i : i === 8 ? 7 : 14 - i, v);
  }
  por(LADO - 8, 8, 1);

  const bits = palavras(texto).flatMap((p) => [7, 6, 5, 4, 3, 2, 1, 0].map((i) => (p >> i) & 1));
  let n = 0;
  for (let c = LADO - 1, sobe = true; c > 0; c -= 2, sobe = !sobe) {
    if (c === 6) c--;
    for (let i = 0; i < LADO; i++) {
      const l = sobe ? LADO - 1 - i : i;
      for (const col of [c, c - 1]) if (m[l][col] === null) m[l][col] = Boolean((bits[n++] ?? 0) ^ ((l + col) % 2 === 0));
    }
  }
  return m;
}
