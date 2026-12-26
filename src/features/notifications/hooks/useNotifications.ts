import { useQuery } from '@tanstack/react-query';
import { fetchNotifications } from '../api';
import { NOTIFICATIONS_PAGE_SIZE } from '../constants';
import { notificationKeys } from '../queryKeys';
import type { NotificationStatusFilter, NotificationType } from '../types';
import { notificationRetry, notificationRetryDelay } from './queryOptions';

/**
 * Histórico paginado no backend (`page`/`limit`): só a página pedida trafega.
 * Sem scroll infinito — a troca de página mantém a anterior na tela até a
 * nova chegar, evitando “pulo” da lista.
 */
export function useNotifications(
  userId: string | null,
  status: NotificationStatusFilter,
  enabled: boolean,
  type: NotificationType | null = null,
  page = 1
) {
  const query = useQuery({
    queryKey: notificationKeys.list(userId ?? '', status, type, page),
    enabled: enabled && Boolean(userId),
    queryFn: ({ signal }) =>
      fetchNotifications(
        {
          page,
          limit: NOTIFICATIONS_PAGE_SIZE,
          status,
          ...(type ? { type } : {}),
        },
        signal
      ),
    placeholderData: (previous, query) => (query?.queryKey[1] === userId ? previous : undefined),
    refetchOnWindowFocus: true,
    retry: notificationRetry,
    retryDelay: notificationRetryDelay,
  });
  return {
    query,
    items: query.data?.data ?? [],
    page: query.data?.page ?? page,
    pageCount: query.data?.pageCount ?? 0,
    total: query.data?.total ?? 0,
  };
}
