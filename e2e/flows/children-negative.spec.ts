import { expect, test } from '@playwright/test';

import { ApiClient } from '../support/api';
import { removeChild, seedChild, type SeededChild } from '../support/children';
import { ADMIN_EMAIL, ADMIN_PASSWORD } from '../support/env';
import { expectTouchTarget } from '../support/responsive';
import { loginAs } from '../support/session';

/** Casos negativos e de acessibilidade da Área das crianças. */
const MISSING_CHILD_ID = '00000000-0000-4000-8000-000000000000';

test.describe('Área das crianças: negativos', () => {
  test('criança inexistente mostra o erro e não oferece lançar pagela', async ({ page }) => {
    await page.goto(`/area-das-criancas/${MISSING_CHILD_ID}`);
    await expect(page.getByTestId('child-pagelas-error')).toBeVisible();
    await expect(page.getByTestId('pagela-create-button')).toHaveCount(0);
  });

  test('id que não é UUID também cai no erro, sem quebrar a página', async ({ page }) => {
    await page.goto('/area-das-criancas/nao-e-um-id');
    await expect(page.getByTestId('child-pagelas-error')).toBeVisible();
    await expect(page.getByTestId('pagela-teacher-child-pagelas-page')).toBeVisible();
  });

  test('token de acesso vencido é renovado e a lista abre sem pedir login', async ({ browser }) => {
    // Login próprio: a API guarda um único refresh token por usuário (o último
    // login vence), e o do `storageState` já foi trocado pelos setups.
    const page = await loginAs(browser, ADMIN_EMAIL, ADMIN_PASSWORD);
    await page.goto('/area-das-criancas');
    await expect(page.getByTestId('pagela-teacher-child-card').first()).toBeVisible();
    // JWT de formato válido, expirado e com assinatura inválida: a API responde 401.
    await page.evaluate(() => {
      const [header, payload] = (localStorage.getItem('accessToken') ?? '')
        .replace(/"/g, '')
        .split('.');
      const claims = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as Record<
        string,
        unknown
      >;
      const expired = btoa(JSON.stringify({ ...claims, exp: 1 }))
        .replace(/=+$/, '')
        .replace(/\+/g, '-')
        .replace(/\//g, '_');
      localStorage.setItem('accessToken', `${header}.${expired}.assinatura-invalida`);
    });
    await page.reload();
    await expect(page).toHaveURL(/\/area-das-criancas$/);
    await expect(page.getByTestId('pagela-teacher-child-card').first()).toBeVisible();
    await page.context().close();
  });
});

test.describe('Área das crianças: toque e teclado no celular', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
  let api: ApiClient;
  let child: SeededChild | undefined;

  test.beforeAll(async () => {
    api = await ApiClient.login();
    child = await seedChild(api);
  });
  test.afterAll(async () => {
    await removeChild(api, child);
    await api.dispose();
  });

  test('controles do cartão têm 44×44 px e o cartão abre pelo teclado', async ({ page }) => {
    await page.goto('/area-das-criancas');
    await page
      .getByPlaceholder('Buscar por nome ou telefone do responsável…')
      .fill(child!.guardianPhone);
    const card = page.getByTestId('pagela-teacher-child-card');
    await expect(card).toHaveCount(1);

    await expectTouchTarget(page.getByTestId('children-browser-add-button'));
    await expectTouchTarget(card.getByTestId('child-card-details-button'));
    for (const label of ['Editar criança', 'Excluir criança']) {
      await expectTouchTarget(card.getByRole('button', { name: label }));
    }
    // O interruptor mede 48×28, mas a área de toque (::before) chega a 56×44:
    // pontos 7 px acima e abaixo dele ainda acertam o próprio interruptor.
    const toggle = card.getByRole('switch');
    const box = (await toggle.boundingBox())!;
    for (const y of [box.y - 7, box.y + box.height + 7]) {
      const hit = await page.evaluate(
        ([x, py]) => document.elementFromPoint(x, py)?.getAttribute('role'),
        [box.x + box.width / 2, y]
      );
      expect(hit).toBe('switch');
    }

    await card.getByRole('button').first().focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`/area-das-criancas/${child!.id}$`));
  });
});
