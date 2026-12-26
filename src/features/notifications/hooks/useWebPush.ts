import { useCallback, useEffect, useRef, useState } from 'react';
import { getPushKey } from '../api';
import {
  association,
  connectPush,
  disconnectPush,
  pushSupported,
  PUSH_CHANGE,
  type Installation,
} from '../services/pushSubscription';

export function useWebPush(owner: string | null, ready: boolean, allowed: boolean) {
  const [key, setKey] = useState<string | null>(null);
  const [binding, setBinding] = useState<Installation | null>(null);
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  const current = useRef({ owner, allowed });
  current.current = { owner, allowed };
  useEffect(() => {
    if (!ready || !pushSupported()) return;
    const controller = new AbortController();
    const { signal } = controller;
    const sync = async () => {
      await navigator.locks.request(PUSH_CHANGE, async () => {
        if (signal.aborted) return;
        const previous = await association();
        if (previous && (!allowed || previous.owner !== owner || previous.expires <= Date.now()))
          await disconnectPush(previous);
        if (signal.aborted) return;
        setBinding(await association());
        if (!owner || !allowed) {
          setKey(null);
          return;
        }
        const publicKey = await getPushKey(signal);
        if (signal.aborted) return;
        setKey(publicKey);
        if (!previous || previous.owner !== owner) return;
        if (!publicKey) {
          await disconnectPush(previous);
          setBinding(null);
          return;
        }
        const renewed = await connectPush(owner, publicKey, true);
        if (!signal.aborted) setBinding(renewed);
      });
    };
    void sync().catch(() => {
      /* Sem rede: conserva a associação até expirar. */
    });
    const storage = (event: StorageEvent) => {
      if (event.key === PUSH_CHANGE) refresh();
    };
    window.addEventListener('storage', storage);
    window.addEventListener('online', refresh);
    const timer = window.setInterval(refresh, 12 * 60 * 60 * 1000);
    return () => {
      controller.abort();
      window.removeEventListener('storage', storage);
      window.removeEventListener('online', refresh);
      window.clearInterval(timer);
    };
  }, [owner, ready, allowed, revision, refresh]);
  const toggle = useCallback(async () => {
    if (!owner || !allowed) return;
    await navigator.locks.request(PUSH_CHANGE, async () => {
      if (current.current.owner !== owner || !current.current.allowed) return;
      if (binding && binding.owner === owner) {
        await disconnectPush(binding);
        setBinding(null);
        return;
      }
      if (!key) return;
      const next = await connectPush(owner, key, false);
      if (next && (current.current.owner !== owner || !current.current.allowed)) {
        await disconnectPush(next);
        return;
      }
      setBinding(next);
    });
  }, [key, owner, allowed, binding]);
  return {
    available: Boolean(allowed && (key || binding?.owner === owner)),
    active: Boolean(allowed && binding && binding.owner === owner && binding.expires > Date.now()),
    toggle,
  };
}
