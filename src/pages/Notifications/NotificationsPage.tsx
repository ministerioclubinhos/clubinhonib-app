import { useSearchParams } from 'react-router-dom';
import { Box, Container, Paper } from '@mui/material';
import { useDocumentTitle } from '@/hooks';
import {
  NOTIFICATIONS_QUERY_PARAM,
  NotificationPanel,
  NotificationPanelVariant,
} from '@/features/notifications';

/**
 * Histórico completo. O aviso aberto fica na URL
 * (`/notificacoes?notification=<id>`), para voltar/avançar/recarregar e para
 * o clique do aviso do navegador; o detalhe é sempre buscado na API.
 */
export default function NotificationsPage() {
  useDocumentTitle('Notificações');
  const [params, setParams] = useSearchParams();
  const selectedId = params.get(NOTIFICATIONS_QUERY_PARAM);

  return (
    <Box
      data-testid="notifications-page-root"
      sx={{
        bgcolor: 'grey.50',
        // Ocupa a tela entre navbar e rodapé, mesmo com poucos avisos.
        minHeight: 'calc(100dvh - 72px)',
        py: { xs: 1, md: 4 },
      }}
    >
      <Container
        data-testid="notifications-page"
        maxWidth={false}
        disableGutters
        // 98% da largura no celular, 90% no desktop.
        sx={{ width: { xs: '98%', md: '90%' }, mx: 'auto' }}
      >
        <Paper
          elevation={0}
          sx={{
            borderRadius: { xs: 2, md: 3 },
            overflow: 'hidden',
            border: 1,
            borderColor: 'divider',
            boxShadow: '0 4px 24px rgba(0,0,0,0.06)',
            minHeight: { xs: 'calc(100dvh - 88px)', md: 480 },
            pb: 2,
          }}
        >
          <NotificationPanel
            variant={NotificationPanelVariant.PAGE}
            selectedId={selectedId}
            onSelect={(id) => {
              const next = new URLSearchParams(params);
              if (id) next.set(NOTIFICATIONS_QUERY_PARAM, id);
              else next.delete(NOTIFICATIONS_QUERY_PARAM);
              setParams(next);
            }}
          />
        </Paper>
      </Container>
    </Box>
  );
}
