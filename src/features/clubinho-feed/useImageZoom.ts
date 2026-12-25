import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';

import {
  FEED_ZOOM_BUTTON_FACTOR,
  FEED_ZOOM_DOUBLE_TAP_MAX_DISTANCE_PX,
  FEED_ZOOM_DOUBLE_TAP_SCALE,
  FEED_ZOOM_DOUBLE_TAP_WINDOW_MS,
  FEED_ZOOM_IDENTITY,
  FEED_ZOOM_TAP_MAX_DURATION_MS,
  FEED_ZOOM_TAP_MAX_MOVE_PX,
  FEED_ZOOM_WHEEL_SENSITIVITY,
} from './constants';
import type { UseImageZoomResult, ZoomPoint, ZoomStageSize, ZoomTransform } from './types';
import {
  clampZoomTransform,
  getZoomDistance,
  getZoomMidpoint,
  isZoomedScale,
  zoomTransformAt,
} from './utils';

interface TapRecord {
  time: number;
  point: ZoomPoint;
}

interface PointerDownRecord {
  time: number;
  point: ZoomPoint;
  moved: boolean;
}

/**
 * Zoom da imagem do lightbox: pinça (2 dedos), duplo toque/clique, arrastar quando
 * ampliada, roda do mouse e passos por botão. A origem da transformação é o centro do palco.
 */
export function useImageZoom(): UseImageZoomResult {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [transform, setTransformState] = useState<ZoomTransform>({ ...FEED_ZOOM_IDENTITY });
  const transformRef = useRef<ZoomTransform>({ ...FEED_ZOOM_IDENTITY });
  const pointersRef = useRef(new Map<number, ZoomPoint>());
  const downRef = useRef<PointerDownRecord | null>(null);
  const lastTapRef = useRef<TapRecord | null>(null);

  const setTransform = useCallback((next: ZoomTransform) => {
    transformRef.current = next;
    setTransformState(next);
  }, []);

  const getStage = useCallback((): { size: ZoomStageSize; center: ZoomPoint } => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { size: { width: 0, height: 0 }, center: { x: 0, y: 0 } };
    return {
      size: { width: rect.width, height: rect.height },
      center: { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 },
    };
  }, []);

  const toFocal = useCallback(
    (clientPoint: ZoomPoint): ZoomPoint => {
      const { center } = getStage();
      return { x: clientPoint.x - center.x, y: clientPoint.y - center.y };
    },
    [getStage]
  );

  const zoomBy = useCallback(
    (factor: number, focal: ZoomPoint = { x: 0, y: 0 }) => {
      const current = transformRef.current;
      setTransform(zoomTransformAt(current, current.scale * factor, focal, getStage().size));
    },
    [getStage, setTransform]
  );

  const zoomIn = useCallback(() => zoomBy(FEED_ZOOM_BUTTON_FACTOR), [zoomBy]);
  const zoomOut = useCallback(() => zoomBy(1 / FEED_ZOOM_BUTTON_FACTOR), [zoomBy]);
  const reset = useCallback(() => setTransform({ ...FEED_ZOOM_IDENTITY }), [setTransform]);

  const toggleAt = useCallback(
    (clientPoint: ZoomPoint) => {
      const current = transformRef.current;
      if (isZoomedScale(current.scale)) {
        setTransform({ ...FEED_ZOOM_IDENTITY });
        return;
      }
      setTransform(
        zoomTransformAt(current, FEED_ZOOM_DOUBLE_TAP_SCALE, toFocal(clientPoint), getStage().size)
      );
    },
    [getStage, setTransform, toFocal]
  );

  const onPointerDown = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const point = { x: event.clientX, y: event.clientY };
    pointersRef.current.set(event.pointerId, point);
    event.currentTarget.setPointerCapture?.(event.pointerId);
    downRef.current =
      pointersRef.current.size === 1 ? { time: Date.now(), point, moved: false } : null;
    if (pointersRef.current.size > 1) lastTapRef.current = null;
  }, []);

  const onPointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const pointers = pointersRef.current;
      const previous = pointers.get(event.pointerId);
      if (!previous) return;
      const point = { x: event.clientX, y: event.clientY };

      if (
        downRef.current &&
        getZoomDistance(downRef.current.point, point) > FEED_ZOOM_TAP_MAX_MOVE_PX
      ) {
        downRef.current.moved = true;
      }

      const { size } = getStage();
      const current = transformRef.current;

      if (pointers.size >= 2) {
        const [first, second] = Array.from(pointers.entries());
        const before = [first, second].map(([id, p]) => (id === event.pointerId ? previous : p));
        const after = [first, second].map(([id, p]) => (id === event.pointerId ? point : p));
        pointers.set(event.pointerId, point);
        const distBefore = getZoomDistance(before[0], before[1]);
        const distAfter = getZoomDistance(after[0], after[1]);
        if (distBefore === 0) return;
        const midBefore = getZoomMidpoint(before[0], before[1]);
        const midAfter = getZoomMidpoint(after[0], after[1]);
        const zoomed = zoomTransformAt(
          current,
          current.scale * (distAfter / distBefore),
          toFocal(midBefore),
          size
        );
        setTransform(
          clampZoomTransform(
            {
              ...zoomed,
              x: zoomed.x + (midAfter.x - midBefore.x),
              y: zoomed.y + (midAfter.y - midBefore.y),
            },
            size
          )
        );
        return;
      }

      pointers.set(event.pointerId, point);
      if (isZoomedScale(current.scale)) {
        setTransform(
          clampZoomTransform(
            {
              ...current,
              x: current.x + (point.x - previous.x),
              y: current.y + (point.y - previous.y),
            },
            size
          )
        );
      }
    },
    [getStage, setTransform, toFocal]
  );

  const finishPointer = useCallback(
    (event: PointerEvent<HTMLDivElement>, cancelled: boolean) => {
      const wasTracked = pointersRef.current.delete(event.pointerId);
      event.currentTarget.releasePointerCapture?.(event.pointerId);
      const down = downRef.current;
      downRef.current = null;
      if (!wasTracked || cancelled || !down || down.moved) return;
      if (Date.now() - down.time > FEED_ZOOM_TAP_MAX_DURATION_MS) return;

      const now = Date.now();
      const point = { x: event.clientX, y: event.clientY };
      const last = lastTapRef.current;
      if (
        last &&
        now - last.time <= FEED_ZOOM_DOUBLE_TAP_WINDOW_MS &&
        getZoomDistance(last.point, point) <= FEED_ZOOM_DOUBLE_TAP_MAX_DISTANCE_PX
      ) {
        lastTapRef.current = null;
        toggleAt(point);
        return;
      }
      lastTapRef.current = { time: now, point };
    },
    [toggleAt]
  );

  const onPointerUp = useCallback(
    (event: PointerEvent<HTMLDivElement>) => finishPointer(event, false),
    [finishPointer]
  );
  const onPointerCancel = useCallback(
    (event: PointerEvent<HTMLDivElement>) => finishPointer(event, true),
    [finishPointer]
  );

  // Roda do mouse (desktop): listener nativo não-passivo para impedir o scroll da página.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      zoomBy(
        Math.exp(-event.deltaY * FEED_ZOOM_WHEEL_SENSITIVITY),
        toFocal({ x: event.clientX, y: event.clientY })
      );
    };
    stage.addEventListener('wheel', handleWheel, { passive: false });
    return () => stage.removeEventListener('wheel', handleWheel);
  }, [toFocal, zoomBy]);

  return {
    transform,
    isZoomed: isZoomedScale(transform.scale),
    stageRef,
    zoomIn,
    zoomOut,
    reset,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel },
  };
}
