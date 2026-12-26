import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const script = readFileSync('public/notifications-sw.js', 'utf8');
const id = 'fab263aa-e91d-479f-aa65-885cac31fef1';
const installation = 'c761d8bf-4421-4183-99f5-81c83dd97474';

async function dispatch(payload: unknown, binding: unknown) {
  const shown: unknown[] = [];
  const listeners: Record<string, (event: unknown) => void> = {};
  const self = {
    addEventListener: (name: string, listener: (event: unknown) => void) => {
      listeners[name] = listener;
    },
    registration: {
      showNotification: (title: string, options: unknown) => shown.push({ title, options }),
    },
  };
  const caches = {
    open: async () => ({
      match: async () => (binding ? { json: async () => binding } : undefined),
    }),
  };
  runInNewContext(script, { self, caches });
  let work: Promise<void> | undefined;
  listeners.push({
    data: { json: () => payload },
    waitUntil: (promise: Promise<void>) => {
      work = promise;
    },
  });
  expect(work).toBeDefined();
  await work;
  return shown;
}

test('push usa apenas o identificador validado e texto genérico', async () => {
  const shown = await dispatch(
    { id, installation, reason: 'privado', path: 'https://evil.example' },
    { id: installation, expires: Date.now() + 60000 }
  );
  expect(shown).toEqual([
    {
      title: 'Clubinhos NIB',
      options: {
        body: 'Você tem um novo aviso. Abra para consultar.',
        tag: id,
        renotify: false,
        icon: '/logo192.png',
        data: { path: '/notificacoes?notification=' + id },
      },
    },
  ]);
});
test('worker descarta mensagem expirada, de outra instalação, inválida ou após logout offline', async () => {
  for (const binding of [
    null,
    { id: installation, expires: 1 },
    { id, expires: Date.now() + 60000 },
  ]) {
    expect(await dispatch({ id, installation }, binding)).toEqual([]);
  }
  expect(
    await dispatch({ id: '../', installation }, { id: installation, expires: Date.now() + 60000 })
  ).toEqual([]);
});
