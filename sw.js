// Recebe o aviso com o site fechado e mostra a notificação. Não guarda nenhum arquivo do site.
self.addEventListener("install", () => self.skipWaiting());
// Uma notificação de cada tipo por sala. Chat e dados só tocam na primeira; as seguintes trocam o texto em silêncio até a pessoa ver.
self.addEventListener("push", ev => {
  const { sala, titulo, texto, tipo = "jogo" } = ev.data.json();
  ev.waitUntil(self.registration.showNotification(titulo, { body: texto, tag: `${sala} ${tipo}`, renotify: tipo === "jogo", icon: "visual/icone-192.png", badge: "visual/icone-aviso.png", data: sala }));
});
self.addEventListener("notificationclick", ev => {
  const sala = ev.notification.data;
  ev.notification.close();
  ev.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(janelas => {
    const aberta = janelas.find(j => j.url.endsWith("#sala=" + sala));
    return aberta ? aberta.focus() : self.clients.openWindow("./#sala=" + sala);
  }));
});
