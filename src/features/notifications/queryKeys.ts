import type { NotificationStatusFilter, NotificationType } from './types';

/** Toda chave começa pela conta: respostas de contas diferentes nunca se misturam. */
export const notificationKeys = {
  all: ['notifications'] as const,
  user: (userId: string) => ['notifications', userId] as const,
  summary: (userId: string) => ['notifications', userId, 'summary'] as const,
  lists: (userId: string) => ['notifications', userId, 'list'] as const,
  list: (
    userId: string,
    status: NotificationStatusFilter,
    type: NotificationType | null = null,
    page = 1
  ) => ['notifications', userId, 'list', status, type ?? 'all', page] as const,
  details: (userId: string) => ['notifications', userId, 'detail'] as const,
  detail: (userId: string, id: string) => ['notifications', userId, 'detail', id] as const,
  emailPreferences: (userId: string) => ['notifications', userId, 'email-preferences'] as const,
};
