import { expect, test, type Browser, type Page } from '@playwright/test';

import type { WeekMaterialResponse } from '@/features/week-materials/types';
import { ApiClient, uniqueSuffix } from '../support/api';
import { assertLocalApi } from '../support/emailFlags';
import {
  COORDINATOR_EMAIL,
  COORDINATOR_PASSWORD,
  TEACHER_EMAIL,
  TEACHER_PASSWORD,
} from '../support/env';
import { loginAs } from '../support/session';
import { createStudioFixture, removeStudioLesson } from '../support/studio';
import type { Lesson } from '@/features/ai-lessons/types';

/**
 * Papéis no Estúdio e nos materiais semanais, pela tela.
 *
 * O Estúdio e a gestão das páginas semanais são do administrador: a API recusa
 * as mutações a qualquer outro perfil (`permissions.spec`). Aqui se prova o
 * outro lado — professor e coordenador não chegam a essas telas nem pela URL —
 * e que a galeria `/lista-materias-semanais`, que é de todos, mostra a página
 * criada pelo administrador para os três papéis, inclusive depois de recarregar.
 */

type Role = 'professor' | 'coordenador';
const CREDENTIALS: Record<Role, [string, string]> = {
  professor: [TEACHER_EMAIL, TEACHER_PASSWORD],
  coordenador: [COORDINATOR_EMAIL, COORDINATOR_PASSWORD],
};

const GALLERY_URL = '/lista-materias-semanais';

async function openAs(browser: Browser, role: Role): Promise<Page> {
  const [email, password] = CREDENTIALS[role];
  return loginAs(browser, email, password);
}

test.describe('Estúdio e materiais semanais: papéis', () => {
  let api: ApiClient;
  let material: WeekMaterialResponse;
  let lesson: Lesson;
  const suffix = uniqueSuffix();

  test.beforeAll(async () => {
    assertLocalApi();
    api = await ApiClient.login();
    material = await api.postMultipart<WeekMaterialResponse>('/week-material-pages', {
      weekMaterialsPageData: JSON.stringify({
        pageTitle: `E2E Papéis ${suffix}`,
        pageSubtitle: 'Tema dos papéis',
        pageDescription: 'Página criada pelo Playwright para o teste de papéis',
        videos: [],
        documents: [],
        images: [],
        audios: [],
      }),
    });
    lesson = await createStudioFixture(api, `roles-${suffix}`);
  });

  test.afterAll(async () => {
    if (lesson) await removeStudioLesson(api, lesson).catch(() => undefined);
    if (material) await api.delete(`/week-material-pages/${material.id}`).catch(() => undefined);
    await api?.dispose();
  });

  for (const role of ['professor', 'coordenador'] as const) {
    test(`${role} não entra em nenhuma tela do Estúdio nem na gestão de materiais, nem pela URL`, async ({
      browser,
    }) => {
      const page = await openAs(browser, role);
      // Nenhuma leitura administrativa pode sair dessas telas para esse papel.
      const adminCalls: string[] = [];
      page.on('request', (request) => {
        const url = new URL(request.url());
        if (url.pathname.startsWith('/api/v1/lessons'))
          adminCalls.push(`${request.method()} ${url.pathname}`);
      });

      const routes = [
        '/adm/estudio',
        '/adm/estudio/licoes',
        `/adm/estudio/licoes/${lesson.id}`,
        '/adm/estudio/revisao',
        `/adm/estudio/revisao/${lesson.id}`,
        '/adm/estudio/orientacoes',
        '/adm/paginas-materiais-semanais',
        `/adm/editar-pagina-semana/${material.id}`,
      ];
      for (const route of routes) {
        await page.goto(route);
        await expect(page, `${role} em ${route}`).toHaveURL(/\/acesso-negado$/);
        await expect(page.getByTestId('error-access-denied-page')).toBeVisible();
        await expect(page.getByTestId('week-materials-week-materials-manager')).toHaveCount(0);
      }
      expect(adminCalls, `${role} disparou chamadas do Estúdio`).toEqual([]);
      await page.context().close();
    });
  }

  for (const role of ['administrador', 'professor', 'coordenador'] as const) {
    test(`${role} vê na galeria o material criado pelo administrador, também depois de recarregar`, async ({
      page: adminPage,
      browser,
    }) => {
      const page = role === 'administrador' ? adminPage : await openAs(browser, role);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(GALLERY_URL);
      await expect(page.getByTestId('week-materials-gallery')).toBeVisible();
      const search = page.getByTestId('week-material-gallery-search').locator('input');
      await search.fill(suffix);
      const card = page.getByTestId(`week-material-gallery-card-${material.route.id}`);
      await expect(card).toBeVisible();
      await expect(card).toContainText(`E2E Papéis ${suffix}`);

      await page.reload();
      await page.getByTestId('week-material-gallery-search').locator('input').fill(suffix);
      await expect(
        page.getByTestId(`week-material-gallery-card-${material.route.id}`)
      ).toBeVisible();
      await page.setViewportSize({ width: 1440, height: 1000 });
      await expect(card).toBeVisible();
      if (role !== 'administrador') await page.context().close();
    });
  }
});
