import { useState } from 'react';
import { ExpandLess, ExpandMore, History } from '@mui/icons-material';
import { Box, Button, Chip, Collapse, Paper, Stack, Typography } from '@mui/material';
import { USER_ROLE_LABELS } from '@/features/users/constants';
import { REVIEW_HISTORY_ACTION_COLORS, REVIEW_HISTORY_TEXTS } from '../review-history.constants';
import {
  formatReviewEventDate,
  reviewEventActor,
  reviewEventTitle,
  reviewEventTransition,
  sortReviewHistory,
} from '../review-history.utils';
import type { LessonReviewHistoryPanelProps } from '../types';

/** Chronological, read-only review history: every round stays, with who acted and when. */
export function LessonReviewHistoryPanel({
  lesson,
  'data-testid': testId,
  defaultOpen = false,
}: LessonReviewHistoryPanelProps) {
  const [open, setOpen] = useState(defaultOpen);
  const events = sortReviewHistory(lesson.reviewHistory);

  return (
    <Paper
      data-testid={testId}
      data-count={events.length}
      variant="outlined"
      sx={{ p: { xs: 1.5, md: 2 }, mt: { xs: 2, md: 3 }, borderRadius: 2.5, minWidth: 0 }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        spacing={1}
        sx={{ minWidth: 0 }}
      >
        <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
          <History fontSize="small" color="action" />
          <Typography variant="subtitle2" component="h3" fontWeight={800} sx={{ minWidth: 0 }}>
            {REVIEW_HISTORY_TEXTS.title} ({events.length})
          </Typography>
        </Stack>
        <Button
          data-testid={`${testId}-toggle`}
          size="small"
          aria-expanded={open}
          aria-label={open ? REVIEW_HISTORY_TEXTS.hideLabel : REVIEW_HISTORY_TEXTS.showLabel}
          aria-controls={`${testId}-list`}
          endIcon={open ? <ExpandLess /> : <ExpandMore />}
          onClick={() => setOpen((value) => !value)}
          sx={{ minHeight: 44, textTransform: 'none', flexShrink: 0 }}
        >
          {open ? REVIEW_HISTORY_TEXTS.hide : REVIEW_HISTORY_TEXTS.show}
        </Button>
      </Stack>

      <Collapse in={open} unmountOnExit>
        {events.length === 0 ? (
          <Typography
            data-testid={`${testId}-empty`}
            variant="body2"
            color="text.secondary"
            sx={{ mt: 1 }}
          >
            {REVIEW_HISTORY_TEXTS.empty}
          </Typography>
        ) : (
          <Box
            component="ol"
            id={`${testId}-list`}
            data-testid={`${testId}-list`}
            sx={{ listStyle: 'none', p: 0, m: 0, mt: 1.5 }}
          >
            {events.map((event, index) => {
              const transition = reviewEventTransition(event, lesson.category);
              return (
                <Box
                  component="li"
                  key={event.id}
                  data-testid={`${testId}-item-${event.id}`}
                  data-action={event.action}
                  data-stage={event.stageType ?? ''}
                  sx={{
                    position: 'relative',
                    pl: 2.5,
                    pb: index === events.length - 1 ? 0 : 2,
                    borderLeft: 2,
                    borderColor: 'divider',
                    ml: 0.75,
                    minWidth: 0,
                  }}
                >
                  <Box
                    aria-hidden
                    sx={{
                      position: 'absolute',
                      left: -7,
                      top: 4,
                      width: 12,
                      height: 12,
                      borderRadius: '50%',
                      bgcolor: 'background.paper',
                      border: 2,
                      borderColor: 'primary.main',
                    }}
                  />
                  <Chip
                    size="small"
                    color={REVIEW_HISTORY_ACTION_COLORS[event.action] ?? 'default'}
                    label={reviewEventTitle(event)}
                    sx={{ fontWeight: 700, maxWidth: '100%' }}
                  />
                  {/* Autor e data sempre na linha de baixo: o mesmo desenho em qualquer largura. */}
                  <Stack
                    direction="row"
                    spacing={1}
                    alignItems="baseline"
                    flexWrap="wrap"
                    useFlexGap
                    sx={{ rowGap: 0.25, mt: 0.5 }}
                  >
                    <Typography
                      data-testid={`${testId}-actor-${event.id}`}
                      variant="body2"
                      fontWeight={700}
                      sx={{ overflowWrap: 'anywhere' }}
                    >
                      {reviewEventActor(event)}
                    </Typography>
                    {event.actorRole && (
                      <Typography
                        data-testid={`${testId}-actor-role-${event.id}`}
                        variant="caption"
                        color="text.secondary"
                      >
                        {USER_ROLE_LABELS[event.actorRole]}
                      </Typography>
                    )}
                    <Typography
                      component="time"
                      dateTime={event.createdAt}
                      variant="caption"
                      color="text.secondary"
                    >
                      {formatReviewEventDate(event.createdAt)}
                    </Typography>
                  </Stack>
                  {transition && (
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      component="p"
                      sx={{ mt: 0.5, overflowWrap: 'anywhere' }}
                    >
                      {transition}
                    </Typography>
                  )}
                  {event.note && (
                    <Typography
                      data-testid={`${testId}-note-${event.id}`}
                      variant="body2"
                      sx={{
                        mt: 0.75,
                        p: 1.25,
                        borderRadius: 1.5,
                        bgcolor: 'action.hover',
                        whiteSpace: 'pre-wrap',
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {event.note}
                    </Typography>
                  )}
                </Box>
              );
            })}
          </Box>
        )}
      </Collapse>
    </Paper>
  );
}
