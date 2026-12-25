import * as React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  IconButton,
  Box,
  CircularProgress,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import type { SxProps, Theme } from '@mui/material';

export type ConfirmDialogProps = {
  open: boolean;
  title?: React.ReactNode;
  content?: React.ReactNode;
  children?: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  confirmColor?: 'primary' | 'secondary' | 'success' | 'error' | 'warning' | 'info' | 'inherit';
  confirmVariant?: 'contained' | 'outlined' | 'text';
  cancelVariant?: 'text' | 'outlined' | 'contained';
  onConfirm: () => void | Promise<unknown>;
  onClose: () => void;
  loading?: boolean;
  autoCloseOnConfirm?: boolean;
  disableBackdropClose?: boolean;
  disableEscapeKeyDown?: boolean;
  fullWidth?: boolean;
  maxWidth?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showCloseIcon?: boolean;
  startAdornment?: React.ReactNode;
  titleSx?: SxProps<Theme>;
  contentSx?: SxProps<Theme>;
  actionsSx?: SxProps<Theme>;
  /**
   * Seletor do diálogo. O padrão serve às confirmações comuns; quem reusa este
   * componente para um caso com texto próprio informa o seu, para o teste
   * distinguir um diálogo do outro na tela.
   */
  'data-testid'?: string;
};

export default function ConfirmDialog({
  open,
  title,
  content,
  children,
  confirmText = 'Confirmar',
  cancelText = 'Cancelar',
  confirmColor = 'primary',
  confirmVariant = 'contained',
  cancelVariant = 'text',
  onConfirm,
  onClose,
  loading,
  autoCloseOnConfirm = true,
  disableBackdropClose,
  disableEscapeKeyDown,
  fullWidth = true,
  maxWidth = 'xs',
  showCloseIcon = true,
  startAdornment,
  titleSx,
  contentSx,
  actionsSx,
  'data-testid': dataTestId = 'modal-confirm-dialog',
}: ConfirmDialogProps) {
  const [internalLoading, setInternalLoading] = React.useState(false);

  const isLoading = loading ?? internalLoading;

  const handleClose = (_evento: object, reason?: 'backdropClick' | 'escapeKeyDown') => {
    if (isLoading) return;
    if (disableBackdropClose && reason === 'backdropClick') return;
    if (disableEscapeKeyDown && reason === 'escapeKeyDown') return;
    onClose();
  };

  const handleConfirm = async () => {
    try {
      const result = onConfirm?.();
      // `onConfirm` pode devolver algo síncrono; só esperamos quando é
      // "thenable", que é o que o `await` de fato aguarda.
      const isPromise = typeof (result as PromiseLike<unknown> | undefined)?.then === 'function';
      if (loading === undefined && isPromise) {
        setInternalLoading(true);
        await (result as Promise<unknown>);
        setInternalLoading(false);
        if (autoCloseOnConfirm) onClose();
      } else if (autoCloseOnConfirm && !isPromise) {
        onClose();
      }
    } catch {
      setInternalLoading(false);
    }
  };

  return (
    <Dialog
      data-testid={dataTestId}
      open={open}
      onClose={handleClose}
      fullWidth={fullWidth}
      maxWidth={maxWidth}
      disableEscapeKeyDown={disableEscapeKeyDown}
    >
      {!!title && (
        <DialogTitle sx={{ pr: showCloseIcon ? 6 : 3, ...titleSx }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {startAdornment}
            <Typography variant="h6" component="div">
              {title}
            </Typography>
          </Box>

          {showCloseIcon && (
            <IconButton
              data-testid={`${dataTestId}-close`}
              aria-label="Fechar"
              onClick={onClose}
              edge="end"
              disabled={isLoading}
              sx={{ position: 'absolute', right: 8, top: 8, width: 44, height: 44 }}
            >
              <CloseIcon />
            </IconButton>
          )}
        </DialogTitle>
      )}

      {(content || children) && (
        <DialogContent sx={{ pt: title ? 1 : 2, ...contentSx }}>
          {content ? (
            typeof content === 'string' ? (
              <Typography>{content}</Typography>
            ) : (
              content
            )
          ) : (
            children
          )}
        </DialogContent>
      )}

      {/* No celular os botões quebram de linha com margem, em vez de espremer
          o rótulo em duas linhas ou encostar na borda do diálogo. */}
      <DialogActions
        sx={{
          justifyContent: 'flex-end',
          flexWrap: 'wrap',
          gap: 1,
          px: { xs: 2, sm: 3 },
          pb: 2,
          '& > :not(style) ~ :not(style)': { ml: 0 },
          ...actionsSx,
        }}
      >
        <Button
          data-testid={`${dataTestId}-cancel`}
          onClick={onClose}
          variant={cancelVariant}
          disabled={isLoading}
          sx={{ color: cancelVariant === 'text' ? '#757575' : undefined, minHeight: 44 }}
        >
          {cancelText}
        </Button>

        <Button
          data-testid={`${dataTestId}-confirm`}
          onClick={handleConfirm}
          color={confirmColor}
          variant={confirmVariant}
          disabled={isLoading}
          startIcon={isLoading ? <CircularProgress size={18} /> : null}
          sx={{ minHeight: 44 }}
        >
          {confirmText}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
