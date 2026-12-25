import * as React from 'react';
import {
  Card,
  CardContent,
  Chip,
  IconButton,
  Stack,
  Typography,
  Tooltip,
  Divider,
  Box,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { Delete, Edit, EventNote } from '@mui/icons-material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import SpaIcon from '@mui/icons-material/Spa';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import type { Pagela } from '../types';
import { toLabelWeek } from '../utils';
import { authorshipLine } from '@/features/children/utils';
import DeleteConfirmDialog from '@/components/common/modal/DeleteConfirmDialog';

function formatPtBrDate(iso: string | null | undefined) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

/** Alvo de toque de 44 × 44 px nas ações do card. */
const TOUCH_SX = { width: 44, height: 44 } as const;

export default function PagelaCard({
  row,
  onEdit,
  onDelete,
  canEdit = true,
}: {
  row: Pagela;
  /** Falso para criança desativada: a API recusa editar a pagela dela. */
  canEdit?: boolean;
  onEdit: (r: Pagela) => void;
  onDelete: (r: Pagela) => Promise<void>;
}) {
  const theme = useTheme();
  const isXs = useMediaQuery(theme.breakpoints.down('sm'));

  const [confirmOpen, setConfirmOpen] = React.useState(false);
  // Quem lançou e, se outra pessoa mexeu depois, quem alterou.
  const authorship = authorshipLine({
    createdBy: row.createdBy,
    updatedBy: row.updatedBy,
    createdVerb: 'Lançada',
    updatedVerb: 'alterada',
  });
  const [busy, setBusy] = React.useState(false);

  const chipMobileSx = {
    width: '100%',
    px: 0.5,
    height: 28,
    borderRadius: 2,
    '& .MuiChip-label': {
      px: 0.5,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      fontWeight: 700,
      fontSize: '0.75rem',
    },
    '& .MuiChip-icon': { mr: 0.5 },
  } as const;

  const Chips = () =>
    isXs ? (
      <Box
        data-testid="pagela-teacher-pagela-card-chips"
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          columnGap: 0.5,
          width: '100%',
        }}
      >
        <Tooltip title={row.present ? 'Presente' : 'Ausente'}>
          <Chip
            size="small"
            color={row.present ? 'success' : 'default'}
            icon={<CheckCircleIcon sx={{ fontSize: 16 }} />}
            label={row.present ? 'Pres.' : 'Aus.'}
            sx={chipMobileSx}
          />
        </Tooltip>
        <Tooltip title="Meditação">
          <Chip
            size="small"
            color={row.didMeditation ? 'success' : 'default'}
            icon={<SpaIcon sx={{ fontSize: 16 }} />}
            label="Med."
            sx={chipMobileSx}
          />
        </Tooltip>
        <Tooltip title="Versículo">
          <Chip
            size="small"
            color={row.recitedVerse ? 'success' : 'default'}
            icon={<MenuBookIcon sx={{ fontSize: 16 }} />}
            label="Vers."
            sx={chipMobileSx}
          />
        </Tooltip>
      </Box>
    ) : (
      <Stack
        data-testid="pagela-teacher-pagela-card-chips"
        direction="row"
        spacing={0.75}
        flexWrap="wrap"
      >
        <Chip
          size="small"
          color={row.present ? 'success' : 'default'}
          icon={<CheckCircleIcon sx={{ fontSize: 16 }} />}
          label={row.present ? 'Presente' : 'Ausente'}
          sx={{ fontWeight: 700 }}
        />
        <Chip
          size="small"
          color={row.didMeditation ? 'success' : 'default'}
          icon={<SpaIcon sx={{ fontSize: 16 }} />}
          label="Meditação"
          sx={{ fontWeight: 700 }}
        />
        <Chip
          size="small"
          color={row.recitedVerse ? 'success' : 'default'}
          icon={<MenuBookIcon sx={{ fontSize: 16 }} />}
          label="Versículo"
          sx={{ fontWeight: 700 }}
        />
      </Stack>
    );

  const weekTitle = toLabelWeek(row.year, row.week);

  return (
    <>
      <Card
        data-testid="pagela-teacher-pagela-card"
        variant="outlined"
        sx={{
          borderRadius: 4,
          height: '100%',
          overflow: 'hidden',
          transition: 'transform .12s ease, box-shadow .12s ease',
          '&:hover': { transform: 'translateY(-2px)', boxShadow: 4 },
        }}
      >
        <Box
          sx={{
            height: 6,
            display: { xs: 'none', sm: 'block' },
            background: 'linear-gradient(90deg, #a0e3a2 0%, #b8d6ff 50%, #ffb8e6 100%)',
          }}
        />
        <CardContent sx={{ p: { xs: 1.5, md: 2 }, '&:last-child': { pb: { xs: 1.5, md: 2 } } }}>
          <Stack spacing={{ xs: 0.75, sm: 1.25 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography
                fontWeight={900}
                sx={{
                  display: '-webkit-box',
                  WebkitLineClamp: 1,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}
                title={weekTitle}
              >
                {weekTitle}
              </Typography>

              <Stack direction="row" spacing={0} sx={{ mr: -1, mt: -1 }}>
                <Tooltip title="Editar">
                  <span>
                    <IconButton
                      disabled={!canEdit}
                      onClick={() => onEdit(row)}
                      aria-label="Editar pagela"
                      sx={TOUCH_SX}
                    >
                      <Edit fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
                <Tooltip title="Excluir">
                  <IconButton
                    onClick={() => setConfirmOpen(true)}
                    aria-label="Excluir pagela"
                    sx={TOUCH_SX}
                  >
                    <Delete fontSize="small" />
                  </IconButton>
                </Tooltip>
              </Stack>
            </Stack>

            <Stack
              direction="row"
              spacing={0.75}
              alignItems="center"
              sx={{ color: 'text.secondary' }}
            >
              <EventNote fontSize="small" />
              <Typography variant="caption">
                Registro: {formatPtBrDate(row.referenceDate)}
              </Typography>
            </Stack>

            {authorship && (
              <Typography variant="caption" color="text.secondary" data-testid="pagela-authorship">
                {authorship}
              </Typography>
            )}

            <Divider sx={{ display: { xs: 'none', sm: 'block' } }} />

            <Chips />

            {row.notes && (
              <Typography variant="body2" sx={{ mt: 0.5 }}>
                {row.notes}
              </Typography>
            )}
          </Stack>
        </CardContent>
      </Card>

      <DeleteConfirmDialog
        data-testid="pagela-teacher-delete-dialog"
        open={confirmOpen}
        title={weekTitle}
        onClose={() => (busy ? null : setConfirmOpen(false))}
        onConfirm={async () => {
          if (busy) return;
          try {
            setBusy(true);
            await onDelete(row);
            setConfirmOpen(false);
          } finally {
            setBusy(false);
          }
        }}
      />
    </>
  );
}
