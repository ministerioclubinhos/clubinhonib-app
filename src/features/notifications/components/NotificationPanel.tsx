import { NotificationCategorySelect } from './NotificationCategorySelect';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Chip,
  Stack,
  IconButton,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CloseIcon from '@mui/icons-material/Close';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import { extractErrorMessage, getHttpStatus } from '@/utils/apiError';
import {
  NOTIFICATIONS_PREVIEW_LIMIT,
  NOTIFICATION_COPY,
  NOTIFICATION_FILTER_LABELS,
  NOTIFICATION_FILTERS,
  NOTIFICATION_FILTER_STATUS,
  NOTIFICATIONS_ROUTE,
  NOTIFICATIONS_TOUCH_TARGET,
} from '../constants';
import { useNotificationDetail } from '../hooks/useNotificationDetail';
import { useNotificationMutations } from '../hooks/useNotificationMutations';
import { useNotifications } from '../hooks/useNotifications';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import {
  NotificationCenterFilter,
  NotificationCenterView,
  NotificationPanelVariant,
  NotificationStatusFilter,
  NotificationType,
} from '../types';
import { isNotificationId, isTerminalStatus } from '../utils';
import { useNotificationCenter } from './NotificationContext';
import { NotificationDetail } from './NotificationDetail';
import { NotificationList } from './NotificationList';
import { NotificationSettings } from './NotificationSettings';
import { NotificationPageSidebar } from './NotificationPageSidebar';
import { getNotificationTypeMeta } from './notificationTypeMeta';
import type { NotificationPanelProps } from './types';

/**
 * Conteúdo único da central, usado no painel do desktop, na tela cheia do
 * celular e na página `/notificacoes`. A lista continua montada (oculta)
 * durante o detalhe, preservando filtro e rolagem ao voltar.
 */
export function NotificationPanel({
  variant,
  onClose,
  selectedId,
  onSelect,
}: NotificationPanelProps) {
  const center = useNotificationCenter();
  const navigate = useNavigate();
  const online = useOnlineStatus();
  const [filter, setFilter] = useState(NotificationCenterFilter.ALL);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [typeFilter, setTypeFilter] = useState<NotificationType | null>(null);
  const [page, setPage] = useState(1);
  // Trocar filtro ou categoria volta para a primeira página.
  useEffect(() => setPage(1), [filter, typeFilter]);
  const [localId, setLocalId] = useState<string | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);
  const [bulkMessage, setBulkMessage] = useState<string | null>(null);
  const lastOpened = useRef<string | null>(null);
  const root = useRef<HTMLDivElement>(null);

  const currentId = selectedId !== undefined ? selectedId : localId;
  const select = (id: string | null) => (onSelect ? onSelect(id) : setLocalId(id));
  const view = currentId
    ? NotificationCenterView.DETAIL
    : settingsOpen
      ? NotificationCenterView.SETTINGS
      : NotificationCenterView.LIST;

  const status =
    filter === NotificationCenterFilter.PENDING
      ? NotificationStatusFilter.ALL
      : NOTIFICATION_FILTER_STATUS[filter];
  const {
    query,
    items,
    pageCount,
    total: noticesTotal,
  } = useNotifications(
    center.userId,
    status,
    center.historyEnabled && filter !== NotificationCenterFilter.PENDING,
    typeFilter,
    page
  );
  // A página atual pode sumir (ex.: último item lido no filtro “Não lidas”).
  useEffect(() => {
    if (pageCount > 0 && page > pageCount) setPage(pageCount);
  }, [page, pageCount]);
  const groups = query.data?.groups ?? [];
  const showTypeFilter =
    (groups.length > 1 || !!typeFilter) && filter !== NotificationCenterFilter.PENDING;
  const detail = useNotificationDetail(center.userId, currentId, center.historyEnabled);
  const { markRead, markAllRead } = useNotificationMutations(center.userId);

  const detailStatus = getHttpStatus(detail.error);
  const detailUnavailable =
    Boolean(currentId) &&
    (!isNotificationId(currentId) ||
      !center.historyEnabled ||
      (detail.isError && isTerminalStatus(detailStatus)));

  // O foco nunca fica solto quando um bloco some: sem ele, Escape e Tab
  // deixam de funcionar dentro do painel.
  const focusTitle = () =>
    root.current?.querySelector<HTMLElement>(`#notifications-center-title-${variant}`)?.focus();

  // Foco: ação "Voltar" ao abrir o detalhe; item de origem ao voltar (ou o
  // título, se o item saiu da lista filtrada).
  useEffect(() => {
    if (view === NotificationCenterView.DETAIL) {
      root.current
        ?.querySelector<HTMLElement>('[data-testid="notifications-detail-back"]')
        ?.focus();
      return;
    }
    if (view !== NotificationCenterView.LIST || !lastOpened.current) return;
    const origin = root.current?.querySelector<HTMLElement>(
      `[data-testid="notifications-item-open-${lastOpened.current}"]`
    );
    if (origin) origin.focus();
    else focusTitle();
  }, [view, detail.data, items]);

  const openItem = (id: string) => {
    lastOpened.current = id;
    markRead.reset();
    select(id);
  };
  const back = () => {
    markRead.reset();
    if (currentId) select(null);
    else setSettingsOpen(false);
  };
  const currentIdRef = useRef(currentId);
  currentIdRef.current = currentId;
  const read = (id: string) => {
    // Se a pessoa voltou e abriu outro aviso enquanto salvava, não fecha o novo.
    markRead.mutate(id, {
      onSuccess: () => {
        if (currentIdRef.current === id) select(null);
      },
    });
  };
  const readAll = () => {
    setBulkMessage(null);
    markAllRead.mutate(undefined, {
      onSuccess: () => {
        setConfirmAll(false);
        setBulkMessage(NOTIFICATION_COPY.markAllDone);
        focusTitle();
      },
      onError: () => {
        setConfirmAll(false);
        setBulkMessage(NOTIFICATION_COPY.markAllError);
        focusTitle();
      },
    });
  };

  const total = center.unreadCount + center.pendingItems.length;
  const isPage = variant === NotificationPanelVariant.PAGE;
  const grouped =
    !isPage && !typeFilter && filter !== NotificationCenterFilter.PENDING && !query.isError
      ? groups.filter((g) => g.unreadCount > 1 && g.type !== NotificationType.FEED_COMMENT_REJECTED)
      : [];
  const preview = items
    .filter((item) => !grouped.some((g) => g.type === item.type))
    .slice(0, NOTIFICATIONS_PREVIEW_LIMIT);

  return (
    <Box
      ref={root}
      data-testid="notifications-center"
      sx={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        // A gaveta do celular, o painel do desktop e a página crescem com o
        // conteúdo; o contêiner limita a altura e a lista rola por dentro.
        height: 'auto',
        maxHeight: '100%',
      }}
    >
      <Box
        component="header"
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 0.5,
          px: isPage ? { xs: 2, sm: 3 } : 1,
          py: isPage ? 2.5 : 0.5,
          minHeight: 56,
          borderBottom: 1,
          borderColor: 'divider',
          flexShrink: 0,
          bgcolor: 'background.paper',
        }}
      >
        {view !== NotificationCenterView.LIST && (
          <IconButton
            data-testid="notifications-back"
            aria-label={NOTIFICATION_COPY.back}
            onClick={back}
            sx={{ minWidth: NOTIFICATIONS_TOUCH_TARGET, minHeight: NOTIFICATIONS_TOUCH_TARGET }}
          >
            <ArrowBackIcon />
          </IconButton>
        )}
        <Typography
          id={`notifications-center-title-${variant}`}
          component={isPage ? 'h1' : 'h2'}
          tabIndex={-1}
          sx={{
            fontWeight: 700,
            fontSize: isPage ? { xs: '1.35rem', sm: '1.6rem' } : '1.05rem',
            color: isPage ? 'text.primary' : undefined,
            ml: view === NotificationCenterView.LIST && !isPage ? 1 : 0,
            '&:focus': { outline: 'none' },
            '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' },
          }}
        >
          {view === NotificationCenterView.SETTINGS
            ? NOTIFICATION_COPY.settings
            : NOTIFICATION_COPY.title}
        </Typography>
        {isPage && view === NotificationCenterView.LIST && (
          <Typography
            data-testid="notifications-page-summary"
            variant="body2"
            color="text.secondary"
            sx={{ ml: 1.5, display: { xs: 'none', sm: 'block' } }}
          >
            {[
              center.historyEnabled && center.unreadCount > 0
                ? `${center.unreadCount} não lida${center.unreadCount > 1 ? 's' : ''}`
                : null,
              center.pendingItems.length > 0
                ? `${center.pendingItems.length} pendência${center.pendingItems.length > 1 ? 's' : ''}`
                : null,
            ]
              .filter(Boolean)
              .join(' · ') || 'Tudo em dia'}
          </Typography>
        )}
        {view === NotificationCenterView.LIST && total > 0 && !isPage && (
          <Chip data-testid="notifications-total" size="small" color="error" label={total} />
        )}
        <Box sx={{ flex: 1 }} />
        {isPage &&
          view === NotificationCenterView.LIST &&
          center.historyEnabled &&
          center.unreadCount > 0 &&
          !confirmAll && (
            <Button
              data-testid="notifications-mark-all"
              variant="outlined"
              color="success"
              size="small"
              onClick={() => {
                setBulkMessage(null);
                setConfirmAll(true);
              }}
              sx={{
                minHeight: NOTIFICATIONS_TOUCH_TARGET,
                textTransform: 'none',
                display: { xs: 'none', sm: 'inline-flex' },
              }}
            >
              {NOTIFICATION_COPY.markAll}
            </Button>
          )}
        {view === NotificationCenterView.LIST && (
          <Tooltip title={NOTIFICATION_COPY.settings}>
            <IconButton
              data-testid="notifications-settings-open"
              aria-label={NOTIFICATION_COPY.settings}
              onClick={() => setSettingsOpen(true)}
              sx={{ minWidth: NOTIFICATIONS_TOUCH_TARGET, minHeight: NOTIFICATIONS_TOUCH_TARGET }}
            >
              <SettingsOutlinedIcon />
            </IconButton>
          </Tooltip>
        )}
        {onClose && (
          <IconButton
            data-testid="notifications-close"
            aria-label={NOTIFICATION_COPY.close}
            onClick={onClose}
            sx={{ minWidth: NOTIFICATIONS_TOUCH_TARGET, minHeight: NOTIFICATIONS_TOUCH_TARGET }}
          >
            <CloseIcon />
          </IconButton>
        )}
      </Box>

      {view === NotificationCenterView.LIST && !isPage && (
        <Box
          sx={{
            px: isPage ? { xs: 2, sm: 3 } : 1.5,
            py: isPage ? 1.5 : 1,
            borderBottom: 1,
            borderColor: 'divider',
            flexShrink: 0,
          }}
        >
          <ToggleButtonGroup
            data-testid="notifications-filters"
            exclusive
            size="small"
            value={filter}
            aria-label="Filtrar notificações"
            onChange={(_, next: NotificationCenterFilter | null) => {
              if (next) setFilter(next);
            }}
            sx={{ width: isPage ? { xs: '100%', sm: 'auto' } : '100%' }}
          >
            {NOTIFICATION_FILTERS.map((option) => (
              <ToggleButton
                key={option}
                value={option}
                data-testid={`notifications-filter-${option}`}
                sx={{
                  flex: 1,
                  minHeight: isPage ? 40 : NOTIFICATIONS_TOUCH_TARGET,
                  px: isPage ? 2.5 : undefined,
                  textTransform: 'none',
                  whiteSpace: 'nowrap',
                  fontWeight: 600,
                  '&.Mui-selected': {
                    bgcolor: 'success.main',
                    color: 'common.white',
                    '&:hover': { bgcolor: 'success.dark' },
                  },
                }}
              >
                {NOTIFICATION_FILTER_LABELS[option]}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
          {showTypeFilter && (
            <NotificationCategorySelect
              groups={groups}
              typeFilter={typeFilter}
              onTypeFilter={setTypeFilter}
            />
          )}
        </Box>
      )}

      <Box
        sx={
          isPage
            ? {
                display: 'grid',
                gridTemplateColumns: {
                  xs: 'minmax(0, 1fr)',
                  md: view === NotificationCenterView.LIST ? '240px minmax(0, 1fr)' : '1fr',
                },
                gap: { xs: 0, md: 4 },
                px: { xs: 0, md: 4 },
                py: { xs: 0, md: 3 },
                alignItems: 'start',
              }
            : { display: 'contents' }
        }
      >
        {isPage && view === NotificationCenterView.LIST && (
          <NotificationPageSidebar
            groups={groups}
            filter={filter}
            onFilter={setFilter}
            typeFilter={typeFilter}
            onTypeFilter={setTypeFilter}
            unreadCount={center.historyEnabled ? center.unreadCount : 0}
            pendingCount={center.pendingItems.length}
          />
        )}
        <Box
          data-testid="notifications-body"
          sx={{
            flex: 1,
            minWidth: 0,
            minHeight: 0,
            overflowY: isPage ? 'visible' : 'auto',
            pb:
              !isPage && view !== NotificationCenterView.LIST
                ? 'env(safe-area-inset-bottom)'
                : undefined,
            overscrollBehavior: 'contain',
            WebkitOverflowScrolling: 'touch',
          }}
        >
          {view === NotificationCenterView.LIST &&
            filter !== NotificationCenterFilter.PENDING &&
            center.summaryError &&
            !query.isError && (
              <Alert
                data-testid="notifications-summary-error"
                severity="error"
                sx={{ m: 1.5 }}
                action={
                  <Button
                    color="inherit"
                    onClick={center.refresh}
                    sx={{ minHeight: NOTIFICATIONS_TOUCH_TARGET }}
                  >
                    {NOTIFICATION_COPY.retry}
                  </Button>
                }
              >
                {NOTIFICATION_COPY.error}
              </Alert>
            )}
          <Box sx={{ display: view === NotificationCenterView.LIST ? 'block' : 'none' }}>
            {grouped.length > 0 && (
              <Stack data-testid="notifications-grouped" sx={{ px: 1.5, py: 1 }} spacing={0.75}>
                {grouped.slice(0, NOTIFICATIONS_PREVIEW_LIMIT).map((g) => (
                  <Button
                    key={g.type}
                    data-testid={'notifications-group-' + g.type.toLowerCase().replaceAll('_', '-')}
                    variant="outlined"
                    color="success"
                    sx={{
                      minHeight: NOTIFICATIONS_TOUCH_TARGET,
                      justifyContent: 'space-between',
                      textTransform: 'none',
                      textAlign: 'left',
                    }}
                    onClick={() => {
                      setTypeFilter(g.type);
                      setFilter(NotificationCenterFilter.UNREAD);
                    }}
                  >
                    {getNotificationTypeMeta(g.type).label}
                    <Box component="span" sx={{ fontWeight: 700, ml: 1 }}>
                      {g.unreadCount}
                    </Box>
                  </Button>
                ))}
              </Stack>
            )}
            <NotificationList
              hasGroups={grouped.length > 0}
              idSuffix={variant}
              filter={filter}
              pendingItems={center.pendingItems}
              items={isPage || typeFilter ? items : preview}
              showNotices={center.historyEnabled}
              loading={query.isPending && query.fetchStatus !== 'idle'}
              error={query.isError}
              fetching={query.isFetching}
              offline={!online}
              page={page}
              pageCount={isPage || typeFilter ? pageCount : 1}
              total={noticesTotal}
              onRetry={() => {
                void query.refetch();
              }}
              onPageChange={(next) => {
                setPage(next);
                root.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              onOpen={openItem}
              onResolvePending={center.resolvePending}
              spacious={isPage}
            />
          </Box>
          {view === NotificationCenterView.DETAIL && (
            <NotificationDetail
              idSuffix={variant}
              notification={detailUnavailable ? undefined : detail.data}
              loading={!detailUnavailable && detail.isPending && detail.fetchStatus !== 'idle'}
              unavailable={detailUnavailable}
              error={detail.isError}
              readPending={markRead.isPending}
              readError={
                markRead.error
                  ? extractErrorMessage(markRead.error, NOTIFICATION_COPY.readError)
                  : null
              }
              onBack={back}
              onRetry={() => {
                void detail.refetch();
              }}
              onRead={read}
            />
          )}
          {view === NotificationCenterView.SETTINGS && <NotificationSettings idSuffix={variant} />}
        </Box>
      </Box>

      {view === NotificationCenterView.LIST &&
        (!isPage ||
          confirmAll ||
          Boolean(bulkMessage) ||
          (center.historyEnabled && center.unreadCount > 0)) && (
          <Box
            component="footer"
            sx={{
              borderTop: 1,
              borderColor: 'divider',
              px: 1.5,
              py: 1,
              flexShrink: 0,
              bgcolor: 'background.paper',
              pb: isPage ? 1 : 'max(env(safe-area-inset-bottom), 8px)',
              // Na página, a ação em lote fica no cabeçalho a partir de `sm`.
              display:
                isPage && !confirmAll && !bulkMessage ? { xs: 'block', sm: 'none' } : 'block',
            }}
          >
            {bulkMessage && (
              <Alert
                data-testid="notifications-mark-all-result"
                severity={markAllRead.isError ? 'error' : 'success'}
                onClose={() => setBulkMessage(null)}
                sx={{ mb: 1 }}
              >
                {bulkMessage}
              </Alert>
            )}
            {confirmAll ? (
              <Box data-testid="notifications-mark-all-confirm">
                <Typography variant="body2" sx={{ mb: 1 }}>
                  {NOTIFICATION_COPY.markAllConfirm(center.unreadCount)}
                </Typography>
                <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                  <Button
                    data-testid="notifications-mark-all-cancel"
                    disabled={markAllRead.isPending}
                    onClick={() => {
                      setConfirmAll(false);
                      focusTitle();
                    }}
                    sx={{ minHeight: NOTIFICATIONS_TOUCH_TARGET }}
                  >
                    {NOTIFICATION_COPY.cancel}
                  </Button>
                  <Button
                    data-testid="notifications-mark-all-submit"
                    variant="contained"
                    color="success"
                    disabled={markAllRead.isPending}
                    onClick={readAll}
                    sx={{ minHeight: NOTIFICATIONS_TOUCH_TARGET }}
                  >
                    {markAllRead.isPending ? NOTIFICATION_COPY.saving : NOTIFICATION_COPY.confirm}
                  </Button>
                </Box>
              </Box>
            ) : (
              <Box
                sx={{ display: 'flex', gap: 1, justifyContent: 'space-between', flexWrap: 'wrap' }}
              >
                {!isPage ? (
                  <Button
                    data-testid="notifications-see-all"
                    onClick={() => {
                      onClose?.();
                      navigate(NOTIFICATIONS_ROUTE);
                    }}
                    sx={{ minHeight: NOTIFICATIONS_TOUCH_TARGET }}
                  >
                    {NOTIFICATION_COPY.seeAll}
                  </Button>
                ) : (
                  <span />
                )}
                {center.historyEnabled && center.unreadCount > 0 && (
                  <Button
                    data-testid={
                      isPage ? 'notifications-mark-all-footer' : 'notifications-mark-all'
                    }
                    color={isPage ? 'success' : 'primary'}
                    onClick={() => {
                      setBulkMessage(null);
                      setConfirmAll(true);
                    }}
                    sx={{
                      minHeight: NOTIFICATIONS_TOUCH_TARGET,
                      textTransform: isPage ? 'none' : undefined,
                    }}
                  >
                    {NOTIFICATION_COPY.markAll}
                  </Button>
                )}
              </Box>
            )}
          </Box>
        )}
    </Box>
  );
}
