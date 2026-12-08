import { expect, test } from '@playwright/test';

import {
  disableEmailFlags,
  EMAIL_FLAG_PREFIX,
  selectEmailFlagsToDisable,
  shouldRestoreEmailFlags,
  type FeatureFlag,
} from '../support/emailFlags';
import type { ApiClient } from '../support/api';

const flag = (key: string, enabled: boolean): FeatureFlag => ({
  key,
  name: key,
  enabled,
});

test.describe('selectEmailFlagsToDisable', () => {
  test('pega só as flags de envio que estão ligadas', () => {
    const chaves = selectEmailFlagsToDisable([
      flag('email_week_material_announcement', true),
      flag('email_event_created', true),
      flag('club_control', true),
      flag('statistics', true),
    ]);

    expect(chaves).toEqual([
      'email_week_material_announcement',
      'email_event_created',
    ]);
  });

  test('não toca no que já estava desligado', () => {
    // Religar no fim da rodada o que alguém desligou de propósito seria pior
    // que não restaurar nada.
    expect(
      selectEmailFlagsToDisable([flag('email_password_recovery', false)]),
    ).toEqual([]);
  });

  test('não confunde uma flag de recurso com uma de envio', () => {
    // `club_weekly_summary` é a tela; `email_weekly_club_summary` é o envio.
    const chaves = selectEmailFlagsToDisable([
      flag('club_weekly_summary', true),
      flag('email_weekly_club_summary', true),
    ]);

    expect(chaves).toEqual(['email_weekly_club_summary']);
  });

  test('o prefixo é o mesmo que a API usa nas chaves de envio', () => {
    expect(EMAIL_FLAG_PREFIX).toBe('email_');
  });
});

test('o setup reprova se a flag da última página continuar ligada após o PATCH', async () => {
  const requestedPages: number[] = [];
  const patched: string[] = [];
  const api: Pick<ApiClient, 'get' | 'patch'> = {
    async get<T>(_path: string, params?: Record<string, string | number | boolean>): Promise<T> {
      const page = Number(params?.page);
      requestedPages.push(page);
      const data = page === 1 ? [flag('statistics', true)] : [flag('email_last_page', true)];
      return { data, total: 2, pageCount: 2 } as T;
    },
    async patch<T>(path: string, body: unknown): Promise<T> {
      patched.push(path);
      expect(body).toEqual({ enabled: false });
      return { enabled: false } as T;
    },
  };

  await expect(disableEmailFlags(api)).rejects.toThrow('Ainda há flags de e-mail ligadas: email_last_page');
  expect(requestedPages).toEqual([1, 2, 1, 2]);
  expect(patched).toEqual(['/feature-flags/email_last_page']);
});

test.describe('shouldRestoreEmailFlags', () => {
  const original = process.env.E2E_RESTORE_EMAIL_FLAGS;

  test.afterEach(() => {
    if (original === undefined) delete process.env.E2E_RESTORE_EMAIL_FLAGS;
    else process.env.E2E_RESTORE_EMAIL_FLAGS = original;
  });

  test('por padrão as flags ficam desligadas depois da rodada', () => {
    // É o lado seguro: um `Ctrl+C` no meio pula o teardown, e a cota fica
    // protegida em vez de exposta.
    delete process.env.E2E_RESTORE_EMAIL_FLAGS;
    expect(shouldRestoreEmailFlags()).toBe(false);
  });

  test('religa apenas quando pedido explicitamente', () => {
    process.env.E2E_RESTORE_EMAIL_FLAGS = '1';
    expect(shouldRestoreEmailFlags()).toBe(true);

    process.env.E2E_RESTORE_EMAIL_FLAGS = 'true';
    expect(shouldRestoreEmailFlags()).toBe(false);
  });
});
