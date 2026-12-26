import { Box, ButtonBase, Chip, Stack, Typography } from '@mui/material';
import AssignmentLateOutlinedIcon from '@mui/icons-material/AssignmentLateOutlined';
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined';
import MarkEmailUnreadOutlinedIcon from '@mui/icons-material/MarkEmailUnreadOutlined';
import type { SvgIconComponent } from '@mui/icons-material';
import {
  NOTIFICATIONS_TOUCH_TARGET,
  NOTIFICATION_FILTER_LABELS,
  NOTIFICATION_FILTERS,
} from '../constants';
import { NotificationCenterFilter, type NotificationType } from '../types';
import { NotificationCategorySelect } from './NotificationCategorySelect';
import { getNotificationTypeMeta } from './notificationTypeMeta';
import type { NotificationPageSidebarProps } from './types';

const FILTER_ICONS: Record<NotificationCenterFilter, SvgIconComponent> = {
  [NotificationCenterFilter.ALL]: InboxOutlinedIcon,
  [NotificationCenterFilter.UNREAD]: MarkEmailUnreadOutlinedIcon,
  [NotificationCenterFilter.PENDING]: AssignmentLateOutlinedIcon,
};

const groupTitleSx = {
  px: 1.5,
  mb: 0.5,
  fontSize: '0.72rem',
  fontWeight: 700,
  letterSpacing: 0.6,
  textTransform: 'uppercase',
  color: 'text.secondary',
} as const;

function NavRow(props: {
  testId: string;
  label: string;
  Icon: SvgIconComponent;
  active: boolean;
  count?: number;
  onClick: () => void;
}) {
  const { Icon, active } = props;
  return (
    <ButtonBase
      data-testid={props.testId}
      aria-pressed={active}
      onClick={props.onClick}
      sx={{
        width: '100%',
        minHeight: NOTIFICATIONS_TOUCH_TARGET,
        justifyContent: 'flex-start',
        gap: 1.25,
        px: 1.5,
        py: 1.1,
        borderRadius: 2,
        fontWeight: active ? 700 : 500,
        fontSize: '0.92rem',
        color: active ? 'success.dark' : 'text.primary',
        bgcolor: active ? 'rgba(46, 125, 50, 0.1)' : 'transparent',
        '&:hover': { bgcolor: active ? 'rgba(46, 125, 50, 0.14)' : 'action.hover' },
        '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
      }}
    >
      <Icon fontSize="small" sx={{ color: active ? 'success.main' : 'text.secondary' }} />
      <Box component="span" sx={{ flex: 1, textAlign: 'left' }}>
        {props.label}
      </Box>
      {props.count !== undefined && props.count > 0 && (
        <Box
          component="span"
          sx={{
            minWidth: 24,
            px: 0.75,
            borderRadius: 3,
            fontSize: '0.75rem',
            fontWeight: 700,
            textAlign: 'center',
            bgcolor: active ? 'success.main' : 'grey.200',
            color: active ? 'common.white' : 'text.secondary',
          }}
        >
          {props.count}
        </Box>
      )}
    </ButtonBase>
  );
}

/**
 * Navegação lateral da página `/notificacoes`: estado (todas/não lidas/
 * pendências) e categorias. As categorias vêm do registro de tipos, então um
 * tipo novo aparece aqui sem mexer na página. No celular vira faixa de chips.
 */
export function NotificationPageSidebar({
  filter,
  onFilter,
  groups,
  typeFilter,
  onTypeFilter,
  unreadCount,
  pendingCount,
}: NotificationPageSidebarProps) {
  const counts: Record<NotificationCenterFilter, number | undefined> = {
    [NotificationCenterFilter.ALL]: undefined,
    [NotificationCenterFilter.UNREAD]: unreadCount,
    [NotificationCenterFilter.PENDING]: pendingCount,
  };
  const typesDisabled = filter === NotificationCenterFilter.PENDING;
  const pickType = (type: NotificationType | null) => onTypeFilter(type);

  return (
    <Box component="nav" aria-label="Filtrar notificações" data-testid="notifications-filters">
      {/* Desktop: lista vertical fixa ao rolar. */}
      <Box
        sx={{
          display: { xs: 'none', md: 'block' },
          position: 'sticky',
          top: 96,
          maxHeight: 'calc(100dvh - 112px)',
          overflowY: 'auto',
        }}
      >
        <Typography component="h2" sx={groupTitleSx}>
          Mostrar
        </Typography>
        <Stack spacing={0.25} sx={{ mb: 3 }}>
          {NOTIFICATION_FILTERS.map((option) => (
            <NavRow
              key={option}
              testId={`notifications-filter-${option}`}
              label={NOTIFICATION_FILTER_LABELS[option]}
              Icon={FILTER_ICONS[option]}
              active={filter === option}
              count={counts[option]}
              onClick={() => onFilter(option)}
            />
          ))}
        </Stack>
        <Box
          sx={{ opacity: typesDisabled ? 0.45 : 1, pointerEvents: typesDisabled ? 'none' : 'auto' }}
        >
          <Typography component="h2" sx={groupTitleSx}>
            Categorias
          </Typography>
          <Stack spacing={0.25} data-testid="notifications-type-filters">
            <NavRow
              testId="notifications-type-filter-all"
              label="Todas as categorias"
              Icon={InboxOutlinedIcon}
              active={typeFilter === null}
              onClick={() => pickType(null)}
            />
            {groups.map(({ type, unreadCount: unread }) => {
              const meta = getNotificationTypeMeta(type);
              return (
                <NavRow
                  key={type}
                  testId={`notifications-type-filter-${type}`}
                  label={meta.label}
                  count={unread}
                  Icon={meta.Icon}
                  active={typeFilter === type}
                  onClick={() => pickType(typeFilter === type ? null : type)}
                />
              );
            })}
          </Stack>
        </Box>
      </Box>

      {/* Celular: filtros com quebra de linha. */}
      <Stack
        direction="row"
        spacing={1}
        useFlexGap
        sx={{
          display: { xs: 'flex', md: 'none' },
          flexWrap: 'wrap',

          '& .MuiChip-root': { minHeight: NOTIFICATIONS_TOUCH_TARGET },
          px: 2,
          py: 1.5,
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        {NOTIFICATION_FILTERS.map((option) => {
          const active = filter === option;
          const count = counts[option];
          return (
            <Chip
              key={option}
              data-testid={`notifications-filter-${option}-mobile`}
              label={
                count
                  ? `${NOTIFICATION_FILTER_LABELS[option]} · ${count}`
                  : NOTIFICATION_FILTER_LABELS[option]
              }
              aria-pressed={active}
              clickable
              color={active ? 'success' : 'default'}
              variant={active ? 'filled' : 'outlined'}
              onClick={() => onFilter(option)}
              sx={{ fontWeight: 600, flexShrink: 0 }}
            />
          );
        })}
        {!typesDisabled && (groups.length > 1 || typeFilter) && (
          <NotificationCategorySelect
            groups={groups}
            typeFilter={typeFilter}
            onTypeFilter={onTypeFilter}
          />
        )}
      </Stack>
    </Box>
  );
}
