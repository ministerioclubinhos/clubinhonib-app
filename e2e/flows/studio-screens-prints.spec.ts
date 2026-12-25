import fs from 'node:fs';
import path from 'node:path';

import { expect, test, type Browser, type Page } from '@playwright/test';

import { LessonStageType, LessonStatus, type Lesson } from '@/features/ai-lessons/types';
import { PageTemplateId } from '@/components/Adm/PageCreator/SelectPageTemplate/types';
import type { WeekMaterialResponse } from '@/features/week-materials/types';
import { ApiClient } from '../support/api';
import { assertLocalApi } from '../support/emailFlags';
import { TEACHER_EMAIL, TEACHER_PASSWORD } from '../support/env';
import { loginAs } from '../support/session';
import { expectNoHorizontalOverflow, expectTouchTarget } from '../support/responsive';
import { STUDIO_STAGE_ORDER } from '@/features/ai-lessons/constants';
import { createStudioReviewPackage, removeStudioLesson } from '../support/studio';
import { cardOf, searchListing } from '../support/ui';

/**
 * Prints de todas as telas, subpáginas, modais e estados do Estúdio e dos
 * Materiais Semanais, em dois desktops e dois celulares, página inteira.
 *
 * Além da imagem, cada captura mede o que dá para medir sem olho humano:
 * rolagem horizontal da página (falha), modal que passa da largura da tela
 * (falha) e alvos de toque menores que 44 px no celular (registrados no
 * relatório `layout-report.json` da rodada, para avaliação junto das imagens).
 *
 * Saída: `doc/e2e/estudio-materiais-semanais/prints/<PRINTS_ROUND>/`.
 */

const ROUND = process.env.PRINTS_ROUND ?? 'atual';
const OUT = path.resolve(process.cwd(), '../doc/e2e/estudio-materiais-semanais/prints', ROUND);
const VIEWPORTS = [
  { name: 'desktop-1440', width: 1440, height: 1000, mobile: false },
  { name: 'desktop-1280', width: 1280, height: 800, mobile: false },
  { name: 'mobile-390', width: 390, height: 844, mobile: true },
  { name: 'mobile-320', width: 320, height: 740, mobile: true },
] as const;
type Viewport = (typeof VIEWPORTS)[number];

interface LayoutFinding {
  screen: string;
  viewport: string;
  horizontalOverflow: number;
  dialogOverflow: boolean;
  smallTargets: string[];
}
const findings: LayoutFinding[] = [];

async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle', { timeout: 3_000 }).catch(() => undefined);
  await page.evaluate(() => document.fonts.ready);
  // A captura de página inteira não rola: elementos fixos (barra do app)
  // seriam pintados onde a página parou. Topo, sempre.
  await page.evaluate(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
  // Entradas escalonadas (até ~1,2 s nos documentos) e abertura de modais.
  await page.waitForTimeout(1300);
}

async function capture(page: Page, viewport: Viewport, screen: string): Promise<void> {
  await settle(page);
  const measured = await page.evaluate((mobile) => {
    const width = window.innerWidth;
    const horizontalOverflow = Math.max(0, document.documentElement.scrollWidth - width);
    const dialogs = Array.from(
      document.querySelectorAll<HTMLElement>('[role="dialog"], [role="menu"]')
    );
    const dialogOverflow = dialogs.some((dialog) => {
      const rect = dialog.getBoundingClientRect();
      return rect.width > 0 && (rect.left < -1 || rect.right > width + 1);
    });
    const smallTargets: string[] = [];
    if (mobile) {
      const targets = document.querySelectorAll<HTMLElement>(
        'button, a[href], [role="button"], [role="tab"], input[type="checkbox"], input[type="radio"]'
      );
      targets.forEach((target) => {
        const rect = target.getBoundingClientRect();
        const style = window.getComputedStyle(target);
        if (rect.width === 0 || rect.height === 0 || style.visibility === 'hidden') return;
        // Inputs nativos de checkbox/radio ficam invisíveis dentro do alvo do MUI.
        if (target instanceof HTMLInputElement && style.opacity === '0') return;
        if (rect.height < 44 || rect.width < 44) {
          const id =
            target.getAttribute('data-testid') ??
            target.closest('[data-testid]')?.getAttribute('data-testid');
          smallTargets.push(
            `${id ?? target.tagName.toLowerCase()} (${Math.round(rect.width)}×${Math.round(rect.height)}) "${(target.innerText || target.getAttribute('aria-label') || '').trim().slice(0, 40)}"`
          );
        }
      });
    }
    return { horizontalOverflow, dialogOverflow, smallTargets };
  }, viewport.mobile);
  findings.push({ screen, viewport: viewport.name, ...measured });
  const dir = path.join(OUT, viewport.name);
  fs.mkdirSync(dir, { recursive: true });
  await page.screenshot({
    path: path.join(dir, `${screen}.png`),
    fullPage: true,
    animations: 'disabled',
  });
  await expectNoHorizontalOverflow(page, page.locator('body'));
  expect
    .soft(measured.horizontalOverflow, `${screen} @ ${viewport.name}: rolagem horizontal`)
    .toBe(0);
  expect
    .soft(measured.dialogOverflow, `${screen} @ ${viewport.name}: modal fora da tela`)
    .toBe(false);
}

async function approveAll(api: ApiClient, lessonId: string): Promise<Lesson> {
  let lesson = await api.get<Lesson>(`/api/v1/lessons/${lessonId}`);
  for (const type of STUDIO_STAGE_ORDER) {
    const stage = lesson.stages.find((item) => item.type === type)!;
    lesson = await api.post<Lesson>(`/api/v1/lessons/${lessonId}/stages/approve`, {
      stage: type,
      lockVersion: stage.lockVersion,
    });
  }
  return lesson;
}

async function teacherPage(browser: Browser, viewport: Viewport): Promise<Page> {
  const page = await loginAs(browser, TEACHER_EMAIL, TEACHER_PASSWORD);
  await page.setViewportSize({ width: viewport.width, height: viewport.height });
  return page;
}

test.describe('Prints do Estúdio e dos Materiais Semanais', () => {
  test.use({ actionTimeout: 15_000 });

  let api: ApiClient;
  let inReview: Lesson;
  let ready: Lesson;
  let published: Lesson;
  let material: WeekMaterialResponse;

  test.beforeAll(async () => {
    test.setTimeout(900_000);
    assertLocalApi();
    api = await ApiClient.login();
    // Em revisão, com uma rodada de devolução no histórico.
    inReview = await createStudioReviewPackage(api);
    const lessonStage = inReview.stages.find((item) => item.type === LessonStageType.LESSON)!;
    inReview = await api.post<Lesson>(`/api/v1/lessons/${inReview.id}/stages/request-changes`, {
      stage: LessonStageType.LESSON,
      lockVersion: lessonStage.lockVersion,
      note: 'Rodada de revisão para os prints: citar o versículo na conclusão da história e revisar a pergunta 3, que repete a pergunta 2 quase palavra por palavra.',
    });
    // Aprovada, pronta para publicar: o modal de publicação.
    ready = await approveAll(api, (await createStudioReviewPackage(api)).id);
    expect(ready.status).toBe(LessonStatus.READY_FOR_PUBLICATION);
    // Aprovada e publicada: estados de publicação e telas de Materiais Semanais.
    published = await createStudioReviewPackage(api);
    published = await approveAll(api, published.id);
    expect(published.status).toBe(LessonStatus.READY_FOR_PUBLICATION);
    const result = await api.post<{ weekMaterialId: string }>(
      `/api/v1/lessons/${published.id}/publish-week-material`
    );
    published = await api.get<Lesson>(`/api/v1/lessons/${published.id}`);
    material = await api.get<WeekMaterialResponse>(`/week-material-pages/${result.weekMaterialId}`);
    fs.mkdirSync(OUT, { recursive: true });
  });

  test.afterAll(async () => {
    test.setTimeout(240_000);
    if (findings.length) {
      const reportPath = path.join(OUT, 'layout-report.json');
      const previous = fs.existsSync(reportPath)
        ? (JSON.parse(fs.readFileSync(reportPath, 'utf8')) as LayoutFinding[])
        : [];
      const byScreen = new Map(
        [...previous, ...findings].map((finding) => [
          `${finding.viewport}/${finding.screen}`,
          finding,
        ])
      );
      fs.writeFileSync(reportPath, JSON.stringify([...byScreen.values()], null, 2));
    }
    if (material) await api.delete(`/week-material-pages/${material.id}`).catch(() => undefined);
    for (const lesson of [inReview, ready, published])
      if (lesson) await removeStudioLesson(api, lesson).catch(() => undefined);
    await api?.dispose();
  });

  for (const viewport of VIEWPORTS) {
    test(`telas do administrador em ${viewport.name}`, async ({ page }) => {
      test.setTimeout(600_000);
      await page.setViewportSize({ width: viewport.width, height: viewport.height });

      // Hub
      await page.goto('/adm/estudio');
      await expect(page.getByTestId('ai-lessons-hub-page')).toBeVisible();
      await expect(page.getByTestId('navbar-home-link')).toHaveCSS('color', 'rgb(255, 255, 255)');
      await expect(page.getByTestId('footer')).toHaveCSS('color', 'rgb(255, 255, 255)');
      await capture(page, viewport, '01-hub');
      if (viewport.mobile) {
        const toggle = page.getByTestId('adm-admin-sidebar-toggle');
        await expectTouchTarget(toggle);
        await toggle.click();
      }
      await expect(page.getByTestId('adm-admin-sidebar')).toBeVisible();
      await capture(page, viewport, '00-menu-administrativo');
      if (viewport.mobile) {
        const close = page.getByTestId('adm-admin-sidebar-close');
        await expectTouchTarget(close);
        await close.click();
        await expect(page.getByTestId('adm-admin-sidebar')).toBeHidden();
        await page.getByTestId('adm-admin-sidebar-toggle').click();
      }
      await page.getByTestId('adm-admin-sidebar-link-adm-estudio-licoes').click();
      await expect(page).toHaveURL(/\/adm\/estudio\/licoes$/);
      if (viewport.mobile) await expect(page.getByTestId('adm-admin-sidebar')).toBeHidden();

      // Lições: lista, nova lição, exclusão, estado vazio
      await expect(page.getByTestId('ai-lessons-list-page')).toBeVisible();
      await capture(page, viewport, '02-licoes-lista');
      await page.getByTestId('ai-lessons-new-lesson').click();
      await expect(page.getByTestId('ai-lessons-generate-modal')).toBeVisible();
      await capture(page, viewport, '03-licoes-nova-licao-modal');
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('ai-lessons-generate-modal')).toBeHidden();
      await searchListing(page, inReview.theme);
      await page.getByTestId(`ai-lessons-delete-action-${inReview.id}`).click();
      await expect(page.getByTestId('ai-lessons-delete-dialog')).toBeVisible();
      await capture(page, viewport, '04-licoes-excluir-modal');
      await page.keyboard.press('Escape');
      await searchListing(page, `sem-resultado-${Date.now()}`);
      await expect(page.getByTestId('ai-lessons-listing-layout-empty')).toBeVisible();
      await capture(page, viewport, '05-licoes-vazio');

      // Produção: detalhe com histórico, menu de ações, exclusão
      await page.goto(`/adm/estudio/licoes/${inReview.id}`);
      await expect(page.getByTestId('ai-lesson-production-header')).toBeVisible();
      await page.getByTestId('ai-lesson-draft-history-toggle').click();
      await expect(page.getByTestId('ai-lesson-draft-history-list')).toBeVisible();
      await capture(page, viewport, '06-producao-detalhe-historico');
      await page.getByTestId('ai-lesson-more-actions').click();
      await expect(page.getByTestId('ai-lesson-more-actions-menu')).toBeVisible();
      await capture(page, viewport, '07-producao-menu-acoes');
      await page.getByTestId('ai-lesson-delete-button').click();
      await expect(page.getByTestId('ai-lesson-delete-confirm-dialog')).toBeVisible();
      await capture(page, viewport, '08-producao-excluir-modal');
      await page.getByTestId('ai-lesson-delete-cancel').click();

      // Revisão: lista, detalhe com histórico, prévia do PDF
      await page.goto('/adm/estudio/revisao');
      await expect(page.getByTestId('ai-lessons-review-list')).toBeVisible();
      await capture(page, viewport, '09-revisao-lista');
      await page.goto(`/adm/estudio/revisao/${inReview.id}`);
      await expect(page.getByTestId('ai-lesson-review-history-list')).toBeVisible();
      await capture(page, viewport, '10-revisao-detalhe-historico');
      await page.getByTestId('ai-lesson-review-pdf-preview').click();
      await expect(page.getByTestId('ai-lesson-pdf-preview-download')).toBeVisible();
      await expect(page.getByTestId('document-viewer-pdf')).toHaveAttribute(
        'data-page-ready',
        'true'
      );
      await capture(page, viewport, '24-revisao-previa-pdf');
      await page.getByTestId('ai-lesson-pdf-preview-close').click();
      await page.getByTestId('ai-lesson-review-tab-standard-game').click();
      await expect(page.getByTestId('ai-lesson-review-tab-standard-game')).toHaveAttribute(
        'aria-selected',
        'true'
      );
      const feedback = page.getByTestId('ai-lesson-review-feedback-input');
      await feedback.fill('Nota em rascunho para o print do campo preenchido.');
      await expect(feedback).toHaveValue('Nota em rascunho para o print do campo preenchido.');
      await capture(page, viewport, '11-revisao-decisao-preenchida');

      // Pronta para publicar: modal de publicação (cancelado)
      await page.goto(`/adm/estudio/revisao/${ready.id}`);
      await page.getByTestId('ai-lesson-review-publish').click();
      await expect(page.getByTestId('ai-lesson-publish-confirm-dialog')).toBeVisible();
      await expect(page.getByTestId('ai-lesson-publish-preview')).toBeVisible({ timeout: 60_000 });
      if (viewport.mobile) {
        await expectTouchTarget(
          page.getByTestId(`ai-lesson-publish-duplicate-link-${material.id}`)
        );
      }
      await capture(page, viewport, '12-revisao-publicar-modal');
      await page.getByTestId('ai-lesson-publish-confirm-dialog-cancel').click();

      // Publicada: painel, semana atual, arquivar
      await page.goto(`/adm/estudio/revisao/${published.id}`);
      await expect(page.getByTestId('ai-lesson-published-notice')).toBeVisible();
      await capture(page, viewport, '13-revisao-publicada');
      await page.getByTestId('ai-lesson-published-set-current-week').click();
      await expect(page.getByTestId('ai-lesson-current-week-confirm-dialog')).toBeVisible();
      await capture(page, viewport, '14-revisao-semana-atual-modal');
      await page.getByTestId('ai-lesson-current-week-confirm-dialog-cancel').click();
      await page.getByTestId('ai-lesson-archive').click();
      await expect(page.getByTestId('ai-lesson-archive-confirm-dialog')).toBeVisible();
      await capture(page, viewport, '15-revisao-arquivar-modal');
      await page.keyboard.press('Escape');

      // Orientações
      await page.goto('/adm/estudio/orientacoes');
      await expect(page.getByTestId('admin-prompt-settings-page')).toBeVisible();
      await capture(page, viewport, '16-orientacoes');

      // Materiais semanais: lista, detalhes, semana atual, excluir, edição, criação
      await page.goto('/adm/paginas-materiais-semanais');
      await searchListing(page, published.theme);
      const card = cardOf(page, 'week-materials', 'week-material-list-card', material.id);
      await expect(card).toBeVisible();
      // A busca filtra depois de uma pausa: a captura espera a lista já filtrada.
      await expect(
        page.locator('[data-testid^="week-materials-week-material-list-card-"]')
      ).toHaveCount(1);
      await capture(page, viewport, '17-materiais-lista');
      await card.getByTestId(`week-materials-card-details-${material.id}`).click();
      await expect(page.getByTestId('week-materials-week-material-details-modal')).toBeVisible();
      await capture(page, viewport, '18-materiais-detalhes-modal');
      await page.keyboard.press('Escape');
      await card.getByTestId(`week-materials-card-set-current-${material.id}`).click();
      await expect(
        page.getByTestId('week-materials-set-current-week-confirm-dialog')
      ).toBeVisible();
      await capture(page, viewport, '19-materiais-semana-atual-modal');
      await page.getByTestId('week-materials-set-current-week-confirm-dialog-cancel').click();
      await card.getByTestId(`week-materials-card-delete-${material.id}`).click();
      await expect(page.getByTestId('modal-delete-confirm-dialog')).toBeVisible();
      await capture(page, viewport, '20-materiais-excluir-modal');
      await page.getByTestId('modal-delete-confirm-dialog-cancel').click();
      await card.getByTestId(`week-materials-card-edit-${material.id}`).click();
      await expect(page.getByTestId('week-materials-week-material-page-form')).toBeVisible();
      await capture(page, viewport, '21-materiais-editar');
      await page.goto('/adm/paginas-materiais-semanais');
      await page.getByTestId('week-materials-create-page').click();
      await expect(
        page.getByTestId('adm-page-creator-select-page-template-selec-page-template')
      ).toBeVisible();
      await capture(page, viewport, '22-materiais-criar');
      await page
        .getByTestId(
          `page-template-${PageTemplateId.WEEK_MATERIALS.toLowerCase().replaceAll('_', '-')}`
        )
        .click();
      await expect(page.getByTestId('week-materials-week-material-page-form')).toBeVisible();
      await capture(page, viewport, '23-materiais-formulario-criacao');
    });

    test(`telas do professor em ${viewport.name}`, async ({ browser }) => {
      test.setTimeout(300_000);
      const page = await teacherPage(browser, viewport);
      await page.goto('/lista-materias-semanais');
      await expect(
        page.getByTestId(`week-material-gallery-card-${material.route.id}`)
      ).toBeAttached();
      await capture(page, viewport, '30-galeria');
      await page
        .getByTestId('week-material-gallery-search')
        .locator('input')
        .fill(`sem-resultado-${Date.now()}`);
      await expect(page.getByTestId('week-material-gallery-empty')).toBeVisible();
      await capture(page, viewport, '31-galeria-vazia');
      await page.goto(`/materiais-semanais/${material.id}`);
      await settle(page);
      await capture(page, viewport, '32-material-detalhe');
      await page.goto('/adm/estudio');
      await expect(page).toHaveURL(/\/acesso-negado/);
      await capture(page, viewport, '33-acesso-negado');
      await page.route('**/routes', (route) => route.abort('failed'));
      await page.goto('/lista-materias-semanais');
      await expect(page.getByTestId('week-material-gallery-error')).toBeVisible();
      await capture(page, viewport, '34-galeria-erro');
      await page.unroute('**/routes');
      await page.getByTestId('week-material-gallery-retry').click();
      await expect(
        page.getByTestId(`week-material-gallery-card-${material.route.id}`)
      ).toBeAttached();
      await page.context().close();
    });
  }
});
