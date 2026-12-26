import NotificationsActiveOutlinedIcon from '@mui/icons-material/NotificationsActiveOutlined';
import type { SvgIconComponent } from '@mui/icons-material';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import NotificationsNoneOutlinedIcon from '@mui/icons-material/NotificationsNoneOutlined';
import { NotificationType } from '../types';

export type NotificationTypeColor =
  | 'primary'
  | 'secondary'
  | 'success'
  | 'warning'
  | 'error'
  | 'info';

export interface NotificationTypeMeta {
  /** Rótulo curto da categoria, usado no cartão e no filtro por tipo. */
  label: string;
  Icon: SvgIconComponent;
  color: NotificationTypeColor;
}

/**
 * Registro único dos tipos de aviso. Um tipo novo da API só precisa de uma
 * entrada aqui: cartão, ícone, cor e filtro por tipo passam a usá-la.
 * Tipos ainda desconhecidos pelo app caem em `FALLBACK_NOTIFICATION_TYPE_META`.
 */
export const NOTIFICATION_TYPE_META: Record<NotificationType, NotificationTypeMeta> = {
  [NotificationType.CONTACT_RECEIVED]: {
    label: 'Contatos',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'info',
  },
  [NotificationType.USER_REGISTRATION_PENDING]: {
    label: 'Cadastros',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'warning',
  },
  [NotificationType.FEED_PHOTO_PENDING]: {
    label: 'Fotos para revisar',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'warning',
  },
  [NotificationType.FEED_COMMENT_PENDING]: {
    label: 'Comentários do feed',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'warning',
  },
  [NotificationType.IDEA_PENDING]: {
    label: 'Ideias',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'warning',
  },
  [NotificationType.PLAY_SUBMISSION_PENDING]: {
    label: 'Vídeos para revisar',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'warning',
  },
  [NotificationType.COMMENT_RECEIVED]: {
    label: 'Depoimentos',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'info',
  },
  [NotificationType.FEEDBACK_RECEIVED]: {
    label: 'Avaliações',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'info',
  },
  [NotificationType.TEACHER_SELF_LINKED_CLUB]: {
    label: 'Novos vínculos',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'info',
  },
  [NotificationType.LESSON_GENERATION_COMPLETED]: {
    label: 'Gerações prontas',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'info',
  },
  [NotificationType.LESSON_GENERATION_FAILED]: {
    label: 'Falhas de geração',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'warning',
  },
  [NotificationType.LESSON_SUBMITTED_FOR_REVIEW]: {
    label: 'Lições para revisar',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'info',
  },
  [NotificationType.LESSON_STAGE_APPROVED]: {
    label: 'Etapas aprovadas',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'success',
  },
  [NotificationType.LESSON_CHANGES_REQUESTED]: {
    label: 'Ajustes solicitados',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'info',
  },
  [NotificationType.LESSON_PUBLISHED]: {
    label: 'Lições publicadas',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'info',
  },
  [NotificationType.ACCOUNT_APPROVED]: {
    label: 'Acesso liberado',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'success',
  },
  [NotificationType.ROLE_CHANGED]: {
    label: 'Mudanças de perfil',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'info',
  },
  [NotificationType.FEED_PHOTO_APPROVED]: {
    label: 'Fotos aprovadas',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'success',
  },
  [NotificationType.FEED_PHOTO_REJECTED]: {
    label: 'Fotos recusadas',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'warning',
  },
  [NotificationType.FEED_COMMENT_APPROVED]: {
    label: 'Comentários aprovados',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'success',
  },
  [NotificationType.PLAY_SUBMISSION_APPROVED]: {
    label: 'Vídeos aprovados',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'success',
  },
  [NotificationType.PLAY_SUBMISSION_REJECTED]: {
    label: 'Vídeos recusados',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'warning',
  },
  [NotificationType.TEACHER_CLUB_ASSIGNED]: {
    label: 'Vínculo do professor',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'info',
  },
  [NotificationType.TEACHER_CLUB_UNASSIGNED]: {
    label: 'Saída do professor',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'info',
  },
  [NotificationType.COORDINATOR_CLUB_ASSIGNED]: {
    label: 'Nova coordenação',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'info',
  },
  [NotificationType.COORDINATOR_CLUB_UNASSIGNED]: {
    label: 'Fim de coordenação',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'info',
  },
  [NotificationType.ACCEPTED_CHRIST_REGISTERED]: {
    label: 'Decisões',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'info',
  },
  [NotificationType.WEEK_MATERIAL_PUBLISHED]: {
    label: 'Materiais',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'info',
  },
  [NotificationType.DOCUMENT_PUBLISHED]: {
    label: 'Documentos',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'info',
  },
  [NotificationType.INFORMATIVE_PUBLISHED]: {
    label: 'Informativos',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'info',
  },
  [NotificationType.EVENT_CREATED]: {
    label: 'Novos eventos',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'info',
  },
  [NotificationType.EVENT_UPDATED]: {
    label: 'Eventos alterados',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'info',
  },
  [NotificationType.EVENT_CANCELLED]: {
    label: 'Eventos cancelados',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'info',
  },
  [NotificationType.CLUB_DAY_CANCELLED]: {
    label: 'Dias sem clubinho',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'info',
  },
  [NotificationType.MISSING_PAGELA_REMINDER]: {
    label: 'Pagelas',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'info',
  },
  [NotificationType.COORDINATOR_WEEKLY_SUMMARY]: {
    label: 'Resumo semanal',
    Icon: NotificationsActiveOutlinedIcon,
    color: 'info',
  },
  [NotificationType.FEED_COMMENT_REJECTED]: {
    label: 'Comentários',
    Icon: ChatBubbleOutlineIcon,
    color: 'warning',
  },
};

export const FALLBACK_NOTIFICATION_TYPE_META: NotificationTypeMeta = {
  label: 'Aviso',
  Icon: NotificationsNoneOutlinedIcon,
  color: 'info',
};

export const NOTIFICATION_TYPES = Object.keys(NOTIFICATION_TYPE_META) as NotificationType[];

export function getNotificationTypeMeta(type: string): NotificationTypeMeta {
  return NOTIFICATION_TYPE_META[type as NotificationType] ?? FALLBACK_NOTIFICATION_TYPE_META;
}
