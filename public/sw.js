// Só cuida das notificações; não guarda nada em cache, para o app não ficar desatualizado.
self.addEventListener('push', (event) => {
  const data = event.data?.json() ?? {};
  event.waitUntil(
    self.registration.showNotification(data.title ?? 'gymtega', { body: data.body, icon: 'icon-192.png', badge: 'badge.png' }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((open) => {
      const app = open.find((c) => c.url.startsWith(self.registration.scope));
      return app ? app.focus() : clients.openWindow(self.registration.scope);
    }),
  );
});
