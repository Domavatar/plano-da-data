const APPLE = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const PRAZO_PARA_LIGAR = 30000;
const TEM_AVISO = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

// Por que este aparelho não pode receber avisos: instalar | sem-suporte | bloqueado; null quando pode.
export function impedimento() {
  if (!TEM_AVISO) return APPLE && isSecureContext && !navigator.standalone ? 'instalar' : 'sem-suporte';
  return Notification.permission === 'denied' ? 'bloqueado' : null;
}

const mesmaChave = (inscricao, chave) => {
  const bytes = new Uint8Array(inscricao.options.applicationServerKey ?? []);
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '') === chave;
};
async function inscricaoAtual() {
  if (!TEM_AVISO) return null;
  const registro = await navigator.serviceWorker.getRegistration();
  return (await registro?.pushManager.getSubscription()) ?? null;
}

// Endereço de entrega deste aparelho para a loja, ou null se os avisos estão desligados. Inscrição de outra loja,
// ou de quando o aparelho era do gerente, é cancelada: senão ele seguiria recebendo o que não é mais dele.
export async function enderecoDosAvisos(chave) {
  const atual = await inscricaoAtual();
  if (atual && Notification.permission === 'granted' && mesmaChave(atual, chave)) return atual.endpoint;
  await atual?.unsubscribe();
  return null;
}
export async function ligarAvisos(chave) {
  if (await Notification.requestPermission() !== 'granted') return null;
  // Em rede que barra o serviço de notificações, o navegador espera para sempre em vez de dar erro.
  let relogio;
  const prazo = new Promise((_, erro) => { relogio = setTimeout(() => erro(new Error('o serviço de avisos não respondeu')), PRAZO_PARA_LIGAR); });
  return Promise.race([inscrever(chave), prazo]).finally(() => clearTimeout(relogio));
}
async function inscrever(chave) {
  await navigator.serviceWorker.register('sw.js');
  const registro = await navigator.serviceWorker.ready;
  // O navegador guarda uma inscrição só; a de uma loja anterior precisa sair antes.
  await desligarAvisos();
  return (await registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave })).endpoint;
}
// Quem está com a página aberta já viu a decisão; o aviso não precisa continuar na lista do celular.
export async function limparAvisos() {
  if (!TEM_AVISO || document.visibilityState !== 'visible') return;
  const registro = await navigator.serviceWorker.getRegistration();
  for (const n of await registro?.getNotifications() ?? []) n.close();
}
export async function desligarAvisos() {
  const atual = await inscricaoAtual();
  await atual?.unsubscribe();
  return atual?.endpoint ?? null;
}
