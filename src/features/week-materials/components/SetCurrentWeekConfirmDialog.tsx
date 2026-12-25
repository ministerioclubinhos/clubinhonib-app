import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Button,
  IconButton,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';

interface Props {
  open: boolean;
  materialTitle: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export default function SetCurrentWeekConfirmDialog({
  open,
  materialTitle,
  onClose,
  onConfirm,
}: Props) {
  return (
    <Dialog
      data-testid="week-materials-set-current-week-confirm-dialog"
      open={open}
      onClose={onClose}
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle sx={{ pr: 6 }}>
        Confirmar alteração
        <IconButton
          data-testid="week-materials-set-current-week-confirm-dialog-close"
          aria-label="fechar"
          onClick={onClose}
          sx={{ position: 'absolute', right: 8, top: 8, width: 44, height: 44 }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        <DialogContentText>
          Deseja realmente tornar <strong>{materialTitle}</strong> o material da semana atual?
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button
          data-testid="week-materials-set-current-week-confirm-dialog-cancel"
          onClick={onClose}
          sx={{ minHeight: 44 }}
        >
          Cancelar
        </Button>
        <Button
          data-testid="week-materials-set-current-week-confirm-dialog-confirm"
          onClick={onConfirm}
          variant="contained"
          color="primary"
          sx={{ minHeight: 44 }}
        >
          Confirmar
        </Button>
      </DialogActions>
    </Dialog>
  );
}
