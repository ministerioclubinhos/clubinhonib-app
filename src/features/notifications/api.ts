import api from '@/config/axiosConfig';
import { EMAIL_PREFERENCES_ENDPOINT, NOTIFICATIONS_ENDPOINT } from './constants';
import type {
  MyEmailPreferencesDto,
  UpdateMyEmailPreferencesDto,
  NotificationDetailDto,
  NotificationItemDto,
  NotificationsListQuery,
  NotificationsPageDto,
  NotificationsReadAllDto,
  NotificationSummaryDto,
} from './types';

/*
 * A central mostra os próprios erros (estado de erro e "Tentar novamente");
 * o polling não pode gerar um toast global a cada 30 segundos. Sessão expirada
 * continua passando pelo refresh único do cliente Axios.
 */

export async function fetchNotificationSummary(
  signal?: AbortSignal
): Promise<NotificationSummaryDto> {
  const { data } = await api.get<NotificationSummaryDto>(`${NOTIFICATIONS_ENDPOINT}/summary`, {
    signal,
    skipGlobalError: true,
  });
  return data;
}

export async function fetchNotifications(
  params: NotificationsListQuery,
  signal?: AbortSignal
): Promise<NotificationsPageDto> {
  const { data } = await api.get<NotificationsPageDto>(NOTIFICATIONS_ENDPOINT, {
    params,
    signal,
    skipGlobalError: true,
  });
  return data;
}

export async function fetchNotificationDetail(
  id: string,
  signal?: AbortSignal
): Promise<NotificationDetailDto> {
  const { data } = await api.get<NotificationDetailDto>(`${NOTIFICATIONS_ENDPOINT}/${id}`, {
    signal,
    skipGlobalError: true,
  });
  return data;
}

export async function markNotificationRead(id: string): Promise<NotificationItemDto> {
  const { data } = await api.patch<NotificationItemDto>(
    `${NOTIFICATIONS_ENDPOINT}/${id}/read`,
    undefined,
    { skipGlobalError: true }
  );
  return data;
}

export async function markAllNotificationsRead(): Promise<NotificationsReadAllDto> {
  const { data } = await api.patch<NotificationsReadAllDto>(
    `${NOTIFICATIONS_ENDPOINT}/read-all`,
    undefined,
    { skipGlobalError: true }
  );
  return data;
}

export async function fetchMyEmailPreferences(
  signal?: AbortSignal
): Promise<MyEmailPreferencesDto> {
  const { data } = await api.get<MyEmailPreferencesDto>(EMAIL_PREFERENCES_ENDPOINT, {
    signal,
    skipGlobalError: true,
  });
  return data;
}

export async function updateMyEmailPreferences(
  input: UpdateMyEmailPreferencesDto
): Promise<MyEmailPreferencesDto> {
  const { data } = await api.put<MyEmailPreferencesDto>(EMAIL_PREFERENCES_ENDPOINT, input, {
    skipGlobalError: true,
  });
  return data;
}

const pushUrl = NOTIFICATIONS_ENDPOINT + '/push';
export async function getPushKey(signal: AbortSignal) {
  const { data } = await api.get<{ publicKey: string | null }>(pushUrl + '/config', {
    timeout: 10000,
    signal,
    skipGlobalError: true,
  });
  return data.publicKey;
}
export async function registerPush(
  owner: string,
  applicationKey: string,
  subscription: PushSubscription
) {
  const { endpoint, keys } = subscription.toJSON();
  const { data } = await api.put<{ id: string; expiresAt: string }>(
    pushUrl,
    {
      owner,
      applicationKey,
      endpoint,
      auth: keys?.auth,
      p256dh: keys?.p256dh,
      expirationTime: subscription.expirationTime,
    },
    { skipGlobalError: true, timeout: 10000 }
  );
  return { id: data.id, expires: Date.parse(data.expiresAt), owner };
}
export async function removePush(id: string, token?: string) {
  await api.delete(pushUrl + '/' + encodeURIComponent(id), {
    skipGlobalError: true,
    skipAuthRefresh: true,
    timeout: 5000,
    headers: token ? { Authorization: 'Bearer ' + token } : undefined,
  });
}
