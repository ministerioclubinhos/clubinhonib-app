import { LessonReviewAction } from './types';

export const REVIEW_HISTORY_ACTION_LABELS: Record<LessonReviewAction, string> = {
  [LessonReviewAction.SAVE_CONTENT]: 'Edição salva',
  [LessonReviewAction.SUBMIT_PACKAGE]: 'Enviado para revisão',
  [LessonReviewAction.APPROVE_STAGE]: 'Item aprovado',
  [LessonReviewAction.REQUEST_CHANGES]: 'Devolvido com ajustes',
  [LessonReviewAction.REOPEN_STAGE]: 'Item reaberto',
  [LessonReviewAction.COMPLETE_STAGE]: 'Ajuste concluído',
  [LessonReviewAction.RESOLVE_COMMENT]: 'Observação resolvida',
  [LessonReviewAction.PUBLISH]: 'Publicado',
  [LessonReviewAction.ARCHIVE]: 'Arquivado',
  [LessonReviewAction.UNARCHIVE]: 'Restaurado',
};

export const REVIEW_HISTORY_ACTION_COLORS: Record<
  LessonReviewAction,
  'default' | 'primary' | 'success' | 'warning' | 'error' | 'info'
> = {
  [LessonReviewAction.SAVE_CONTENT]: 'info',
  [LessonReviewAction.SUBMIT_PACKAGE]: 'info',
  [LessonReviewAction.APPROVE_STAGE]: 'success',
  [LessonReviewAction.REQUEST_CHANGES]: 'error',
  [LessonReviewAction.REOPEN_STAGE]: 'warning',
  [LessonReviewAction.COMPLETE_STAGE]: 'primary',
  [LessonReviewAction.RESOLVE_COMMENT]: 'default',
  [LessonReviewAction.PUBLISH]: 'success',
  [LessonReviewAction.ARCHIVE]: 'default',
  [LessonReviewAction.UNARCHIVE]: 'info',
};

export const REVIEW_HISTORY_TEXTS = {
  title: 'Histórico de revisão',
  empty: 'Nenhuma revisão registrada ainda. Envios, devoluções e aprovações aparecem aqui.',
  system: 'Sistema',
  unknownActor: 'Usuário removido',
  /** O título já diz "Histórico": o botão fica curto para caber em 320 px. */
  show: 'Mostrar',
  hide: 'Ocultar',
  showLabel: 'Mostrar histórico de revisão',
  hideLabel: 'Ocultar histórico de revisão',
} as const;
