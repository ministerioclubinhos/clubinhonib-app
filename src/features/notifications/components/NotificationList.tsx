import { useEffect, useState } from 'react';
import type { SxProps, Theme } from '@mui/material';
import { Alert, Box, Button, ButtonBase, Pagination, Skeleton, Typography } from '@mui/material';
import AssignmentLateOutlinedIcon from '@mui/icons-material/AssignmentLateOutlined';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import WifiOffIcon from '@mui/icons-material/WifiOff';
import {
  NOTIFICATION_COPY,
  NOTIFICATIONS_NOW_TICK_MS,
  NOTIFICATIONS_SKELETON_ROWS,
  NOTIFICATIONS_TOUCH_TARGET,
} from '../constants';
import { NotificationCenterFilter } from '../types';
import { groupByDay } from '../utils';
import { NotificationItem } from './NotificationItem';
import type { NotificationListProps } from './types';

function emptyCopy(filter: NotificationCenterFilter): string {
  if (filter === NotificationCenterFilter.UNREAD) return NOTIFICATION_COPY.emptyUnread;
  if (filter === NotificationCenterFilter.PENDING) return NOTIFICATION_COPY.emptyPending;
  return NOTIFICATION_COPY.emptyAll;
}

const sectionTitleSx = {
  px: 2,
  pt: 1.5,
  pb: 0.5,
  fontSize: '0.75rem',
  fontWeight: 700,
  letterSpacing: 0.5,
  textTransform: 'uppercase',
  color: 'text.secondary',
} as const;

export function NotificationList(props: NotificationListProps) {
  const {
    idSuffix,
    filter,
    pendingItems,
    items,
    showNotices,
    loading,
    error,
    fetching,
    offline,
    page,
    pageCount,
    total,
    spacious = false,
  } = props;
  const titleSx = spacious
    ? { ...sectionTitleSx, px: { xs: 2, md: 0.5 }, pt: 2.5, pb: 1 }
    : sectionTitleSx;
  // Página: cada seção é um único cartão com linhas divididas.
  const ulSx: SxProps<Theme> = spacious
    ? {
        m: 0,
        p: 0,
        mx: { xs: 1.5, md: 0 },
        border: 1,
        borderColor: 'divider',
        borderRadius: 3,
        overflow: 'hidden',
        bgcolor: 'background.paper',
        '& > li:last-of-type > *': { borderBottom: 0 },
      }
    : { m: 0, p: 0 };
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), NOTIFICATIONS_NOW_TICK_MS);
    return () => window.clearInterval(timer);
  }, []);
  const groups = spacious ? groupByDay(items, now) : [{ label: '', items }];

  const showPending = filter !== NotificationCenterFilter.UNREAD && pendingItems.length > 0;
  const noticesVisible = filter !== NotificationCenterFilter.PENDING && showNotices;
  // Sem avisos, a seção some inteira: nada de título "Avisos" sobre um vazio.
  const noticesHaveContent = loading || error || items.length > 0;
  const isEmpty =
    !props.hasGroups &&
    !showPending &&
    (filter === NotificationCenterFilter.PENDING ||
      !noticesVisible ||
      (!loading && !error && items.length === 0));

  return (
    <Box data-testid="notifications-list">
      {offline && (
        <Alert
          data-testid="notifications-offline"
          severity="info"
          icon={<WifiOffIcon fontSize="small" />}
          sx={{ m: 1.5 }}
        >
          {NOTIFICATION_COPY.offline}
        </Alert>
      )}

      {showPending && (
        <Box component="section" aria-labelledby={`notifications-pending-title-${idSuffix}`}>
          <Typography id={`notifications-pending-title-${idSuffix}`} component="h3" sx={titleSx}>
            {NOTIFICATION_COPY.pendingSection}
          </Typography>
          <Box component="ul" sx={ulSx}>
            {pendingItems.map((item) => (
              <Box component="li" key={item.id} sx={{ listStyle: 'none' }}>
                <ButtonBase
                  data-testid={`notifications-pending-${item.id}`}
                  onClick={() => props.onResolvePending(item)}
                  sx={{
                    width: '100%',
                    minHeight: NOTIFICATIONS_TOUCH_TARGET,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.5,
                    px: spacious ? 2.5 : 2,
                    py: spacious ? 1.75 : 1.25,
                    textAlign: 'left',
                    ...(spacious
                      ? {
                          borderBottom: 1,
                          borderColor: 'divider',
                          '&:hover': { bgcolor: 'rgba(237, 108, 2, 0.06)' },
                        }
                      : {
                          borderBottom: 1,
                          borderColor: 'divider',
                          '&:hover': { bgcolor: 'action.hover' },
                        }),
                    '&.Mui-focusVisible': {
                      outline: '2px solid',
                      outlineColor: 'primary.main',
                      outlineOffset: -2,
                    },
                  }}
                >
                  <AssignmentLateOutlinedIcon aria-hidden color={spacious ? 'warning' : 'action'} />
                  <Typography variant="body2" sx={{ flex: 1, overflowWrap: 'anywhere' }}>
                    {item.message}
                  </Typography>
                  <ChevronRightIcon aria-hidden color="action" />
                </ButtonBase>
              </Box>
            ))}
          </Box>
        </Box>
      )}

      {noticesVisible && noticesHaveContent && (
        <Box
          component="section"
          aria-labelledby={
            showPending || items.length > 0 ? `notifications-notices-title-${idSuffix}` : undefined
          }
        >
          {(showPending || items.length > 0) && !spacious && (
            <Typography id={`notifications-notices-title-${idSuffix}`} component="h3" sx={titleSx}>
              {NOTIFICATION_COPY.noticesSection}
            </Typography>
          )}
          {loading && (
            <Box
              data-testid="notifications-loading"
              role="status"
              aria-label={NOTIFICATION_COPY.loading}
            >
              {Array.from({ length: NOTIFICATIONS_SKELETON_ROWS }, (_, index) => (
                <Box key={index} sx={{ px: 2, py: 1.5 }}>
                  <Skeleton width="70%" />
                  <Skeleton width="90%" />
                </Box>
              ))}
            </Box>
          )}
          {error && (
            <Box data-testid="notifications-error" sx={{ px: 2, py: 1.5 }}>
              <Typography role="alert" variant="body2">
                {NOTIFICATION_COPY.error}
              </Typography>
              <Button
                data-testid="notifications-retry"
                disabled={fetching}
                onClick={props.onRetry}
                sx={{ minHeight: NOTIFICATIONS_TOUCH_TARGET, mt: 0.5 }}
              >
                {NOTIFICATION_COPY.retry}
              </Button>
            </Box>
          )}
          {items.length > 0 &&
            groups.map((group) => (
              <Box key={group.label || 'all'} sx={{ mb: spacious ? 1 : 0 }}>
                {spacious && (
                  <Typography
                    component="h4"
                    sx={{
                      ...titleSx,
                      pt: 1.5,
                      fontSize: '0.8rem',
                      textTransform: 'none',
                      letterSpacing: 0,
                    }}
                  >
                    {group.label}
                  </Typography>
                )}
                <Box component="ul" sx={ulSx}>
                  {group.items.map((item) => (
                    <NotificationItem
                      key={item.id}
                      item={item}
                      now={now}
                      onOpen={props.onOpen}
                      spacious={spacious}
                    />
                  ))}
                </Box>
              </Box>
            ))}
          {pageCount > 1 && (
            <Box
              data-testid="notifications-pagination"
              sx={{
                display: 'flex',
                flexDirection: spacious ? { xs: 'column', sm: 'row' } : 'column',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1,
                px: { xs: 0.5, sm: spacious ? 0.5 : 1.5 },
                py: 1.5,
              }}
            >
              <Typography variant="caption" color="text.secondary">
                {`Página ${page} de ${pageCount} · ${total} aviso${total === 1 ? '' : 's'}`}
              </Typography>
              <Pagination
                page={page}
                count={pageCount}
                onChange={(_, next) => props.onPageChange(next)}
                color="primary"
                sx={{
                  maxWidth: '100%',
                  '& .MuiPagination-ul': { justifyContent: 'center' },
                  '& .MuiPaginationItem-ellipsis': { minWidth: 16, m: 0 },
                  '& button.MuiPaginationItem-root': {
                    minWidth: NOTIFICATIONS_TOUCH_TARGET,
                    minHeight: NOTIFICATIONS_TOUCH_TARGET,
                    m: 0,
                  },
                  ...(spacious && {
                    '& .MuiPaginationItem-root.Mui-selected': {
                      bgcolor: 'success.main !important',
                      color: 'common.white',
                    },
                  }),
                }}
                shape="rounded"
                size={spacious ? 'medium' : 'small'}
                siblingCount={0}
                disabled={fetching}
                getItemAriaLabel={(type, value) =>
                  type === 'page'
                    ? `Ir para a página ${value}`
                    : type === 'next'
                      ? 'Próxima página'
                      : type === 'previous'
                        ? 'Página anterior'
                        : type === 'first'
                          ? 'Primeira página'
                          : 'Última página'
                }
              />
            </Box>
          )}
        </Box>
      )}

      {isEmpty && (
        <Typography
          data-testid="notifications-empty"
          role="status"
          sx={{ p: spacious ? 6 : 3, textAlign: 'center', color: 'text.secondary' }}
        >
          {emptyCopy(filter)}
        </Typography>
      )}
    </Box>
  );
}
