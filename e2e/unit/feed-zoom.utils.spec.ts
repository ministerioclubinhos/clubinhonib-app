import { expect, test } from '@playwright/test';
import {
  FEED_ZOOM_MAX_SCALE,
  FEED_ZOOM_MIN_SCALE,
} from '@/features/clubinho-feed/constants';
import {
  clampZoomTransform,
  getZoomDistance,
  getZoomMidpoint,
  isZoomedScale,
  zoomTransformAt,
} from '@/features/clubinho-feed/utils';

const stage = { width: 400, height: 300 };
const identity = { scale: 1, x: 0, y: 0 };
const center = { x: 0, y: 0 };

test.describe('feed zoom utils', () => {
  test('calcula distância e ponto médio entre dois dedos', () => {
    expect(getZoomDistance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
    expect(getZoomMidpoint({ x: 0, y: 10 }, { x: 10, y: 20 })).toEqual({ x: 5, y: 15 });
  });

  test('só considera ampliada acima da tolerância', () => {
    expect(isZoomedScale(1)).toBe(false);
    expect(isZoomedScale(1.01)).toBe(false);
    expect(isZoomedScale(1.5)).toBe(true);
  });

  test('clamp limita a escala ao mínimo e ao máximo', () => {
    expect(clampZoomTransform({ scale: 0.4, x: 50, y: 50 }, stage)).toEqual(identity);
    expect(clampZoomTransform({ scale: 99, x: 0, y: 0 }, stage).scale).toBe(FEED_ZOOM_MAX_SCALE);
  });

  test('clamp zera a translação na escala mínima', () => {
    expect(clampZoomTransform({ scale: FEED_ZOOM_MIN_SCALE, x: 120, y: -80 }, stage)).toEqual(
      identity
    );
  });

  test('clamp mantém o arraste dentro da imagem ampliada', () => {
    // Em 2x o excesso por lado é (2 - 1) * tamanho / 2.
    const far = clampZoomTransform({ scale: 2, x: 9999, y: -9999 }, stage);
    expect(far).toEqual({ scale: 2, x: 200, y: -150 });
    const inside = clampZoomTransform({ scale: 2, x: 40, y: -30 }, stage);
    expect(inside).toEqual({ scale: 2, x: 40, y: -30 });
  });

  test('zoom no centro não desloca a imagem', () => {
    expect(zoomTransformAt(identity, 2, center, stage)).toEqual({ scale: 2, x: 0, y: 0 });
  });

  test('zoom mantém fixo o ponto sob o foco', () => {
    const focal = { x: 100, y: 50 };
    const next = zoomTransformAt(identity, 2, focal, stage);
    // Com a origem no centro, o ponto sob o foco permanece em `x + scale * p = focal`,
    // logo a translação esperada é `focal - scale * focal = -focal`.
    expect(next.scale).toBe(2);
    expect(next.x).toBe(-100);
    expect(next.y).toBe(-50);
  });

  test('zoom respeita os limites de escala', () => {
    expect(zoomTransformAt(identity, 50, center, stage).scale).toBe(FEED_ZOOM_MAX_SCALE);
    expect(zoomTransformAt({ scale: 2, x: 0, y: 0 }, 0.1, center, stage)).toEqual(identity);
  });

  test('zoom perto da borda não deixa a imagem sair do palco', () => {
    const next = zoomTransformAt(identity, 2, { x: 5000, y: 5000 }, stage);
    expect(next.x).toBe(-200);
    expect(next.y).toBe(-150);
  });
});
