import { Alert, Box, Button } from '@mui/material';
import { Send as PublishIcon } from '@mui/icons-material';
import type { ReviewReadyNoticeProps } from '../../review.types';

/**
 * Call to action shown once every item is approved. It lives in the narrow
 * decision column (360 px on desktop): the button goes under the text, never
 * beside it, so neither the sentence nor the label is squeezed.
 */
export function ReviewReadyNotice({
  isSpecial,
  disabled,
  onPublish,
  buttonRef,
}: ReviewReadyNoticeProps) {
  return (
    <Alert
      data-testid="ai-lesson-review-ready-notice"
      severity="success"
      variant="filled"
      sx={{ borderRadius: 3, '& .MuiAlert-message': { width: '100%' } }}
    >
      Todos os itens foram aprovados!{' '}
      {isSpecial
        ? 'O Material Especial está pronto para ser publicado em Materiais Semanais.'
        : 'A lição está pronta para ir ao Materiais Semanais.'}
      <Box sx={{ mt: 1.5 }}>
        <Button
          color="inherit"
          variant="outlined"
          size="small"
          startIcon={<PublishIcon />}
          onClick={onPublish}
          data-testid="ai-lesson-review-publish-now"
          ref={buttonRef}
          disabled={disabled}
          sx={{ fontWeight: 800, minHeight: 44, whiteSpace: 'nowrap' }}
        >
          Publicar Agora
        </Button>
      </Box>
    </Alert>
  );
}
