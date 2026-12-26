import { registerPush, removePush } from '../api';
import { browserNotificationService } from './browserNotificationService';

const CACHE = 'clubinho-push-v1';
const PATH = '/push-association';
export const PUSH_CHANGE = 'clubinho-push-changed';
export type Installation = { owner: string; id: string; expires: number };
export function pushSupported() {
  return (
    browserNotificationService.isSupported() &&
    'PushManager' in window &&
    'caches' in window &&
    Boolean(navigator.locks)
  );
}
export async function association(): Promise<Installation | null> {
  const response = await (await caches.open(CACHE)).match(PATH);
  return response ? response.json() : null;
}
function broadcast() {
  try {
    localStorage.setItem(PUSH_CHANGE, crypto.randomUUID());
  } catch {
    /* Storage opcional. */
  }
}
export async function disconnectPush(binding: Installation, token?: string) {
  const cache = await caches.open(CACHE);
  if ((await association())?.id !== binding.id) return;
  await cache.delete(PATH);
  broadcast();
  const registration = await navigator.serviceWorker.getRegistration('/').catch(() => undefined);
  await Promise.allSettled([
    registration?.pushManager.getSubscription().then((sub) => sub?.unsubscribe()),
    removePush(binding.id, token),
    browserNotificationService.closeAll(),
  ]);
}
export async function connectPush(owner: string, key: string, renew: boolean) {
  const registration = await browserNotificationService.prepare();
  if (!registration?.active) throw new Error('Worker indisponível');
  const manager = registration.pushManager;
  const applicationServerKey = Uint8Array.from(
    atob(key.replace(/-/g, '+').replace(/_/g, '/')),
    (c) => c.charCodeAt(0)
  );
  let subscription = await manager.getSubscription();
  const previous = await association();
  if (renew && previous?.owner !== owner) return null;
  const oldKey = subscription?.options.applicationServerKey;
  if (
    subscription &&
    (!previous ||
      previous.owner !== owner ||
      !oldKey ||
      new Uint8Array(oldKey).join() !== applicationServerKey.join() ||
      (subscription.expirationTime && subscription.expirationTime <= Date.now()))
  ) {
    if (previous) await disconnectPush(previous);
    else await subscription.unsubscribe();
    subscription = null;
  }
  if (!subscription && renew) {
    if (previous) await disconnectPush(previous);
    return null;
  }
  subscription ??= await manager.subscribe({ userVisibleOnly: true, applicationServerKey });
  try {
    const next = await registerPush(owner, key, subscription);
    await (await caches.open(CACHE)).put(PATH, new Response(JSON.stringify(next)));
    if (next.id !== previous?.id) broadcast();
    return next;
  } catch (error) {
    if (!previous) await subscription.unsubscribe().catch(() => false);
    throw error;
  }
}

// O logout elimina os tokens do Redux imediatamente. O DELETE usa somente
// a credencial que já estava em memória, sem tentar renovar a sessão.
export async function revokePushOnSignOut(owner: string, token: string) {
  if (!pushSupported()) return;
  await navigator.locks.request(PUSH_CHANGE, async () => {
    const binding = await association();
    if (binding?.owner === owner) await disconnectPush(binding, token);
  });
}
