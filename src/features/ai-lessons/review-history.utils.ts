import { LESSON_STAGE_STATUS_LABELS, LESSON_STATUS_PRESENTATION } from './presentation.constants';
import { lessonStageLabel } from './presentation.utils';
import { REVIEW_HISTORY_ACTION_LABELS, REVIEW_HISTORY_TEXTS } from './review-history.constants';
import type { LessonCategory, LessonReviewEvent } from './types';

/** Oldest first, whatever order the payload brought. */
export function sortReviewHistory(events: readonly LessonReviewEvent[] = []): LessonReviewEvent[] {
  return [...events].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
}

export function reviewEventActor(event: Pick<LessonReviewEvent, 'actorId' | 'actorName'>): string {
  if (event.actorName) return event.actorName;
  return event.actorId ? REVIEW_HISTORY_TEXTS.unknownActor : REVIEW_HISTORY_TEXTS.system;
}

/** "Item 2 · Em aprovação final → Ajustes solicitados" style line; null when nothing moved. */
export function reviewEventTransition(
  event: LessonReviewEvent,
  category?: LessonCategory
): string | null {
  const parts: string[] = [];
  if (event.fromStageStatus && event.toStageStatus)
    parts.push(
      `${LESSON_STAGE_STATUS_LABELS[event.fromStageStatus]} → ${LESSON_STAGE_STATUS_LABELS[event.toStageStatus]}`
    );
  if (
    event.fromLessonStatus &&
    event.toLessonStatus &&
    event.fromLessonStatus !== event.toLessonStatus
  )
    parts.push(
      `Lição: ${LESSON_STATUS_PRESENTATION[event.fromLessonStatus].label} → ${LESSON_STATUS_PRESENTATION[event.toLessonStatus].label}`
    );
  const stage = event.stageType ? lessonStageLabel(event.stageType, category) : null;
  if (!parts.length) return stage;
  return stage ? `${stage} · ${parts.join(' · ')}` : parts.join(' · ');
}

export function reviewEventTitle(event: LessonReviewEvent): string {
  return REVIEW_HISTORY_ACTION_LABELS[event.action] ?? event.action;
}

export function formatReviewEventDate(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}
