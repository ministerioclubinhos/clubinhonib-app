import { expect, test } from '@playwright/test';

import { ApiClient } from '../support/api';
import { LessonStageType, type Lesson } from '@/features/ai-lessons/types';
import {
  concludeStage,
  createGeneratedLesson,
  generationBody,
  pollStage,
  removeStudioLesson,
} from '../support/studio';

/**
 * Regerar só algumas imagens de um item (`/adm/estudio/licoes/:id`), contra a
 * API real.
 *
 * A lição é do próprio teste: o item 1 e os visuais da história são gerados
 * pela fila real com a IA simulada (`AI_PROVIDER_MODE=fake`, nenhum token), e
 * as artes vão para o S3 do LocalStack. O pedido de regerar nunca é
 * confirmado: o teste abre o diálogo, confere a seleção e cancela; o que a API
 * recusa sem gerar nada (escolha vazia, imagem inexistente, versão antiga) é
 * conferido direto na rota.
 */
interface Asset {
  id?: string | number;
  url?: string;
}
interface Stage {
  type: string;
  status: string;
  lockVersion: number;
  currentVersionId: string | null;
  versions: { id: string; structuredDataJson: Record<string, unknown> | null }[];
}
interface LessonItem {
  id: string;
  status: string;
  stages: Stage[];
}

const EDITABLE_STAGE_STATUSES = ['DRAFT', 'PRODUCER_APPROVED', 'CHANGES_REQUESTED'];
const ROUTE = (id: string) => `/api/v1/lessons/${id}/stages/regenerate-images`;

let api: ApiClient;
let target: { lesson: LessonItem; stage: Stage; assets: Asset[] } | null = null;

const assetsOf = (stage: Stage): Asset[] => {
  const data = stage.versions.find(
    (version) => version.id === stage.currentVersionId
  )?.structuredDataJson;
  const list = data?.assets ?? data?.printableAssets;
  return Array.isArray(list) ? (list as Asset[]) : [];
};

let created: Lesson | null = null;

test.beforeAll(async () => {
  test.setTimeout(240_000);
  api = await ApiClient.login();
  let lesson = await concludeStage(api, await createGeneratedLesson(api), LessonStageType.LESSON);
  await api.post(
    `/api/v1/lessons/${lesson.id}/stages/generate`,
    generationBody(LessonStageType.LESSON_VISUALS)
  );
  lesson = await pollStage(api, lesson.id, LessonStageType.LESSON_VISUALS);
  created = lesson;
  const fresh = await api.get<LessonItem>(`/api/v1/lessons/${lesson.id}`);
  const stage = fresh.stages.find((entry) => entry.type === LessonStageType.LESSON_VISUALS)!;
  const assets = assetsOf(stage);
  expect(EDITABLE_STAGE_STATUSES, 'visuais gerados fora de um estado editável').toContain(
    stage.status
  );
  expect(assets.length, 'a geração simulada deveria produzir várias imagens').toBeGreaterThan(1);
  expect(assets.every((asset) => Boolean(asset.url))).toBe(true);
  target = { lesson: fresh, stage, assets };
});

test.afterAll(async () => {
  if (created) await removeStudioLesson(api, created).catch(() => undefined);
  await api?.dispose();
});

test('a API recusa, sem gerar nada, escolha vazia, imagem inexistente e versão antiga', async () => {
  const { lesson, stage } = target!;
  const body = { stage: stage.type, lockVersion: stage.lockVersion };

  expect((await api.send('POST', ROUTE(lesson.id), { ...body, assetIds: [] })).status).toBe(400);
  expect(
    (await api.send('POST', ROUTE(lesson.id), { ...body, assetIds: ['nao-existe'] })).status
  ).toBe(400);
  expect(
    (
      await api.send('POST', ROUTE(lesson.id), {
        ...body,
        lockVersion: stage.lockVersion + 100,
        assetIds: [String(target!.assets[0].id)],
      })
    ).status
  ).toBe(409);

  const after = await api.get<LessonItem>(`/api/v1/lessons/${lesson.id}`);
  expect(after.stages.find((entry) => entry.type === stage.type)?.status).toBe(stage.status);
});

test('o diálogo lista as imagens do item, conta a seleção e cancela sem enviar', async ({
  page,
}, testInfo) => {
  const { lesson, stage, assets } = target!;
  let sent = false;
  page.on('request', (request) => {
    if (request.url().includes('/stages/regenerate-images')) sent = true;
  });

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(`/adm/estudio/licoes/${lesson.id}?stage=${stage.type}`);
  // Regressão: os visuais da história mostravam dois botões para a mesma coisa.
  const trigger = page
    .getByTestId('ai-story-visual-regenerate-button')
    .or(page.getByTestId('ai-lesson-regenerate-images-button'));
  await expect(trigger).toHaveCount(1);
  await trigger.click();

  const dialog = page.getByTestId('ai-lesson-image-regeneration-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByTestId(/^ai-lesson-image-regeneration-option-/)).toHaveCount(
    assets.length
  );
  const confirm = page.getByTestId('ai-lesson-image-regeneration-confirm');
  await expect(confirm).toBeDisabled();

  const second = String(assets[1].id);
  await page.getByTestId(`ai-lesson-image-regeneration-option-${second}`).click();
  await expect(confirm).toHaveText('Regerar 1 imagem');
  await expect(page.getByTestId('ai-lesson-image-regeneration-summary')).toContainText(
    `1 de ${assets.length}`
  );

  await page.getByTestId('ai-lesson-image-regeneration-select-all').click();
  await expect(confirm).toHaveText(`Regerar ${assets.length} imagens`);
  await page.evaluate(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
  await page.screenshot({
    path: testInfo.outputPath('studio-regeneracao-desktop.png'),
    fullPage: true,
    animations: 'disabled',
  });

  await dialog.getByTestId('ai-lesson-image-regeneration-cancel').click();
  await expect(dialog).toBeHidden();
  expect(sent).toBe(false);
});

test('no celular o diálogo ocupa a tela e o botão de confirmar fica sempre visível', async ({
  page,
}, testInfo) => {
  const { lesson, stage, assets } = target!;
  const viewport = { width: 390, height: 844 };
  await page.setViewportSize(viewport);

  await page.goto(`/adm/estudio/licoes/${lesson.id}?stage=${stage.type}`);
  const trigger = page
    .getByTestId('ai-story-visual-regenerate-button')
    .or(page.getByTestId('ai-lesson-regenerate-images-button'));
  await expect(trigger).toHaveCount(1);
  await trigger.click();

  const dialog = page.getByTestId('ai-lesson-image-regeneration-dialog');
  const paper = dialog.getByTestId('ai-lesson-image-regeneration-paper');
  await expect(paper).toBeVisible();
  const box = await paper.boundingBox();
  expect(box?.width).toBe(viewport.width);
  expect(box?.height).toBe(viewport.height);

  // Nada estoura para os lados, e cada miniatura é um alvo de toque confortável.
  const overflow = await paper.evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const assetId = String(assets.at(-1)?.id);
  const targetOption = dialog.getByTestId(`ai-lesson-image-regeneration-option-${assetId}`);
  const option = await targetOption.boundingBox();
  expect(option?.width ?? 0).toBeGreaterThanOrEqual(140);

  await targetOption.click();
  const confirm = page.getByTestId('ai-lesson-image-regeneration-confirm');
  await expect(confirm).toHaveText('Regerar 1 imagem');
  await expect(confirm).toBeInViewport({ ratio: 1 });
  expect((await confirm.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  await page.evaluate(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
  await page.screenshot({
    path: testInfo.outputPath('studio-regeneracao-mobile.png'),
    fullPage: true,
    animations: 'disabled',
  });

  await dialog.getByTestId('ai-lesson-image-regeneration-close').click();
  await expect(dialog).toBeHidden();
});
