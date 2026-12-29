const PREFIXO = 'plano-da-data:';

export function ler(chave) {
  try {
    return JSON.parse(localStorage.getItem(PREFIXO + chave));
  } catch {
    return null;
  }
}
// O navegador pode bloquear ou lotar o armazenamento; quem chama avisa o usuário.
export function guardar(chave, valor) {
  try {
    localStorage.setItem(PREFIXO + chave, JSON.stringify(valor));
    return true;
  } catch (erro) {
    console.warn(erro);
    return false;
  }
}
export function apagar(chave) {
  try {
    localStorage.removeItem(PREFIXO + chave);
  } catch (erro) {
    console.warn(erro);
  }
}
