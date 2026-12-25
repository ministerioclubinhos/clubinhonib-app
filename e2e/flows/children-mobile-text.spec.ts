import { expect, test } from '@playwright/test';

import { ApiClient } from '../support/api';
import { removeChild, seedChild, type SeededChild } from '../support/children';
import { expectNoHorizontalOverflow } from '../support/responsive';

/**
 * Regressão: no celular o título "Área das crianças" e o nome da criança eram
 * cortados com reticências ("Área das cria…", "E2E Criança mx…").
 */
const VIEWPORTS = [
  { width: 320, height: 740 },
  { width: 360, height: 780 },
];

for (const viewport of VIEWPORTS) {
  test.describe(`Área das crianças: textos inteiros em ${viewport.width}px`, () => {
    test.use({ viewport });
    let api: ApiClient;
    let child: SeededChild | undefined;

    test.beforeAll(async () => {
      api = await ApiClient.login();
      child = await seedChild(api, { name: 'Maria Eduarda Albuquerque dos Santos' });
    });
    test.afterAll(async () => {
      await removeChild(api, child);
      await api.dispose();
    });

    test('o título da lista não é cortado', async ({ page }) => {
      await page.goto('/area-das-criancas');
      const title = page.getByTestId('children-browser-title');
      await expect(title).toBeVisible();
      await expect(title).toHaveText('Área das crianças');
      expect(await title.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      await expectNoHorizontalOverflow(
        page,
        page.getByTestId('pagela-teacher-children-browser-page')
      );
    });

    test('o nome da criança aparece inteiro e a página não rola para o lado', async ({ page }) => {
      await page.goto(`/area-das-criancas/${child!.id}`);
      const name = page.getByTestId('child-pagelas-child-name');
      await expect(name).toHaveText('Maria Eduarda Albuquerque dos Santos');
      expect(await name.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
      expect(await name.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        .toBe(true);
    });
  });
}
