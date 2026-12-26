import { execFileSync } from 'node:child_process';
import { expect, request, test, type Browser, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { ApiClient, uniqueSuffix } from '../support/api';
import { API_URL, APP_URL } from '../support/env';
import { assertLocalApi } from '../support/emailFlags';
import {
  FEED_COMMENT_TEST_MEDIA,
  FEED_COMMENT_TEST_PASSWORD,
  publishTestSection,
  type FeedCommentTestSection,
  type FeedCommentTestUser,
} from '../support/feedPhotoComments';
import {
  PhotoCommentStatus,
  type OwnPhotoCommentResponse,
} from '../../src/features/feed-photo-comments/types';
import type {
  NotificationsPageDto,
  NotificationSummaryDto,
} from '../../src/features/notifications/types';
import { UserRole } from '../../src/types/shared';

/**
 * Página `/notificacoes` e sininho para os três perfis (admin, coordenador e
 * professor), com a API real: cada perfil recebe avisos de reprovação criados
 * pela moderação — mais de uma página, para cobrir a paginação do backend.
 *
 * As flags da central são ligadas para todos os perfis e restauradas ao final.
 */

interface FlagState {
  key: string;
  enabled: boolean;
  targetRoles: UserRole[];
}

const FLAGS = ['notification_center_v2', 'notification_sound', 'browser_notifications'] as const;
const ROLES = [UserRole.ADMIN, UserRole.COORDINATOR, UserRole.TEACHER] as const;
const countFor = (role: UserRole) => (role === UserRole.ADMIN ? 112 : 12);
const REASON = 'Motivo privado da moderação (perfis)';

async function login(page: Page, email: string): Promise<void> {
  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  await page.getByRole('textbox', { name: 'Email' }).fill(email);
  await page.locator('input[type="password"]').fill(FEED_COMMENT_TEST_PASSWORD);
  await page.getByRole('main').getByRole('button', { name: 'Entrar' }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

async function newContext(browser: Browser, width: number, height: number) {
  const context = await browser.newContext({
    baseURL: APP_URL,
    viewport: { width, height },
    hasTouch: width < 600,
    isMobile: width < 600,
    storageState: { cookies: [], origins: [] },
  });
  await context.route('https://accounts.google.com/**', (route) => route.abort());
  return context;
}

test.describe('Central de notificações — todos os perfis', () => {
  let admin: ApiClient;
  let section: FeedCommentTestSection;
  let original: FlagState[] = [];
  const users = new Map<UserRole, FeedCommentTestUser>();
  const clients = new Map<UserRole, ApiClient>();
  const suffix = uniqueSuffix();

  test.beforeAll(async () => {
    test.setTimeout(240_000);
    assertLocalApi();
    admin = await ApiClient.login();
    for (const key of FLAGS) {
      const flag = await admin.get<FlagState>(`/feature-flags/${key}`);
      original.push({ key, enabled: flag.enabled, targetRoles: flag.targetRoles });
      await admin.patch(`/feature-flags/${key}`, { enabled: true, targetRoles: [] });
    }
    section = await admin.postMultipart<FeedCommentTestSection>('/image-sections', {
      sectionData: JSON.stringify({
        caption: `E2E Perfis ${suffix}`,
        description: 'Fotos para validar a central por perfil.',
        mediaItems: FEED_COMMENT_TEST_MEDIA,
      }),
    });
    const setup = await request.newContext({ baseURL: API_URL });
    try {
      await publishTestSection(setup, admin.token, section);
    } finally {
      await setup.dispose();
    }

    for (const role of ROLES) {
      const user = await admin.post<FeedCommentTestUser>('/users', {
        name: `E2E Perfil ${role} ${suffix}`,
        email: `e2e.notif.${role}.${suffix}@teste.clubinhonib.com`,
        password: FEED_COMMENT_TEST_PASSWORD,
        phone: '11999990000',
        role,
        active: true,
        completed: true,
        commonUser: true,
      });
      users.set(role, user);
      const client = await ApiClient.login(user.email, FEED_COMMENT_TEST_PASSWORD);
      clients.set(role, client);
      // A moderação real cria o primeiro aviso. Apenas o histórico usa a fixture local.
      expect((await client.get<NotificationSummaryDto>('/notifications/me/summary')).total).toBe(0);
      const comment = await client.post<OwnPhotoCommentResponse>(
        `/feed-photo-comments/photos/${section.mediaItems[0].id}`,
        { text: `Comentário de ${role} ${suffix}`, requestId: randomUUID() }
      );
      await admin.patch(`/feed-photo-comments/${comment.id}/moderation`, {
        status: PhotoCommentStatus.REJECTED,
        expectedVersion: comment.version,
        reason: REASON,
      });
      execFileSync(process.execPath, [
        'e2e/support/notificationFixture.mjs',
        JSON.stringify({
          id: user.id,
          email: user.email,
          commentId: comment.id,
          count: countFor(role),
        }),
      ]);
    }
  });

  test.afterAll(async () => {
    for (const flag of original)
      await admin.patch(`/feature-flags/${flag.key}`, {
        enabled: flag.enabled,
        targetRoles: flag.targetRoles,
      });
    original = [];
    if (section) await admin.delete(`/image-sections/${section.id}`);
    for (const user of users.values()) await admin.delete(`/users/${user.id}`);
    for (const client of clients.values()) await client.dispose();
    await admin?.dispose();
  });

  test('avaliações entram agrupadas só para os outros administradores', async ({ browser }) => {
    test.setTimeout(120_000);
    const inbox = clients.get(UserRole.ADMIN)!;
    const ids: string[] = [];
    const context = await newContext(browser, 320, 680);
    try {
      for (const role of ROLES) {
        const saved = await clients.get(role)!.post<{
          id: string;
        }>('/site-feedbacks', { category: 'content', rating: 5, comment: 'Texto privado ' + suffix });
        ids.push(saved.id);
      }
      const rows = await inbox.get<NotificationsPageDto>('/notifications/me', {
        type: 'FEEDBACK_RECEIVED',
      });
      expect(rows.total).toBe(2);
      expect(rows.unreadCount).toBe(countFor(UserRole.ADMIN) + 2);
      expect(JSON.stringify(rows)).not.toContain(suffix);
      const summary = await inbox.get<NotificationSummaryDto>('/notifications/me/summary');
      expect(summary.recentUnread.filter((r) => r.silent)).toHaveLength(1);
      for (const role of [UserRole.TEACHER, UserRole.COORDINATOR]) {
        const client = clients.get(role)!;
        expect(
          (
            await client.get<NotificationsPageDto>('/notifications/me', {
              type: 'FEEDBACK_RECEIVED',
            })
          ).total
        ).toBe(0);
        expect(await client.statusOf('/notifications/me/' + rows.data[0].id)).toBe(404);
      }
      const page = await context.newPage();
      await login(page, users.get(UserRole.ADMIN)!.email);
      await page.getByTestId('nav-bar-notifications-bell').click();
      const group = page.getByTestId('notifications-group-feedback-received');
      await expect(group).toContainText('2');
      await group.scrollIntoViewIfNeeded();
      await page.screenshot({ path: test.info().outputPath('admin-group.png') });
      await group.tap();
      await expect(page.locator('[data-testid^="notifications-item-open-"]:visible')).toHaveCount(
        2
      );
      await page.getByTestId('notifications-item-open-' + rows.data[0].id).tap();
      await page.getByTestId('notifications-open-target').tap();
      await expect(page).toHaveURL(/\/adm\/feedbacks$/);
      await inbox.patch('/notifications/me/' + rows.data[0].id + '/read', {});
      expect(
        (
          await inbox.get<NotificationsPageDto>('/notifications/me', {
            type: 'FEEDBACK_RECEIVED',
            status: 'unread',
          })
        ).total
      ).toBe(1);
    } finally {
      await context.close();
      for (const id of ids) await admin.delete('/site-feedbacks/' + id);
    }
  });
  for (const role of ROLES) {
    const total = countFor(role);
    const pages = Math.ceil(total / 10);
    test.describe(`perfil ${role}`, () => {
      test('API: resumo e paginação do backend isolados por conta', async () => {
        const client = clients.get(role)!;
        const summary = await client.get<NotificationSummaryDto>('/notifications/me/summary');
        expect(summary).toMatchObject({ unreadCount: total, total: total });

        const first = await client.get<NotificationsPageDto>('/notifications/me', {
          page: 1,
          limit: 10,
        });
        expect(first).toMatchObject({ page: 1, limit: 10, total: total, pageCount: pages });
        expect(first.data).toHaveLength(10);
        const second = await client.get<NotificationsPageDto>('/notifications/me', {
          page: 2,
          limit: 10,
        });
        expect(second.data).toHaveLength(Math.min(10, total - 10));
        // Páginas não se repetem.
        const ids = new Set([...first.data, ...second.data].map((item) => item.id));
        for (let page = 3; page <= pages; page++) {
          const next = await client.get<NotificationsPageDto>('/notifications/me', {
            page,
            limit: 10,
          });
          for (const item of next.data) ids.add(item.id);
        }
        expect(ids.size).toBe(total);
        expect(summary.recentUnread).toHaveLength(10);
        // Nada de conteúdo privado na lista.
        expect(JSON.stringify(first)).not.toContain(REASON);

        // Os avisos de outro perfil não aparecem.
        for (const other of ROLES.filter((r) => r !== role)) {
          const otherFirst = await clients
            .get(other)!
            .get<NotificationsPageDto>('/notifications/me', { page: 1, limit: 50 });
          for (const item of otherFirst.data) expect(ids.has(item.id)).toBe(false);
        }
      });

      test('desktop: página com menu lateral, paginação numerada e detalhe', async ({
        browser,
      }) => {
        test.setTimeout(120_000);
        const context = await newContext(browser, 1440, 900);
        const page = await context.newPage();
        try {
          await login(page, users.get(role)!.email);
          await expect(page.getByTestId('nav-bar-notifications-bell')).toHaveAttribute(
            'aria-label',
            new RegExp(`${total} avisos não lidos`)
          );
          await page.goto('/notificacoes', { waitUntil: 'domcontentloaded' });
          await expect(page.getByTestId('notifications-page')).toBeVisible();

          if (role === UserRole.ADMIN)
            await expect(page.getByTestId('nav-bar-notifications-count')).toContainText('99+');
          // Largura: 90% da janela no desktop.
          const width = await page
            .getByTestId('notifications-page')
            .evaluate((el) => el.getBoundingClientRect().width);
          expect(Math.abs(width - 1440 * 0.9)).toBeLessThan(24);

          await expect(page.getByTestId('notifications-filter-all')).toBeVisible();
          await expect(page.getByTestId('notifications-filter-unread')).toContainText(
            String(total)
          );
          await expect(page.getByTestId('notifications-type-filters')).toBeVisible();
          await expect(page.getByTestId('notifications-page-summary')).toContainText(
            `${total} não lidas`
          );

          // Paginação do backend: sem “Carregar mais”.
          await expect(page.getByTestId('notifications-load-more')).toHaveCount(0);
          const pagination = page.getByTestId('notifications-pagination');
          await expect(pagination).toContainText(`Página 1 de ${pages} ·`);
          await expect(page.locator('[data-testid^="notifications-item-open-"]')).toHaveCount(10);
          await pagination.getByRole('button', { name: 'Ir para a página 2' }).click();
          await expect(pagination).toContainText(`Página 2 de ${pages} ·`);
          await expect(page.locator('[data-testid^="notifications-item-open-"]')).toHaveCount(
            Math.min(10, total - 10)
          );

          // Filtro volta para a página 1.
          await page.getByTestId('notifications-filter-unread').click();
          await expect(pagination).toContainText(`Página 1 de ${pages} ·`);

          // Detalhe pela URL, com o motivo privado; voltar preserva a lista.
          await page.locator('[data-testid^="notifications-item-open-"]').first().click();
          await expect(page).toHaveURL(/notification=/);
          await expect(page.getByTestId('notifications-detail-reason')).toContainText(REASON);
          await page.getByTestId('notifications-detail-back').click();
          await expect(page).not.toHaveURL(/notification=/);
          await expect(pagination).toBeVisible();
        } finally {
          await context.close();
        }
      });

      test('celular: chips de filtro, largura de 98% e paginação', async ({ browser }) => {
        test.setTimeout(120_000);
        const context = await newContext(browser, 390, 844);
        const page = await context.newPage();
        try {
          await login(page, users.get(role)!.email);
          await page.goto('/notificacoes', { waitUntil: 'domcontentloaded' });
          await expect(page.getByTestId('notifications-page')).toBeVisible();
          const width = await page
            .getByTestId('notifications-page')
            .evaluate((el) => el.getBoundingClientRect().width);
          expect(Math.abs(width - 390 * 0.98)).toBeLessThan(12);
          // Menu lateral some; chips aparecem.
          await expect(page.getByTestId('notifications-filter-all')).toBeHidden();
          await expect(page.getByTestId('notifications-filter-unread-mobile')).toContainText(
            String(total)
          );
          await expect(page.getByTestId('notifications-pagination')).toContainText(
            `Página 1 de ${pages} ·`
          );
          for (const width of [390, 320]) {
            await page.setViewportSize({ width, height: width === 320 ? 640 : 844 });
            for (const name of [
              'notifications-center',
              'notifications-body',
              'notifications-list',
              'notifications-pagination',
            ]) {
              const excess = await page
                .getByTestId(name)
                .evaluate((el) => el.scrollWidth - el.clientWidth);
              expect(excess, name).toBeLessThanOrEqual(1);
            }
            const targets = page.locator(
              '[data-testid^="notifications-filter-"][data-testid$="-mobile"],[data-testid="notifications-pagination"] button'
            );
            expect(await targets.count()).toBeGreaterThanOrEqual(7);
            for (const target of await targets.all()) {
              const rect = await target.boundingBox();
              expect(rect?.width).toBeGreaterThanOrEqual(44);
              expect(rect?.height).toBeGreaterThanOrEqual(44);
            }
            await page.screenshot({ path: test.info().outputPath(role + '-' + width + '.png') });
            await page.getByTestId('notifications-pagination').scrollIntoViewIfNeeded();
            await page.screenshot({
              path: test.info().outputPath(role + '-pages-' + width + '.png'),
            });
            await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
          }
          const pagination = page.getByTestId('notifications-pagination');
          await pagination.getByRole('button', { name: 'Ir para a página 2', exact: true }).tap();
          await expect(pagination).toContainText(`Página 2 de ${pages} ·`);
          await page.getByTestId('notifications-filter-unread-mobile').tap();
          await expect(pagination).toContainText(`Página 1 de ${pages} ·`);
        } finally {
          await context.close();
        }
      });

      test('leitura em lote zera só os avisos da própria conta', async ({ browser }) => {
        test.setTimeout(120_000);
        const context = await newContext(browser, 1440, 900);
        const page = await context.newPage();
        try {
          await login(page, users.get(role)!.email);
          await page.goto('/notificacoes', { waitUntil: 'domcontentloaded' });
          const others = new Map<ApiClient, number>();
          for (const [other, client] of clients) {
            if (other !== role)
              others.set(
                client,
                (await client.get<NotificationSummaryDto>('/notifications/me/summary')).unreadCount
              );
          }
          // Mistura de lidos e não lidos antes de confirmar a leitura em lote.
          await page.locator('[data-testid^="notifications-item-open-"]').first().click();
          await page.getByTestId('notifications-detail-read').click();
          await expect(page.getByTestId('notifications-filter-unread')).toContainText(
            String(total - 1)
          );
          await page.getByTestId('notifications-mark-all').click();
          await page.getByTestId('notifications-mark-all-submit').click();
          await expect(page.getByTestId('notifications-mark-all-result')).toBeVisible();
          await expect
            .poll(
              async () =>
                (await clients.get(role)!.get<NotificationSummaryDto>('/notifications/me/summary'))
                  .unreadCount
            )
            .toBe(0);
          for (const [client, before] of others) {
            expect(
              (await client.get<NotificationSummaryDto>('/notifications/me/summary')).unreadCount
            ).toBe(before);
          }
          await page.getByTestId('notifications-filter-unread').click();
          await expect(page.getByTestId('notifications-empty')).toBeVisible();
        } finally {
          await context.close();
        }
      });
    });
  }
});
