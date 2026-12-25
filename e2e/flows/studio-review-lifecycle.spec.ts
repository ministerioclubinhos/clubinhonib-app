import { expect, test, type Locator, type Page } from '@playwright/test';

import {
  LessonReviewAction,
  LessonStageStatus,
  LessonStageType,
  LessonStatus,
  type Lesson,
  type LessonReviewEvent,
} from '@/features/ai-lessons/types';
import type { WeekMaterialResponse } from '@/features/week-materials/types';
import { UserRole } from '@/types/shared';
import { ApiClient } from '../support/api';
import { assertLocalApi } from '../support/emailFlags';
import { TEACHER_EMAIL, TEACHER_PASSWORD } from '../support/env';
import { loginAs } from '../support/session';
import {
  createStudioReviewPackage,
  removeStudioLesson,
  selectStudioStage,
} from '../support/studio';
import { cardOf, searchListing } from '../support/ui';

/**
 * Ciclo de vida completo da revisão, com DOIS administradores.
 *
 * Produção (IA simulada, nenhum token) → submissão → o admin A devolve um item
 * pela tela → o admin B, em outro navegador, devolve outro → as notas aparecem
 * no Estúdio com o autor → o produtor ajusta e conclui pela tela → nova
 * submissão → B devolve de novo o mesmo item (segunda rodada) → ajuste →
 * aprovação dos 8 itens → publicação → Materiais Semanais → galeria do
 * professor. O histórico precisa acumular cada rodada, com o texto integral,
 * os status, o ator e a data, sobreviver ao reload e aparecer em ordem.
 * Transições inválidas são recusadas pela API e não entram no histórico.
 */

const NOTE_A1 =
  'Rodada 1 (admin A): a história precisa citar o versículo no fim.\nTrocar também a pergunta 3, que repete a 2.';
const NOTE_B1 = 'Rodada 1 (admin B): o recorte do trabalho manual corta a cabeça do personagem.';
const NOTE_B2 = 'Rodada 2 (admin B): ainda falta o versículo na conclusão da história.';
const ADJUSTMENT = ' Ajuste da revisão: versículo citado na conclusão.';
const ITEM_COUNT = 8;

const tabOf = (type: LessonStageType) =>
  `ai-lesson-review-tab-${type.toLowerCase().replaceAll('_', '-')}`;

const historyOf = (lesson: Lesson): LessonReviewEvent[] => lesson.reviewHistory ?? [];

async function openReview(page: Page, lessonId: string): Promise<void> {
  await page.goto(`/adm/estudio/revisao/${lessonId}`);
  await expect(page.getByTestId('ai-lessons-review-header')).toBeVisible();
}

async function returnItem(page: Page, lessonId: string, type: LessonStageType, note: string) {
  await page.getByTestId(tabOf(type)).click();
  await expect(page.getByTestId(tabOf(type))).toHaveAttribute('aria-selected', 'true');
  await page.getByTestId('ai-lesson-review-feedback-input').fill(note);
  const response = page.waitForResponse(
    (res) =>
      res.request().method() === 'POST' &&
      res.url().endsWith(`/api/v1/lessons/${lessonId}/stages/request-changes`)
  );
  await page.getByTestId('ai-lesson-review-request-changes').click();
  expect((await response).ok(), `devolução de ${type}`).toBe(true);
}

/** Itens da linha do tempo, na ordem em que a tela os mostra. */
async function timelineActions(panel: Locator): Promise<string[]> {
  return panel
    .getByTestId('ai-lesson-review-history-list')
    .locator(':scope > li')
    .evaluateAll((items) => items.map((item) => item.getAttribute('data-action') ?? ''));
}

async function expectNoteInTimeline(panel: Locator, event: LessonReviewEvent, actorName: string) {
  await expect(panel.getByTestId(`ai-lesson-review-history-note-${event.id}`)).toHaveText(
    event.note as string
  );
  await expect(panel.getByTestId(`ai-lesson-review-history-actor-${event.id}`)).toHaveText(
    actorName
  );
  await expect(panel.getByTestId(`ai-lesson-review-history-actor-role-${event.id}`)).toHaveText(
    'Administrador'
  );
}

async function concludeInStudio(page: Page, lessonId: string, type: LessonStageType) {
  const response = page.waitForResponse(
    (res) =>
      res.request().method() === 'POST' &&
      res.url().endsWith(`/api/v1/lessons/${lessonId}/stages/complete-production`)
  );
  await page.getByTestId('ai-lesson-complete-stage').click();
  expect((await response).ok(), `conclusão de ${type}`).toBe(true);
}

test.describe('Estúdio: ciclo de revisão com dois administradores e histórico', () => {
  test.describe.configure({ mode: 'serial' });

  let api: ApiClient;
  let secondAdmin: ApiClient;
  let lesson: Lesson;
  let adminName: string;
  let secondAdminId: string | null = null;
  const secondAdminName = `E2E Revisora B ${Date.now()}`;
  const secondAdminEmail = `revisora.b.${Date.now()}@teste.clubinhonib.com`;
  const secondAdminPassword = 'Senha123@';
  const materialIds = new Set<string>();

  test.beforeAll(async () => {
    test.setTimeout(600_000);
    assertLocalApi();
    api = await ApiClient.login();
    adminName = (await api.get<{ name: string }>('/auth/me')).name;
    // Segundo revisor real: outro administrador, com sessão e navegador próprios.
    const created = await api.post<{ id: string }>('/users', {
      name: secondAdminName,
      email: secondAdminEmail,
      phone: '92999990001',
      password: secondAdminPassword,
      role: UserRole.ADMIN,
      completed: true,
      active: true,
    });
    secondAdminId = created.id;
    secondAdmin = await ApiClient.login(secondAdminEmail, secondAdminPassword);
    lesson = await createStudioReviewPackage(api);
    expect(lesson.status).toBe(LessonStatus.IN_REVIEW);
  });

  test.afterAll(async () => {
    test.setTimeout(180_000);
    for (const id of materialIds)
      await api.delete(`/week-material-pages/${id}`).catch(() => undefined);
    if (lesson) await removeStudioLesson(api, lesson).catch(() => undefined);
    await secondAdmin?.dispose();
    if (secondAdminId) await api.delete(`/users/${secondAdminId}`).catch(() => undefined);
    await api?.dispose();
  });

  test('rodada 1: dois administradores devolvem itens e as notas ficam no histórico e no Estúdio', async ({
    page,
    browser,
  }) => {
    test.setTimeout(300_000);
    // A submissão do pacote já é o primeiro fato do histórico.
    lesson = await api.get<Lesson>(`/api/v1/lessons/${lesson.id}`);
    expect(historyOf(lesson)).toEqual([
      expect.objectContaining({
        action: LessonReviewAction.SUBMIT_PACKAGE,
        fromLessonStatus: LessonStatus.PACKAGE_READY,
        toLessonStatus: LessonStatus.IN_REVIEW,
        actorName: adminName,
      }),
    ]);

    // Admin A devolve o item 1 pela tela.
    await openReview(page, lesson.id);
    await returnItem(page, lesson.id, LessonStageType.LESSON, NOTE_A1);

    // Admin B, em outro contexto, vê a devolução de A e devolve o trabalho manual.
    const pageB = await loginAs(browser, secondAdminEmail, secondAdminPassword);
    await openReview(pageB, lesson.id);
    const panelB = pageB.getByTestId('ai-lesson-review-history');
    await expect(panelB.getByTestId('ai-lesson-review-history-list')).toBeVisible();
    await expect(panelB).toContainText(NOTE_A1.split('\n')[0]);
    await returnItem(pageB, lesson.id, LessonStageType.MANUAL_WORK, NOTE_B1);
    await expect(panelB).toHaveAttribute('data-count', '3');
    await pageB.context().close();

    // O que a API guardou: duas devoluções, texto integral, status e autores.
    lesson = await api.get<Lesson>(`/api/v1/lessons/${lesson.id}`);
    expect(lesson.status).toBe(LessonStatus.CHANGES_REQUESTED);
    const [, returnA, returnB] = historyOf(lesson);
    expect(returnA).toMatchObject({
      action: LessonReviewAction.REQUEST_CHANGES,
      stageType: LessonStageType.LESSON,
      note: NOTE_A1,
      fromStageStatus: LessonStageStatus.IN_REVIEW,
      toStageStatus: LessonStageStatus.CHANGES_REQUESTED,
      fromLessonStatus: LessonStatus.IN_REVIEW,
      toLessonStatus: LessonStatus.CHANGES_REQUESTED,
      actorName: adminName,
    });
    expect(returnB).toMatchObject({
      action: LessonReviewAction.REQUEST_CHANGES,
      stageType: LessonStageType.MANUAL_WORK,
      note: NOTE_B1,
      actorId: secondAdminId,
      actorName: secondAdminName,
    });

    // Admin A recarrega: as duas rodadas, em ordem, com quem escreveu cada uma.
    await page.reload();
    const panel = page.getByTestId('ai-lesson-review-history');
    await expect
      .poll(() => timelineActions(panel))
      .toEqual([
        LessonReviewAction.SUBMIT_PACKAGE,
        LessonReviewAction.REQUEST_CHANGES,
        LessonReviewAction.REQUEST_CHANGES,
      ]);
    await expectNoteInTimeline(panel, returnA, adminName);
    await expectNoteInTimeline(panel, returnB, secondAdminName);

    // No Estúdio, o produtor vê a nota do item, com o autor, e o histórico.
    await page.goto(`/adm/estudio/licoes/${lesson.id}?stage=${LessonStageType.MANUAL_WORK}`);
    const comments = page.getByTestId('ai-lesson-stage-comments');
    const commentB = lesson.comments.find((item) => item.commentText === NOTE_B1)!;
    await expect(
      comments.getByTestId(`ai-lesson-stage-comments-item-${commentB.id}`)
    ).toContainText(NOTE_B1);
    await expect(
      comments.getByTestId(`ai-lesson-stage-comments-meta-${commentB.id}`)
    ).toContainText(secondAdminName);
    const draftHistory = page.getByTestId('ai-lesson-draft-history');
    await expect(draftHistory).toHaveAttribute('data-count', '3');
    await draftHistory.getByTestId('ai-lesson-draft-history-toggle').click();
    await expect(draftHistory.getByTestId(`ai-lesson-draft-history-note-${returnB.id}`)).toHaveText(
      NOTE_B1
    );
  });

  test('transições inválidas são recusadas e não entram no histórico', async () => {
    lesson = await api.get<Lesson>(`/api/v1/lessons/${lesson.id}`);
    const before = historyOf(lesson).length;
    const stage = (type: LessonStageType) => lesson.stages.find((item) => item.type === type)!;
    const base = `/api/v1/lessons/${lesson.id}`;

    // Aprovar um item devolvido, devolver sem nota, reabrir fora do "pronto",
    // submeter um pacote incompleto: todos recusados.
    const approveReturned = await api.send('POST', `${base}/stages/approve`, {
      stage: LessonStageType.LESSON,
      lockVersion: stage(LessonStageType.LESSON).lockVersion,
    });
    expect(approveReturned.status).toBe(409);
    const withoutNote = await api.send('POST', `${base}/stages/request-changes`, {
      stage: LessonStageType.STANDARD_GAME,
      lockVersion: stage(LessonStageType.STANDARD_GAME).lockVersion,
      note: '   ',
    });
    expect(withoutNote.status).toBe(400);
    const reopen = await api.send('POST', `${base}/stages/reopen`, {
      stage: LessonStageType.STANDARD_GAME,
      lockVersion: stage(LessonStageType.STANDARD_GAME).lockVersion,
      note: 'Reabrir fora de hora',
    });
    expect(reopen.status).toBe(409);
    const submit = await api.send('POST', `${base}/package/submit-review`);
    expect(submit.status).toBe(409);
    const publish = await api.send('POST', `${base}/publish-week-material`);
    expect(publish.status).toBe(409);
    const archive = await api.send('POST', `${base}/archive`);
    expect(archive.status).toBe(409);

    const after = await api.get<Lesson>(base);
    expect(historyOf(after)).toHaveLength(before);
    expect(after.status).toBe(LessonStatus.CHANGES_REQUESTED);
  });

  test('ajuste no Estúdio, nova submissão e segunda devolução do mesmo item acumulam', async ({
    page,
    browser,
  }) => {
    test.setTimeout(300_000);
    const width = page.viewportSize()?.width ?? 1280;

    // O produtor edita o item 1 pela tela, salva e conclui; o trabalho manual é
    // concluído como está (o produtor responde que segue válido).
    await page.goto(`/adm/estudio/licoes/${lesson.id}`);
    await selectStudioStage(page, LessonStageType.LESSON, width);
    const editor = page
      .getByTestId('ai-lesson-document-editor')
      .locator('[contenteditable="true"]');
    await editor.press('ControlOrMeta+End');
    await editor.pressSequentially(ADJUSTMENT);
    await page.getByTestId('ai-lesson-save-edit').click();
    await expect(page.getByTestId('ai-lesson-unsaved-notice')).toHaveCount(0);
    await concludeInStudio(page, lesson.id, LessonStageType.LESSON);
    await selectStudioStage(page, LessonStageType.MANUAL_WORK, width);
    await concludeInStudio(page, lesson.id, LessonStageType.MANUAL_WORK);

    lesson = await api.get<Lesson>(`/api/v1/lessons/${lesson.id}`);
    expect(lesson.status).toBe(LessonStatus.PACKAGE_READY);

    // Nova submissão pela tela de revisão.
    await openReview(page, lesson.id);
    await page.getByTestId('ai-lesson-review-start').click();
    await expect(page.getByTestId('ai-lesson-review-start')).toBeHidden();

    // Segunda rodada: B devolve de novo o item 1.
    const pageB = await loginAs(browser, secondAdminEmail, secondAdminPassword);
    await openReview(pageB, lesson.id);
    await returnItem(pageB, lesson.id, LessonStageType.LESSON, NOTE_B2);
    await pageB.context().close();

    lesson = await api.get<Lesson>(`/api/v1/lessons/${lesson.id}`);
    const history = historyOf(lesson);
    expect(history.map((event) => event.action)).toEqual([
      LessonReviewAction.SUBMIT_PACKAGE,
      LessonReviewAction.REQUEST_CHANGES,
      LessonReviewAction.REQUEST_CHANGES,
      LessonReviewAction.SAVE_CONTENT,
      LessonReviewAction.COMPLETE_STAGE,
      LessonReviewAction.COMPLETE_STAGE,
      LessonReviewAction.SUBMIT_PACKAGE,
      LessonReviewAction.REQUEST_CHANGES,
    ]);
    // A primeira nota do item 1 continua intacta: a segunda não a sobrescreveu.
    const lessonNotes = history
      .filter((event) => event.stageType === LessonStageType.LESSON && event.note)
      .map((event) => event.note);
    expect(lessonNotes).toEqual([NOTE_A1, NOTE_B2]);
    expect(history[3]).toMatchObject({
      stageType: LessonStageType.LESSON,
      fromStageStatus: LessonStageStatus.CHANGES_REQUESTED,
      toStageStatus: LessonStageStatus.DRAFT,
      actorName: adminName,
      actorRole: UserRole.ADMIN,
      versionId: history[4].versionId,
    });
    expect(
      lesson.comments
        .filter((comment) => comment.sectionKey === LessonStageType.LESSON)
        .map((c) => c.commentText)
    ).toEqual(expect.arrayContaining([NOTE_A1, NOTE_B2]));

    // A tela mostra os eventos em ordem, também depois de recarregar.
    await page.reload();
    const panel = page.getByTestId('ai-lesson-review-history');
    await expect.poll(() => timelineActions(panel)).toEqual(history.map((event) => event.action));
    await expectNoteInTimeline(panel, history[1], adminName);
    await expectNoteInTimeline(panel, history[7], secondAdminName);
  });

  test('ajuste final, aprovação dos 8 itens e publicação chegam ao professor com o histórico completo', async ({
    page,
    browser,
  }) => {
    test.setTimeout(900_000);
    const width = page.viewportSize()?.width ?? 1280;
    await page.goto(`/adm/estudio/licoes/${lesson.id}`);
    await selectStudioStage(page, LessonStageType.LESSON, width);
    await concludeInStudio(page, lesson.id, LessonStageType.LESSON);
    await openReview(page, lesson.id);
    await page.getByTestId('ai-lesson-review-start').click();
    await expect(page.getByTestId('ai-lesson-review-start')).toBeHidden();

    // Admin A aprova os 8 itens; cada aprovação avança para o próximo pendente.
    for (let approved = 0; approved < ITEM_COUNT; approved += 1) {
      const approve = page.getByTestId('ai-lesson-review-approve');
      await expect(approve, `item ${approved + 1} sem aprovar habilitado`).toBeEnabled({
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

    // Publicar pela tela.
    await page.getByTestId('ai-lesson-review-publish').click();
    const dialog = page.getByTestId('ai-lesson-publish-confirm-dialog');
    await expect(dialog.getByTestId('ai-lesson-publish-preview')).toBeVisible({ timeout: 60_000 });
    const publishResponse = page.waitForResponse(
      (res) =>
        res.request().method() === 'POST' &&
        res.url().endsWith(`/api/v1/lessons/${lesson.id}/publish-week-material`),
      { timeout: 300_000 }
    );
    await dialog.getByTestId('ai-lesson-publish-confirm-dialog-confirm').click();
    expect((await publishResponse).ok()).toBe(true);

    lesson = await api.get<Lesson>(`/api/v1/lessons/${lesson.id}`);
    expect(lesson.status).toBe(LessonStatus.PUBLISHED);
    materialIds.add(lesson.weekMaterialId as string);
    const history = historyOf(lesson);
    const actions = history.map((event) => event.action);
    expect(actions).toEqual([
      LessonReviewAction.SUBMIT_PACKAGE,
      LessonReviewAction.REQUEST_CHANGES,
      LessonReviewAction.REQUEST_CHANGES,
      LessonReviewAction.SAVE_CONTENT,
      LessonReviewAction.COMPLETE_STAGE,
      LessonReviewAction.COMPLETE_STAGE,
      LessonReviewAction.SUBMIT_PACKAGE,
      LessonReviewAction.REQUEST_CHANGES,
      LessonReviewAction.COMPLETE_STAGE,
      LessonReviewAction.SUBMIT_PACKAGE,
      ...Array<LessonReviewAction>(ITEM_COUNT).fill(LessonReviewAction.APPROVE_STAGE),
      LessonReviewAction.PUBLISH,
    ]);
    const timestamps = history.map((event) => new Date(event.createdAt).getTime());
    expect(timestamps).toEqual([...timestamps].sort((a, b) => a - b));
    expect(history.at(-1)).toMatchObject({
      action: LessonReviewAction.PUBLISH,
      toLessonStatus: LessonStatus.PUBLISHED,
      weekMaterialId: lesson.weekMaterialId,
      actorName: adminName,
      actorRole: UserRole.ADMIN,
    });
    // O que entrou na primeira rodada continua lá, inteiro.
    expect(history.filter((event) => event.note).map((event) => event.note)).toEqual([
      NOTE_A1,
      NOTE_B1,
      NOTE_B2,
    ]);

    // Depois de recarregar, a tela mostra o ciclo inteiro em ordem.
    await page.reload();
    await expect
      .poll(() => timelineActions(page.getByTestId('ai-lesson-review-history')))
      .toEqual(actions);

    // Materiais Semanais (admin) e galeria do professor exibem a página publicada.
    const material = await api.get<WeekMaterialResponse>(
      `/week-material-pages/${lesson.weekMaterialId}`
    );
    await page.goto('/adm/paginas-materiais-semanais');
    await searchListing(page, lesson.theme);
    await expect(
      cardOf(page, 'week-materials', 'week-material-list-card', material.id)
    ).toBeVisible();
    const teacher = await loginAs(browser, TEACHER_EMAIL, TEACHER_PASSWORD);
    await teacher.goto('/lista-materias-semanais');
    await teacher.getByTestId('week-material-gallery-search').locator('input').fill(lesson.theme);
    await expect(
      teacher.getByTestId(`week-material-gallery-card-${material.route.id}`)
    ).toBeVisible();
    await teacher.context().close();

    // Publicada: devolver, aprovar ou submeter de novo é recusado, sem rastro no histórico.
    const base = `/api/v1/lessons/${lesson.id}`;
    const first = lesson.stages.find((item) => item.type === LessonStageType.LESSON)!;
    const blocked = await Promise.all([
      secondAdmin.send('POST', `${base}/stages/request-changes`, {
        stage: LessonStageType.LESSON,
        lockVersion: first.lockVersion,
        note: 'Depois de publicada',
      }),
      secondAdmin.send('POST', `${base}/stages/approve`, {
        stage: LessonStageType.LESSON,
        lockVersion: first.lockVersion,
      }),
      secondAdmin.send('POST', `${base}/package/submit-review`),
    ]);
    expect(blocked.map((result) => result.status)).toEqual([409, 409, 409]);
    expect(historyOf(await api.get<Lesson>(base))).toHaveLength(history.length);

    await openReview(page, lesson.id);
    await page.getByTestId('ai-lesson-archive').click();
    await page.getByTestId('ai-lesson-archive-confirm-dialog-confirm').click();
    await expect(page.getByTestId('ai-lesson-archived-notice')).toBeVisible();
    expect(await api.get<Lesson>(base)).toMatchObject({
      status: LessonStatus.ARCHIVED,
      weekMaterialId: material.id,
    });
    await page.reload();
    await page.getByTestId('ai-lesson-unarchive').click();
    await expect(page.getByTestId('ai-lesson-published-notice')).toBeVisible();
    await expect(page.getByTestId('ai-lesson-archived-notice')).toBeHidden();
    const restored = await api.get<Lesson>(base);
    expect(restored.status).toBe(LessonStatus.PUBLISHED);
    expect(historyOf(restored).map((event) => event.action)).toEqual([
      ...actions,
      LessonReviewAction.ARCHIVE,
      LessonReviewAction.UNARCHIVE,
    ]);
    expect(
      await api.get<WeekMaterialResponse>(`/week-material-pages/${material.id}`)
    ).toMatchObject({
      id: material.id,
    });
  });
});
