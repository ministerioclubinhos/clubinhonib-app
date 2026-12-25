import { lazy, Suspense, useId, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from '@mui/material';
import { Download } from '@mui/icons-material';
import type { LessonPdfPreviewDialogProps } from '../types';

const PdfRenderer = lazy(() => import('@/core/document-viewer/renderers/PdfRenderer'));

export function LessonPdfPreviewDialog({
  title,
  fileName,
  url,
  error,
  loading,
  onClose,
  'data-testid': testId = 'ai-lesson-pdf-preview-dialog',
}: LessonPdfPreviewDialogProps) {
  const titleId = useId();
  const [unreadableUrl, setUnreadableUrl] = useState<string | null>(null);
  const previewError =
    error ??
    (url && url === unreadableUrl
      ? 'Não foi possível exibir o PDF. Você pode baixá-lo abaixo.'
      : null);
  const loadingIndicator = (
    <Box data-testid="ai-lesson-pdf-loading" role="status" sx={{ p: 3 }}>
      <CircularProgress aria-label="Carregando PDF" />
    </Box>
  );
  return (
    <Dialog
      data-testid={testId}
      open={loading || Boolean(url) || Boolean(error)}
      onClose={onClose}
      aria-labelledby={titleId}
      fullWidth
      maxWidth="lg"
      slotProps={{
        paper: {
          sx: {
            height: { xs: 'calc(100dvh - 12px)', md: '90vh' },
            m: { xs: 0.75, md: 4 },
            width: { xs: 'calc(100% - 12px)', md: '100%' },
          },
        },
      }}
    >
      <DialogTitle id={titleId} sx={{ fontWeight: 800 }}>
        Preview final — {title}
      </DialogTitle>
      <DialogContent
        dividers
        sx={{ p: { xs: 0.5, md: 1.5 }, display: 'flex', flexDirection: 'column', minHeight: 0 }}
      >
        {loading ? (
          loadingIndicator
        ) : previewError ? (
          <Alert data-testid="ai-lesson-pdf-error" severity="error">
            {previewError}
          </Alert>
        ) : url ? (
          <Suspense fallback={loadingIndicator}>
            <PdfRenderer key={url} objectUrl={url} onError={() => setUnreadableUrl(url)} />
          </Suspense>
        ) : null}
      </DialogContent>
      <DialogActions
        sx={{
          px: { xs: 1.5, sm: 3 },
          '& .MuiButton-root': { minHeight: 44, flex: { xs: 1, sm: 'initial' } },
        }}
      >
        <Button data-testid="ai-lesson-pdf-preview-close" onClick={onClose}>
          Fechar
        </Button>
        {url && (
          <Button
            data-testid="ai-lesson-pdf-preview-download"
            component="a"
            href={url}
            download={fileName}
            startIcon={<Download />}
          >
            Baixar preview
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
