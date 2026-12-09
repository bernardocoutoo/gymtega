// Só cuida das notificações; não guarda nada em cache, para o app não ficar desatualizado.
self.addEventListener('push', (event) => {
  const data = event.data?.json() ?? {};
  event.waitUntil(
    self.registration.showNotification(data.title ?? 'gymtega', {
      body: data.body,
      icon: 'icon-192.png',
      badge: 'badge.png',
      data: { checkinId: data.checkinId ?? null },
    }),
  );
});

// O toque abre o feed, rolando até o post avisado (avisos antigos, sem post, abrem só o feed).
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const checkinId = event.notification.data?.checkinId ?? null;
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (open) => {
      const app = open.find((c) => c.url.startsWith(self.registration.scope));
      if (app) {
        app.postMessage({ type: 'open-feed', checkinId });
        return app.focus();
      }
      const url = new URL(self.registration.scope);
      url.searchParams.set('abrir', 'feed');
      if (checkinId) url.searchParams.set('checkin', String(checkinId));
      return clients.openWindow(url.href);
    }),
  );
});
