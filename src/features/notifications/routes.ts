import { isNotificationId } from './utils';
import { UserRole } from '@/types/shared';
import { NotificationType as T, type NotificationItemDto } from './types';
const paths: Record<T, string | null> = {
  [T.FEED_COMMENT_REJECTED]: null,
  [T.CONTACT_RECEIVED]: '/adm/contatos',
  [T.USER_REGISTRATION_PENDING]: '/adm/usuarios',
  [T.FEED_PHOTO_PENDING]: '/adm/fotos-clubinhos',
  [T.FEED_COMMENT_PENDING]: '/adm/comentarios?tab=photos',
  [T.IDEA_PENDING]: '/adm/editar-ideias-compartilhadas/:id',
  [T.PLAY_SUBMISSION_PENDING]: '/adm/play/envios',
  [T.COMMENT_RECEIVED]: '/adm/comentarios',
  [T.FEEDBACK_RECEIVED]: '/adm/feedbacks',
  [T.TEACHER_SELF_LINKED_CLUB]: '/adm/professores',
  [T.LESSON_GENERATION_COMPLETED]: '/adm/estudio/licoes/:id',
  [T.LESSON_GENERATION_FAILED]: '/adm/estudio/licoes/:id',
  [T.LESSON_SUBMITTED_FOR_REVIEW]: '/adm/estudio/revisao/:id',
  [T.LESSON_STAGE_APPROVED]: '/adm/estudio/licoes/:id',
  [T.LESSON_CHANGES_REQUESTED]: '/adm/estudio/licoes/:id',
  [T.LESSON_PUBLISHED]: '/adm/estudio/licoes/:id',
  [T.ACCOUNT_APPROVED]: '/meu-perfil',
  [T.ROLE_CHANGED]: '/meu-perfil',
  [T.FEED_PHOTO_APPROVED]: '/feed-clubinho#publicacao-feed-:id',
  [T.FEED_PHOTO_REJECTED]: '/fotos-videos-clubinho',
  [T.FEED_COMMENT_APPROVED]: '/feed-clubinho',
  [T.PLAY_SUBMISSION_APPROVED]: '/area-do-professor/play/:id',
  [T.PLAY_SUBMISSION_REJECTED]: '/area-do-professor/play/enviar',
  [T.TEACHER_CLUB_ASSIGNED]: '/meu-perfil',
  [T.TEACHER_CLUB_UNASSIGNED]: '/meu-perfil',
  [T.COORDINATOR_CLUB_ASSIGNED]: '/adm/resumo-semanal',
  [T.COORDINATOR_CLUB_UNASSIGNED]: '/meu-perfil',
  [T.ACCEPTED_CHRIST_REGISTERED]: '/area-das-criancas/:id',
  [T.WEEK_MATERIAL_PUBLISHED]: '/materiais-semanais/:id',
  [T.DOCUMENT_PUBLISHED]: '/area-do-professor/documentos',
  [T.INFORMATIVE_PUBLISHED]: '/area-do-professor',
  [T.EVENT_CREATED]: '/eventos',
  [T.EVENT_UPDATED]: '/eventos',
  [T.EVENT_CANCELLED]: '/eventos',
  [T.CLUB_DAY_CANCELLED]: '/eventos',
  [T.MISSING_PAGELA_REMINDER]: '/adm/pagelas',
  [T.COORDINATOR_WEEKLY_SUMMARY]: '/adm/resumo-semanal',
};
export function notificationRoute(
  item: Pick<NotificationItemDto, 'type' | 'target'>,
  role?: UserRole | null
) {
  const { target, type } = item;
  if (type === T.MISSING_PAGELA_REMINDER && role === UserRole.TEACHER) return '/area-das-criancas';
  const path = paths[type];
  if (typeof path !== 'string') return null;
  if (path.includes(':id') && !isNotificationId(target.targetId)) return null;
  const stage =
    target.stage && path.startsWith('/adm/estudio/')
      ? '?stage=' + encodeURIComponent(target.stage)
      : '';
  return path.replace(':id', target.targetId ?? '') + stage;
}
