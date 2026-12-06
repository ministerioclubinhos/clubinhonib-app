import { useEffect } from 'react';
import { Box, IconButton, Stack } from '@mui/material';
import ZoomInRoundedIcon from '@mui/icons-material/ZoomInRounded';
import ZoomOutRoundedIcon from '@mui/icons-material/ZoomOutRounded';
import ZoomOutMapRoundedIcon from '@mui/icons-material/ZoomOutMapRounded';

import {
  FEED_TEST_IDS,
  FEED_TOUCH_TARGET_PX,
  FEED_ZOOM_MAX_SCALE,
  FEED_ZOOM_MIN_SCALE,
} from '../constants';
import type { FeedZoomableImageProps } from '../types';
import { useImageZoom } from '../useImageZoom';

const zoomButtonSx = {
  width: FEED_TOUCH_TARGET_PX,
  height: FEED_TOUCH_TARGET_PX,
  color: '#ffffff',
  bgcolor: 'rgba(15, 31, 21, 0.72)',
  border: '1px solid rgba(255, 255, 255, 0.2)',
  backdropFilter: 'blur(8px)',
  '&:hover': { bgcolor: 'rgba(129, 215, 66, 0.35)' },
  '&.Mui-disabled': { color: 'rgba(255, 255, 255, 0.35)' },
} as const;

/** Imagem do lightbox com pinça, duplo toque, arraste e botões de zoom. */
export function FeedZoomableImage({
  src,
  alt,
  testId,
  onError,
  onZoomChange,
}: FeedZoomableImageProps) {
  const { transform, isZoomed, stageRef, zoomIn, zoomOut, reset, handlers } = useImageZoom();

  useEffect(() => {
    onZoomChange(isZoomed);
  }, [isZoomed, onZoomChange]);

  return (
    <Box
      ref={stageRef}
      data-testid={FEED_TEST_IDS.LIGHTBOX_STAGE}
      {...handlers}
      sx={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        // Ampliada: o gesto é todo da imagem. Normal: mantém rolagem vertical da página.
        touchAction: isZoomed ? 'none' : 'pan-y',
        cursor: isZoomed ? 'grab' : 'zoom-in',
      }}
    >
      <Box
        data-testid={testId}
        component="img"
        src={src}
        alt={alt}
        draggable={false}
        onError={onError}
        sx={{
          maxWidth: '100%',
          maxHeight: '100%',
          objectFit: 'contain',
          borderRadius: isZoomed ? 0 : 2,
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.65)',
          transform: `translate3d(${transform.x}px, ${transform.y}px, 0) scale(${transform.scale})`,
          transformOrigin: 'center center',
          willChange: 'transform',
          userSelect: 'none',
          WebkitUserDrag: 'none',
          pointerEvents: 'none',
        }}
      />

      <Stack
        direction="row"
        spacing={1}
        onPointerDown={(event) => event.stopPropagation()}
        sx={{ position: 'absolute', right: 8, bottom: 8, zIndex: 5 }}
      >
        {isZoomed && (
          <IconButton
            data-testid={FEED_TEST_IDS.LIGHTBOX_ZOOM_RESET}
            type="button"
            onClick={reset}
            aria-label="Restaurar tamanho da foto"
            sx={zoomButtonSx}
          >
            <ZoomOutMapRoundedIcon />
          </IconButton>
        )}
        <IconButton
          data-testid={FEED_TEST_IDS.LIGHTBOX_ZOOM_OUT}
          type="button"
          onClick={zoomOut}
          disabled={transform.scale <= FEED_ZOOM_MIN_SCALE}
          aria-label="Diminuir zoom"
          sx={zoomButtonSx}
        >
          <ZoomOutRoundedIcon />
        </IconButton>
        <IconButton
          data-testid={FEED_TEST_IDS.LIGHTBOX_ZOOM_IN}
          type="button"
          onClick={zoomIn}
          disabled={transform.scale >= FEED_ZOOM_MAX_SCALE}
          aria-label="Ampliar foto"
          sx={zoomButtonSx}
        >
          <ZoomInRoundedIcon />
        </IconButton>
      </Stack>
    </Box>
  );
}
