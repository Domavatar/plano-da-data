// Só cuida dos avisos. A página não fica guardada aqui, para nunca abrir uma versão velha.
addEventListener('install', () => skipWaiting());
addEventListener('activate', (e) => e.waitUntil(clients.claim()));

// O planejador de datas divide o endereço com a loja, mas não mostra decisões.
const paginas = async () => (await clients.matchAll({ type: 'window', includeUncontrolled: true })).filter((p) => !new URL(p.url).pathname.endsWith('/datas.html'));

// Página aberta não basta: ela pode estar na simulação ou sem internet. Só conta se disser que está mostrando a loja.
function mostraALoja(pagina) {
  return new Promise((ok) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => ok(true);
    setTimeout(() => ok(false), 1000);
    pagina.postMessage('mostrando?', [port2]);
  });
}

addEventListener('push', (e) => e.waitUntil((async () => {
  const visiveis = (await paginas()).filter((p) => p.visibilityState === 'visible');
  const aVista = (await Promise.all(visiveis.map(mostraALoja))).includes(true);
  // O navegador pode cancelar a inscrição de quem recebe aviso e não mostra nada; com a loja à vista, ele sai mudo.
  await registration.showNotification('A loja precisa de você', {
    body: 'Um setor avisou o gerente. Toque para decidir.', tag: 'decisao', renotify: !aVista, silent: aVista, icon: 'icone.png', lang: 'pt-BR',
  });
})()));

addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const [pagina] = await paginas();
    if (!pagina) return clients.openWindow('./');
    pagina.postMessage('decisao');
    return pagina.focus();
  })());
});
