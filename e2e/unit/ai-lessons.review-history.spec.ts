import { expect, test } from '@playwright/test';
import { UserRole } from '@/types/shared';

import {
  reviewEventActor,
  reviewEventTransition,
  sortReviewHistory,
} from '@/features/ai-lessons/review-history.utils';
import {
  LessonCategory,
  LessonReviewAction,
  LessonStageStatus,
  LessonStageType,
  LessonStatus,
  type LessonReviewEvent,
} from '@/features/ai-lessons/types';

const event = (overrides: Partial<LessonReviewEvent>): LessonReviewEvent => ({
  id: 'e',
  action: LessonReviewAction.SUBMIT_PACKAGE,
  stageType: null,
  fromLessonStatus: null,
  toLessonStatus: null,
  fromStageStatus: null,
  toStageStatus: null,
  note: null,
  versionId: null,
  weekMaterialId: null,
  actorId: 'admin-1',
  actorName: 'Ana',
  actorRole: UserRole.ADMIN,
  createdAt: '2026-12-01T10:00:00.000Z',
  ...overrides,
});

test.describe('histórico de revisão', () => {
  test('ordena do mais antigo para o mais novo sem alterar a entrada', () => {
    const input = [
      event({ id: 'b', createdAt: '2026-12-01T11:00:00.000Z' }),
      event({ id: 'a', createdAt: '2026-12-01T09:00:00.000Z' }),
    ];
    expect(sortReviewHistory(input).map((item) => item.id)).toEqual(['a', 'b']);
    expect(input.map((item) => item.id)).toEqual(['b', 'a']);
    expect(sortReviewHistory(undefined)).toEqual([]);
  });

  test('nomeia o ator, o usuário removido e o sistema', () => {
    expect(reviewEventActor(event({}))).toBe('Ana');
    expect(reviewEventActor(event({ actorName: null }))).toBe('Usuário removido');
    expect(reviewEventActor(event({ actorId: null, actorName: null }))).toBe('Sistema');
  });

  test('descreve o item e as mudanças de status do item e da lição', () => {
    const line = reviewEventTransition(
      event({
        action: LessonReviewAction.REQUEST_CHANGES,
        stageType: LessonStageType.LESSON,
        fromStageStatus: LessonStageStatus.IN_REVIEW,
        toStageStatus: LessonStageStatus.CHANGES_REQUESTED,
        fromLessonStatus: LessonStatus.IN_REVIEW,
        toLessonStatus: LessonStatus.CHANGES_REQUESTED,
      }),
      LessonCategory.REGULAR
    );
    expect(line).toContain('Em aprovação final → Ajustes solicitados');
    expect(line).toContain('Lição:');
    expect(reviewEventTransition(event({}))).toBeNull();
  });
});
