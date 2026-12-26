import { NativeSelect } from '@mui/material';
import { NOTIFICATIONS_TOUCH_TARGET } from '../constants';
import type { NotificationPageSidebarProps } from './types';
import { getNotificationTypeMeta } from './notificationTypeMeta';
export function NotificationCategorySelect({
  groups,
  typeFilter,
  onTypeFilter,
}: Pick<NotificationPageSidebarProps, 'groups' | 'typeFilter' | 'onTypeFilter'>) {
  return (
    <NativeSelect
      data-testid="notifications-category-select"
      inputProps={{ 'aria-label': 'Categoria de avisos' }}
      fullWidth
      value={typeFilter ?? ''}
      onChange={(e) => onTypeFilter(groups.find((g) => g.type === e.target.value)?.type ?? null)}
      sx={{
        minWidth: 0,
        maxWidth: '100%',
        '& select': { minHeight: NOTIFICATIONS_TOUCH_TARGET, boxSizing: 'border-box' },
      }}
    >
      <option value="">Todas as categorias</option>
      {groups.map((g) => (
        <option key={g.type} value={g.type}>
          {getNotificationTypeMeta(g.type).label} · {g.unreadCount} não lidas
        </option>
      ))}
    </NativeSelect>
  );
}
