import { backend } from './backend/index.ts';
import { VAPID_PUBLIC_KEY } from './vapid.ts';

export const pushSupported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const worker = () => navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready);

async function current() {
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

const decode = (key: string) =>
  Uint8Array.from(atob(key.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));

async function subscribe() {
  const { pushManager } = await worker();
  const subscription =
    (await pushManager.getSubscription()) ??
    (await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decode(VAPID_PUBLIC_KEY) }));
  await backend.savePush(subscription.toJSON());
}

/** Precisa ser chamada direto de um toque, senão o iPhone ignora o pedido. */
export async function enablePush() {
  if ((await Notification.requestPermission()) !== 'granted') {
    throw new Error('As notificações estão bloqueadas. Libere nos ajustes do celular.');
  }
  await subscribe();
}

/** Ao abrir o app, reenvia a inscrição de quem já tinha ativado. */
export async function refreshPush() {
  if (pushSupported && Notification.permission === 'granted' && (await current())) await subscribe();
}

/** Ainda não respondeu ao pedido do navegador (nem permitiu, nem bloqueou). */
export const pushUndecided = () => pushSupported && Notification.permission === 'default';

export async function isPushOn() {
  return pushSupported && Notification.permission === 'granted' && (await current()) !== null;
}

export async function disablePush() {
  if (!pushSupported) return;
  const subscription = await current();
  if (!subscription) return;
  await backend.removePush(subscription.endpoint);
  await subscription.unsubscribe();
}
