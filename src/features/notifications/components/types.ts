import type { ReactNode } from 'react';
import type {
  NotificationCenterFilter,
  NotificationGroup,
  NotificationDetailDto,
  NotificationItemDto,
  NotificationPanelVariant,
  NotificationType,
  PendingItem,
} from '../types';

export interface NotificationPanelProps {
  variant: NotificationPanelVariant;
  onClose?: () => void;
  /** Detalhe controlado pela URL (página); sem isso, estado local. */
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
}

export interface NotificationListProps {
  hasGroups: boolean;
  /** Sufixo dos IDs do DOM: painel e página podem coexistir na tela. */
  idSuffix: string;
  filter: NotificationCenterFilter;
  pendingItems: PendingItem[];
  items: NotificationItemDto[];
  showNotices: boolean;
  loading: boolean;
  error: boolean;
  fetching: boolean;
  offline: boolean;
  /** Paginação do backend: página atual (1-based) e total de páginas. */
  page: number;
  pageCount: number;
  total: number;
  onRetry: () => void;
  onPageChange: (page: number) => void;
  onOpen: (id: string) => void;
  onResolvePending: (item: PendingItem) => void;
  /** Página `/notificacoes`: itens em cartões, com mais respiro. */
  spacious?: boolean;
}

export interface NotificationItemProps {
  item: NotificationItemDto;
  now: number;
  onOpen: (id: string) => void;
  spacious?: boolean;
}

export interface NotificationDetailProps {
  idSuffix: string;
  notification: NotificationDetailDto | undefined;
  loading: boolean;
  unavailable: boolean;
  error: boolean;
  readPending: boolean;
  readError: string | null;
  onBack: () => void;
  onRetry: () => void;
  onRead: (id: string) => void;
}

export interface NotificationSettingsProps {
  idSuffix: string;
}

export interface NotificationPermissionCardProps {
  idSuffix: string;
}

export interface NotificationBellProps {
  'data-testid'?: string;
  /** Cor do ícone na barra. */
  color?: string;
}

export interface NotificationSettingRowProps {
  /** Ícone decorativo à esquerda. */
  icon: ReactNode;
  /** Id do título, ligado à chave pelo `aria-labelledby`. */
  titleId: string;
  title: string;
  description: string;
  /** A chave (ou outro controle) à direita. */
  control: ReactNode;
  /** Avisos e ações extras abaixo da linha. */
  children?: ReactNode;
  'data-testid'?: string;
}

export interface NotificationSettingsSectionProps {
  title: string;
  help?: string;
  children: ReactNode;
  'data-testid'?: string;
}

export interface NotificationPageSidebarProps {
  groups: NotificationGroup[];
  filter: NotificationCenterFilter;
  onFilter: (filter: NotificationCenterFilter) => void;
  typeFilter: NotificationType | null;
  onTypeFilter: (type: NotificationType | null) => void;
  unreadCount: number;
  pendingCount: number;
}
