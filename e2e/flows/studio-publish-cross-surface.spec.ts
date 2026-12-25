import { expect, test, type Browser, type Page } from '@playwright/test';

import { LessonStageStatus, LessonStatus, type Lesson } from '@/features/ai-lessons/types';
import {
  AUDIT_RECORDS_ENDPOINT,
  OBSERVABILITY_AUDIT_ROUTE,
  OBSERVABILITY_AUDIT_TEST_IDS,
} from '@/features/observability-audit/constants';
import {
  AuditOutcome,
  type AuditRecordResponse,
  type PaginatedResponse,
} from '@/features/observability-audit/types';
import type { WeekMaterialResponse } from '@/features/week-materials/types';
import { UserRole } from '@/types/shared';
import { ApiClient } from '../support/api';
import { assertLocalApi } from '../support/emailFlags';
import {
  COORDINATOR_EMAIL,
  COORDINATOR_PASSWORD,
  TEACHER_EMAIL,
  TEACHER_PASSWORD,
} from '../support/env';
import { expectS3ObjectGone, expectS3ObjectPresent } from '../support/s3';
import { expectNoHorizontalOverflow } from '../support/responsive';
import { loginAs } from '../support/session';
import { createStudioReviewPackage, removeStudioLesson } from '../support/studio';
import { cardOf, searchListing } from '../support/ui';

/**
 * Do Estúdio à Área do Professor, ponta a ponta, sem atalho pelo banco.
 *
 * O pacote de 8 itens é produzido pela fila real com a IA simulada
 * (`AI_PROVIDER_MODE=fake`: nenhum token). Daí em diante tudo é pela tela do
 * administrador: aprovar cada item, publicar, definir a semana atual, excluir
 * a página em Materiais Semanais e publicar de novo. Do outro lado, professor e
 * coordenador (contextos próprios) provam que viram — e depois deixaram de ver
 * — exatamente a página produzida por esta lição. Os PDFs ficam no S3 do
 * LocalStack e são conferidos direto no bucket.
 */

type Role = 'professor' | 'coordenador';
const CREDENTIALS: Record<Role, [string, string]> = {
  professor: [TEACHER_EMAIL, TEACHER_PASSWORD],
  coordenador: [COORDINATOR_EMAIL, COORDINATOR_PASSWORD],
};

const PDF_COUNT = 8;

async function openGallery(page: Page, term: string): Promise<void> {
  await page.goto('/lista-materias-semanais');
  await expect(page.getByTestId('week-materials-gallery')).toBeVisible();
  await page.getByTestId('week-material-gallery-search').locator('input').fill(term);
}

async function expectRoleSees(
  browser: Browser,
  role: Role,
  material: WeekMaterialResponse,
  term: string,
  cover: string
) {
  const [email, password] = CREDENTIALS[role];
  const page = await loginAs(browser, email, password);
  await openGallery(page, term);
  const card = page.getByTestId(`week-material-gallery-card-${material.route.id}`);
  await expect(card, `${role} não viu o material publicado`).toBeVisible();
  await expect(card.getByTestId('week-material-gallery-current')).toBeVisible();
  const image = card.getByTestId('week-material-gallery-cover');
  await expect(image).toHaveAttribute('src', cover);
  await expect
    .poll(() =>
      image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)
    )
    .toBe(true);
  const ratio = await image.evaluate(
    (element: HTMLImageElement) => element.naturalWidth / element.naturalHeight
  );
  expect(ratio).toBeCloseTo(3 / 2, 2);

  // O banner da Área do Professor aponta para a semana atual: esta página.
  await page.goto('/area-do-professor');
  const banner = page.getByTestId('teacher-area-banners-teacher-week-banner');
  await expect(banner).toBeVisible();
  await expect(banner).toContainText(material.title);

  // Abre a página pública do material e confere um PDF da lição.
  await openGallery(page, term);
  await page
    .getByTestId(`week-material-gallery-card-${material.route.id}`)
    .getByTestId('week-material-gallery-open')
    .click();
  await expect(page).toHaveURL(new RegExp(`/materiais-semanais/${material.id}$`));
  await page.reload();
  await expect(page).toHaveURL(new RegExp(`/materiais-semanais/${material.id}$`));
  await page.context().close();
}

async function expectRoleNoLongerSees(browser: Browser, role: Role, routeId: string, term: string) {
  const [email, password] = CREDENTIALS[role];
  const page = await loginAs(browser, email, password);
  await openGallery(page, term);
  await expect(page.getByTestId('week-material-gallery-empty')).toBeVisible();
  await expect(page.getByTestId(`week-material-gallery-card-${routeId}`)).toHaveCount(0);
  await page.context().close();
}

test.describe('Estúdio → Materiais semanais → Área do Professor', () => {
  test.describe.configure({ mode: 'serial' });

  let api: ApiClient;
  let lesson: Lesson;
  let previousCurrentId: string | null = null;
  const materialIds = new Set<string>();

  test.beforeAll(async () => {
    test.setTimeout(600_000);
    assertLocalApi();
    api = await ApiClient.login();
    const previous = await api
      .get<WeekMaterialResponse | null>('/week-material-pages/current-week')
      .catch(() => null);
    previousCurrentId = previous?.id ?? null;
    lesson = await createStudioReviewPackage(api);
    expect(lesson.status).toBe(LessonStatus.IN_REVIEW);
  });

  test.afterAll(async () => {
    test.setTimeout(180_000);
    for (const id of materialIds)
      await api.delete(`/week-material-pages/${id}`).catch(() => undefined);
    if (previousCurrentId)
      await api
        .post(`/week-material-pages/current-week/${previousCurrentId}`)
        .catch(() => undefined);
    if (lesson) {
      await removeStudioLesson(api, lesson);
      if (lesson.coverImageUrl) {
        await expectS3ObjectGone(lesson.coverImageUrl, 'Capa após exclusão da lição de teste');
      }
    }
    await api?.dispose();
  });

  test('aprovar, publicar e definir a semana pela tela chega ao professor e ao coordenador', async ({
    page,
    browser,
  }, testInfo) => {
    test.setTimeout(900_000);
    await page.goto(`/adm/estudio/revisao/${lesson.id}`);
    await expect(page.getByTestId('ai-lessons-review-header')).toBeVisible();

    // Cada aprovação avança sozinha para o próximo item pendente.
    for (let approved = 0; approved < PDF_COUNT; approved += 1) {
      const approve = page.getByTestId('ai-lesson-review-approve');
      await expect(approve, `item ${approved + 1} sem botão de aprovar habilitado`).toBeEnabled({
        timeout: 60_000,
      });
      const response = page.waitForResponse(
        (res) =>
          res.request().method() === 'POST' &&
          res.url().endsWith(`/api/v1/lessons/${lesson.id}/stages/approve`),
        { timeout: 120_000 }
      );
      await approve.click();
      expect((await response).ok(), `aprovação do item ${approved + 1}`).toBe(true);
    }

    lesson = await api.get<Lesson>(`/api/v1/lessons/${lesson.id}`);
    expect(lesson.status).toBe(LessonStatus.READY_FOR_PUBLICATION);
    expect(lesson.stages.every((stage) => stage.status === LessonStageStatus.APPROVED)).toBe(true);

    // Publicar: confirmação, resposta da API e o painel verde, também depois de recarregar.
    await page.getByTestId('ai-lesson-review-publish').click();
    const dialog = page.getByTestId('ai-lesson-publish-confirm-dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId('ai-lesson-publish-preview')).toBeVisible({ timeout: 60_000 });
    const publishResponse = page.waitForResponse(
      (res) =>
        res.request().method() === 'POST' &&
        res.url().endsWith(`/api/v1/lessons/${lesson.id}/publish-week-material`),
      { timeout: 300_000 }
    );
    let publishedAt = 0;
    page.on('response', (res) => {
      if (res.url().endsWith(`/api/v1/lessons/${lesson.id}/publish-week-material`))
        publishedAt = Date.now();
    });
    const routesReloaded = page.waitForResponse(
      (res) =>
        res.request().method() === 'GET' &&
        new URL(res.url()).pathname === '/routes' &&
        publishedAt > 0,
      { timeout: 300_000 }
    );
    await dialog.getByTestId('ai-lesson-publish-confirm-dialog-confirm').click();
    const response = await publishResponse;
    expect(response.ok()).toBe(true);
    const published = (await response.json()) as { weekMaterialId: string };
    materialIds.add(published.weekMaterialId);
    const requestId = await response.headerValue('x-request-id');
    if (!requestId) throw new Error('A publicação não devolveu o cabeçalho X-Request-Id.');
    // A página nova tem rota pública: o app relê as rotas que a Área do Professor usa.
    await routesReloaded;
    await expect(page.getByTestId('ai-lesson-published-notice')).toBeVisible({ timeout: 60_000 });
    await page.reload();
    await expect(page.getByTestId('ai-lesson-published-notice')).toBeVisible();

    lesson = await api.get<Lesson>(`/api/v1/lessons/${lesson.id}`);
    expect(lesson.status).toBe(LessonStatus.PUBLISHED);
    expect(lesson.weekMaterialId).toBe(published.weekMaterialId);
    const cover = lesson.coverImageUrl;
    if (!cover) throw new Error('A lição gerada no modo fake ficou sem capa.');
    await expectS3ObjectPresent(cover, 'Capa gerada da lição');

    let material = await api.get<WeekMaterialResponse>(
      `/week-material-pages/${published.weekMaterialId}`
    );
    expect(material.currentWeek).toBe(false);
    expect(material.route.public).toBe(true);
    expect(await api.get<{ image: string }>(`/routes/${material.route.id}`)).toMatchObject({
      image: cover,
    });
    expect(material.documents).toHaveLength(PDF_COUNT);
    for (const document of material.documents)
      await expectS3ObjectPresent(document.url, `PDF ${document.title}`);

    // Semana atual pela tela do Estúdio.
    await page.getByTestId('ai-lesson-published-set-current-week').click();
    const currentDialog = page.getByTestId('ai-lesson-current-week-confirm-dialog');
    await expect(currentDialog).toBeVisible();
    await currentDialog.getByTestId('ai-lesson-current-week-confirm-dialog-confirm').click();
    await expect(page.getByTestId('ai-lesson-published-set-current-week')).toHaveCount(0);
    await expect
      .poll(
        async () =>
          (await api.get<WeekMaterialResponse>(`/week-material-pages/${material.id}`)).currentWeek
      )
      .toBe(true);
    material = await api.get<WeekMaterialResponse>(`/week-material-pages/${material.id}`);

    // Painel: a página nasce em Materiais Semanais, marcada como a da semana.
    await page.goto('/adm/paginas-materiais-semanais');
    await searchListing(page, lesson.theme);
    await expect(
      cardOf(page, 'week-materials', 'week-material-list-card', material.id)
    ).toBeVisible();

    for (const role of ['professor', 'coordenador'] as const) {
      await expectRoleSees(browser, role, material, lesson.theme, cover);
    }

    // O ID emitido pela API liga a publicação à auditoria do DynamoDB Local.
    const from = new Date(publishedAt - 60_000).toISOString();
    const findAudit = () =>
      api.get<PaginatedResponse<AuditRecordResponse>>(AUDIT_RECORDS_ENDPOINT, {
        from,
        to: new Date().toISOString(),
        requestId,
      });
    await expect
      .poll(async () => (await findAudit()).data)
      .toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            requestId,
            actorRole: UserRole.ADMIN,
            handlerName: 'publish',
            httpMethod: 'POST',
            outcome: AuditOutcome.Succeeded,
            resourceId: lesson.id,
          }),
        ])
      );
    const audit = (await findAudit()).data.find((event) => event.handlerName === 'publish');
    if (!audit) throw new Error(`Publicação ausente na auditoria: ${requestId}`);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(OBSERVABILITY_AUDIT_ROUTE);
    await page.getByTestId('observability-audit-tab-audit').click();
    await page.getByTestId('audit-records-request-id').fill(requestId);
    await page.getByTestId(OBSERVABILITY_AUDIT_TEST_IDS.auditRefresh).click();
    const auditedPublish = page.getByTestId(
      `${OBSERVABILITY_AUDIT_TEST_IDS.auditRow}-${audit.eventId}`
    );
    await expect(auditedPublish).toBeVisible();
    await expectNoHorizontalOverflow(
      page,
      auditedPublish.getByTestId('audit-record-route-template')
    );
    await page.screenshot({
      path: testInfo.outputPath('studio-publicacao-auditoria-desktop.png'),
      fullPage: true,
      animations: 'disabled',
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByTestId('audit-records-filter-toggle').click();
    await expect(page.getByTestId('audit-records-request-id')).toHaveValue(requestId);
    await expect(auditedPublish).toBeVisible();
    await expectNoHorizontalOverflow(page, auditedPublish);
    await page.screenshot({
      path: testInfo.outputPath('studio-publicacao-auditoria-mobile.png'),
      fullPage: true,
      animations: 'disabled',
    });
  });

  test('excluir a página em Materiais Semanais apaga os PDFs, some do professor e a lição oferece publicar de novo', async ({
    page,
    browser,
  }) => {
    test.setTimeout(900_000);
    lesson = await api.get<Lesson>(`/api/v1/lessons/${lesson.id}`);
    const materialId = lesson.weekMaterialId;
    expect(materialId, 'o teste anterior não publicou a lição').toBeTruthy();
    const material = await api.get<WeekMaterialResponse>(`/week-material-pages/${materialId}`);

    await page.goto('/adm/paginas-materiais-semanais');
    await searchListing(page, lesson.theme);
    const card = cardOf(page, 'week-materials', 'week-material-list-card', material.id);
    await expect(card).toBeVisible();
    await card.getByTestId(`week-materials-card-delete-${material.id}`).click();
    const confirm = page.getByTestId('modal-delete-confirm-dialog');
    await expect(confirm).toBeVisible();
    const deleted = page.waitForResponse(
      (res) =>
        res.request().method() === 'DELETE' &&
        res.url().endsWith(`/week-material-pages/${material.id}`),
      { timeout: 120_000 }
    );
    await confirm.getByTestId('modal-delete-confirm-dialog-confirm').click();
    expect((await deleted).ok()).toBe(true);
    await expect(card).toHaveCount(0);
    materialIds.delete(material.id);

    expect(await api.statusOf(`/week-material-pages/${material.id}`)).toBe(404);
    for (const document of material.documents)
      await expectS3ObjectGone(document.url, `PDF ${document.title}`);
    if (!lesson.coverImageUrl) throw new Error('A lição de teste ficou sem capa.');
    await expectS3ObjectPresent(lesson.coverImageUrl, 'Capa da lição após exclusão do material');
    for (const role of ['professor', 'coordenador'] as const) {
      await expectRoleNoLongerSees(browser, role, material.route.id, lesson.theme);
    }

    // A lição continua publicada e mostra a recuperação, também depois de recarregar.
    await page.goto(`/adm/estudio/revisao/${lesson.id}`);
    await expect(page.getByTestId('ai-lesson-published-missing-notice')).toBeVisible({
      timeout: 60_000,
    });
    await page.reload();
    await expect(page.getByTestId('ai-lesson-published-missing-notice')).toBeVisible({
      timeout: 60_000,
    });

    await page.getByTestId('ai-lesson-republish').click();
    const dialog = page.getByTestId('ai-lesson-publish-confirm-dialog');
    await expect(dialog).toBeVisible();
    const republished = page.waitForResponse(
      (res) =>
        res.request().method() === 'POST' &&
        res.url().endsWith(`/api/v1/lessons/${lesson.id}/publish-week-material`),
      { timeout: 300_000 }
    );
    await dialog.getByTestId('ai-lesson-publish-confirm-dialog-confirm').click();
    const body = (await (await republished).json()) as { weekMaterialId: string };
    materialIds.add(body.weekMaterialId);
    expect(body.weekMaterialId).not.toBe(material.id);
    await expect(page.getByTestId('ai-lesson-published-notice')).toBeVisible({ timeout: 60_000 });

    const again = await api.get<WeekMaterialResponse>(
      `/week-material-pages/${body.weekMaterialId}`
    );
    expect(again.documents).toHaveLength(PDF_COUNT);
    for (const document of again.documents)
      await expectS3ObjectPresent(document.url, `PDF republicado ${document.title}`);
    expect((await api.get<Lesson>(`/api/v1/lessons/${lesson.id}`)).weekMaterialId).toBe(
      body.weekMaterialId
    );
  });
});
