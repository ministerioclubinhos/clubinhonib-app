import React from 'react';
import {
  Box,
  Paper,
  Typography,
  Alert,
  AlertTitle,
  CircularProgress,
  Button,
  useTheme,
  useMediaQuery,
  Grid2,
  Chip,
  Collapse,
} from '@mui/material';
import { Refresh, Block, PersonOff, ExpandMore, ExpandLess } from '@mui/icons-material';
import { useWeekCheck, useCurrentWeek } from '../hooks';
import { CLUBS_PAGE_SIZE } from '../constants';
import type { WeekListFilters } from '../types';
import { ClubsListTable } from './ClubsListTable';
import { NoClubsMessage } from './NoClubsMessage';
import { WeekNavigationHeader } from './WeekNavigationHeader';
import { SummaryCards } from './SummaryCards';
import { ChildrenStatisticsCard } from './ChildrenStatisticsCard';
import { CriticalAlerts } from './CriticalAlerts';
import dayjs from 'dayjs';
import weekOfYear from 'dayjs/plugin/weekOfYear';
import 'dayjs/locale/pt-br';

dayjs.extend(weekOfYear);
dayjs.locale('pt-br');

const weekdayNames: Record<string, string> = {
  MONDAY: 'Segunda-feira',
  TUESDAY: 'Terça-feira',
  WEDNESDAY: 'Quarta-feira',
  THURSDAY: 'Quinta-feira',
  FRIDAY: 'Sexta-feira',
  SATURDAY: 'Sábado',
  SUNDAY: 'Domingo',
  monday: 'Segunda-feira',
  tuesday: 'Terça-feira',
  wednesday: 'Quarta-feira',
  thursday: 'Quinta-feira',
  friday: 'Sexta-feira',
  saturday: 'Sábado',
  sunday: 'Domingo',
};

const academicWeekToCalendarWeek = (
  academicWeek: number,
  academicYear: number,
  periodStartDate: string | null
): { year: number; week: number } | null => {
  if (!periodStartDate) return null;

  const startDate = dayjs(periodStartDate).startOf('week');
  const targetDate = startDate.add((academicWeek - 1) * 7, 'days');

  return {
    year: targetDate.year(),
    week: targetDate.week(),
  };
};

export const ControlDashboard: React.FC = () => {
  const theme = useTheme();

  const { data: currentWeekInfo } = useCurrentWeek();

  const [academicYear, setAcademicYear] = React.useState<number | null>(
    currentWeekInfo?.academicYear || null
  );
  const [academicWeek, setAcademicWeek] = React.useState<number | null>(
    currentWeekInfo?.academicWeek || null
  );

  const [expandedClubs, setExpandedClubs] = React.useState<Set<string>>(new Set());
  const [expandedInactiveInfo, setExpandedInactiveInfo] = React.useState(false);
  const [clubsPage, setClubsPage] = React.useState(1);
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [clubsLimit, setClubsLimit] = React.useState<number>(
    isMobile ? CLUBS_PAGE_SIZE.mobile : CLUBS_PAGE_SIZE.desktop
  );

  const [statusFilter, setStatusFilter] = React.useState<string>('all');
  const [severityFilter, setSeverityFilter] = React.useState<string>('all');
  const [weekdayFilter, setWeekdayFilter] = React.useState<string>('all');
  const [hasProblemsFilter, setHasProblemsFilter] = React.useState<boolean | null>(null);
  const listFilters = React.useMemo<WeekListFilters>(
    () => ({
      ...(statusFilter !== 'all' && { status: statusFilter }),
      ...(severityFilter !== 'all' && { severity: severityFilter }),
      ...(weekdayFilter !== 'all' && { weekday: weekdayFilter }),
      ...(hasProblemsFilter !== null && { hasProblems: hasProblemsFilter }),
    }),
    [statusFilter, severityFilter, weekdayFilter, hasProblemsFilter]
  );

  const { data, isLoading, error, refetch } = useWeekCheck(
    academicYear !== null ? academicYear : undefined,
    academicWeek !== null ? academicWeek : undefined,
    clubsPage,
    clubsLimit,
    listFilters
  );

  React.useEffect(() => {
    if (data?.year && data?.week) {
      const yearNum = typeof data.year === 'string' ? parseInt(data.year) : data.year;
      const weekNum = typeof data.week === 'string' ? parseInt(data.week) : data.week;

      if (academicYear !== yearNum || academicWeek !== weekNum) {
        setAcademicYear(yearNum);
        setAcademicWeek(weekNum);
      }
    } else if (
      (academicYear === null || academicWeek === null) &&
      currentWeekInfo?.academicYear &&
      currentWeekInfo?.academicWeek
    ) {
      setAcademicYear(currentWeekInfo.academicYear);
      setAcademicWeek(currentWeekInfo.academicWeek);
    }
  }, [
    data?.year,
    data?.week,
    currentWeekInfo?.academicYear,
    currentWeekInfo?.academicWeek,
    academicYear,
    academicWeek,
  ]);

  const calendarWeek = React.useMemo(() => {
    if (!academicYear || !academicWeek || !currentWeekInfo?.periodStartDate) {
      const now = dayjs();
      return { year: now.year(), week: now.week() };
    }

    const converted = academicWeekToCalendarWeek(
      academicWeek,
      academicYear,
      currentWeekInfo.periodStartDate
    );

    return converted || { year: dayjs().year(), week: dayjs().week() };
  }, [academicYear, academicWeek, currentWeekInfo?.periodStartDate]);

  const isCurrentWeek = React.useMemo(() => {
    if (!currentWeekInfo?.academicYear || !currentWeekInfo?.academicWeek) return false;
    if (academicYear === null || academicWeek === null) return true;
    return (
      academicYear === currentWeekInfo.academicYear && academicWeek === currentWeekInfo.academicWeek
    );
  }, [academicYear, academicWeek, currentWeekInfo]);

  React.useEffect(() => {
    setClubsPage(1);
    setExpandedClubs(new Set());
  }, [academicYear, academicWeek]);

  // O back já devolve a lista filtrada e paginada.
  // Outra semana também recomeça da primeira página.
  React.useEffect(() => {
    setClubsPage(1);
    setExpandedClubs(new Set());
  }, [academicYear, academicWeek]);

  // Mudar o filtro volta para a primeira página: a lista nova pode ser menor que a atual.
  function changeFilter(apply: () => void) {
    apply();
    setClubsPage(1);
    setExpandedClubs(new Set());
  }

  const clubsToDisplay = data?.clubs ?? [];

  const currentWeekData = data?.currentWeek || currentWeekInfo;

  const toggleExpanded = (clubId: string) => {
    const newSet = new Set(expandedClubs);
    if (newSet.has(clubId)) {
      newSet.delete(clubId);
    } else {
      newSet.add(clubId);
    }
    setExpandedClubs(newSet);
  };

  const handlePrevWeek = () => {
    if (academicWeek !== null && academicWeek > 1) {
      setAcademicWeek(academicWeek - 1);
      return;
    }

    // Semana 1 é o início do ano letivo: não há semana anterior para onde ir.
    if (academicWeek === 1 && academicYear !== null) return;

    if (currentWeekInfo?.academicYear && currentWeekInfo?.academicWeek) {
      if (currentWeekInfo.academicWeek > 1) {
        setAcademicYear(currentWeekInfo.academicYear);
        setAcademicWeek(currentWeekInfo.academicWeek - 1);
      }
    }
  };

  const handleNextWeek = () => {
    if (academicWeek !== null) {
      setAcademicWeek(academicWeek + 1);
    } else {
      if (currentWeekInfo?.academicYear && currentWeekInfo?.academicWeek) {
        setAcademicYear(currentWeekInfo.academicYear);
        setAcademicWeek(currentWeekInfo.academicWeek + 1);
      }
    }
  };

  const handleGoToCurrent = () => {
    if (currentWeekInfo?.academicYear && currentWeekInfo?.academicWeek) {
      setAcademicYear(currentWeekInfo.academicYear);
      setAcademicWeek(currentWeekInfo.academicWeek);
    } else {
      if (data?.currentWeek?.academicYear && data?.currentWeek?.academicWeek) {
        setAcademicYear(data.currentWeek.academicYear);
        setAcademicWeek(data.currentWeek.academicWeek);
      }
    }
  };
  if (isLoading) {
    return (
      <Box
        data-testid="club-control-control-dashboard"
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          py: 8,
        }}
      >
        <CircularProgress size={60} />
        <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
          Carregando dados de controle...
        </Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Paper
        data-testid="club-control-control-dashboard"
        elevation={0}
        sx={{
          p: { xs: 2, sm: 3 },
          borderRadius: 3,
          border: `2px solid ${theme.palette.error.main}`,
        }}
      >
        <Alert severity="error" sx={{ borderRadius: 2, mb: 2 }}>
          <AlertTitle>Não foi possível carregar o painel</AlertTitle>
          Verifique sua conexão e tente novamente. Se o problema continuar, procure o suporte
          responsável.
        </Alert>

        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
          <Button
            variant="contained"
            onClick={() => refetch()}
            startIcon={<Refresh />}
            sx={{ minHeight: 44 }}
          >
            Tentar Novamente
          </Button>
        </Box>
      </Paper>
    );
  }

  if (!data) {
    return (
      <Alert
        data-testid="club-control-control-dashboard"
        severity="warning"
        sx={{ borderRadius: 2 }}
      >
        <AlertTitle>⚠️ Nenhum Dado Disponível</AlertTitle>
        Não há dados disponíveis para esta semana.
      </Alert>
    );
  }

  const weekStart = dayjs().year(calendarWeek.year).week(calendarWeek.week).startOf('week');
  const weekEnd = dayjs().year(calendarWeek.year).week(calendarWeek.week).endOf('week');

  const hasClubs = data.clubs && data.clubs.length > 0;

  const totalChildren = hasClubs
    ? data.clubs.reduce((sum, club) => sum + club.children.total, 0)
    : 0;
  const childrenWithPagela = hasClubs
    ? data.clubs.reduce((sum, club) => sum + club.children.withPagela, 0)
    : 0;
  const childrenMissing = totalChildren - childrenWithPagela;
  const overallCompleteness = totalChildren > 0 ? (childrenWithPagela / totalChildren) * 100 : 100;

  const criticalAlerts =
    data?.criticalAlerts ||
    (hasClubs
      ? data.clubs
          .filter((club) => club.status === 'missing' && club.children.total > 5)
          .map((club) => ({
            clubId: club.clubId,
            clubNumber: club.clubNumber,
            message: `Clube ${club.clubNumber} sem nenhuma pagela`,
            missingChildren: club.children.total,
          }))
      : []);

  return (
    <Box data-testid="club-control-control-dashboard" sx={{ px: { xs: 1, sm: 2, md: 0 } }}>
      <WeekNavigationHeader
        academicWeek={academicWeek}
        academicYear={academicYear}
        calendarWeek={calendarWeek}
        weekStart={weekStart}
        weekEnd={weekEnd}
        isCurrentWeek={isCurrentWeek}
        isWithinPeriod={currentWeekData?.isWithinPeriod}
        onPrevWeek={handlePrevWeek}
        onNextWeek={handleNextWeek}
        onGoToCurrent={handleGoToCurrent}
        onRefresh={() => refetch()}
      />

      <SummaryCards
        summary={data.summary}
        overallCompleteness={overallCompleteness}
        childrenWithPagela={childrenWithPagela}
        totalChildren={totalChildren}
      />

      <ChildrenStatisticsCard
        totalChildren={totalChildren}
        childrenWithPagela={childrenWithPagela}
        childrenMissing={childrenMissing}
      />

      {(data.inactiveClubs && data.inactiveClubs.length > 0) ||
      (data.childrenNotAttending && data.childrenNotAttending.total > 0) ? (
        <Paper
          elevation={0}
          sx={{
            mb: 3,
            borderRadius: 2,
            border: `1px solid ${theme.palette.divider}`,
            overflow: 'hidden',
          }}
        >
          <Collapse in={expandedInactiveInfo}>
            <Box sx={{ p: { xs: 1.5, sm: 2 } }}>
              <Grid2 container spacing={{ xs: 2, sm: 2 }}>
                {data.inactiveClubs && data.inactiveClubs.length > 0 && (
                  <Grid2 size={{ xs: 12, md: 6 }}>
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: { xs: 0.75, sm: 1 },
                        mb: { xs: 1, sm: 1.5 },
                      }}
                    >
                      <Block
                        sx={{
                          fontSize: { xs: 18, sm: 20 },
                          color: theme.palette.warning.main,
                          flexShrink: 0,
                        }}
                      />
                      <Typography
                        variant="subtitle2"
                        fontWeight="bold"
                        color="warning.main"
                        sx={{ fontSize: { xs: '0.875rem', sm: '1rem' } }}
                      >
                        Clubinhos Desativados ({data.inactiveClubs.length})
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: { xs: 0.5, sm: 0.5 } }}>
                      {data.inactiveClubs.map((club) => (
                        <Chip
                          key={club.clubId}
                          label={`#${club.clubNumber} - ${weekdayNames[club.weekday] || club.weekday}`}
                          size="small"
                          sx={{
                            bgcolor: `${theme.palette.warning.main}20`,
                            color: theme.palette.warning.main,
                            fontWeight: 600,
                            fontSize: { xs: '0.7rem', sm: '0.75rem' },
                            height: { xs: 24, sm: 28 },
                          }}
                        />
                      ))}
                    </Box>
                  </Grid2>
                )}
                {data.childrenNotAttending && data.childrenNotAttending.total > 0 && (
                  <Grid2 size={{ xs: 12, md: 6 }}>
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: { xs: 0.75, sm: 1 },
                        mb: { xs: 1, sm: 1.5 },
                      }}
                    >
                      <PersonOff
                        sx={{
                          fontSize: { xs: 18, sm: 20 },
                          color: theme.palette.error.main,
                          flexShrink: 0,
                        }}
                      />
                      <Typography
                        variant="subtitle2"
                        fontWeight="bold"
                        color="error.main"
                        sx={{ fontSize: { xs: '0.875rem', sm: '1rem' } }}
                      >
                        Crianças que Não Frequentam Mais ({data.childrenNotAttending.total})
                      </Typography>
                    </Box>
                    {data.childrenNotAttending.list &&
                      data.childrenNotAttending.list.length > 0 && (
                        <Box
                          sx={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: { xs: 0.5, sm: 0.5 },
                            maxHeight: { xs: 120, sm: 150 },
                            overflowY: 'auto',
                          }}
                        >
                          {data.childrenNotAttending.list.slice(0, 10).map((child) => (
                            <Typography
                              key={child.childId}
                              variant="body2"
                              color="text.secondary"
                              sx={{ fontSize: { xs: '0.75rem', sm: '0.875rem' } }}
                            >
                              • {child.childName}
                            </Typography>
                          ))}
                          {data.childrenNotAttending.list.length > 10 && (
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              sx={{
                                fontStyle: 'italic',
                                fontSize: { xs: '0.7rem', sm: '0.75rem' },
                              }}
                            >
                              ... e mais {data.childrenNotAttending.list.length - 10} criança(s)
                            </Typography>
                          )}
                        </Box>
                      )}
                  </Grid2>
                )}
              </Grid2>
            </Box>
          </Collapse>
          <Box
            sx={{
              px: { xs: 1.5, sm: 2 },
              py: { xs: 1, sm: 1.25 },
              bgcolor: theme.palette.grey[50],
              borderTop: `1px solid ${theme.palette.divider}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              cursor: 'pointer',
              gap: 1,
            }}
            onClick={() => setExpandedInactiveInfo(!expandedInactiveInfo)}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: { xs: 0.75, sm: 1 },
                flex: 1,
                minWidth: 0,
              }}
            >
              <Block
                sx={{
                  fontSize: { xs: 16, sm: 18 },
                  color: theme.palette.text.secondary,
                  flexShrink: 0,
                }}
              />
              <Typography
                variant="body2"
                color="text.secondary"
                fontWeight={600}
                sx={{
                  fontSize: { xs: '0.75rem', sm: '0.875rem' },
                  lineHeight: { xs: 1.3, sm: 1.5 },
                  wordBreak: 'break-word',
                }}
              >
                {data.inactiveClubs?.length || 0} clubinho(s) desativado(s) •{' '}
                {data.childrenNotAttending?.total || 0} criança(s) não frequentam mais
              </Typography>
            </Box>
            <Box sx={{ flexShrink: 0 }}>
              {expandedInactiveInfo ? (
                <ExpandLess sx={{ fontSize: { xs: 20, sm: 24 } }} />
              ) : (
                <ExpandMore sx={{ fontSize: { xs: 20, sm: 24 } }} />
              )}
            </Box>
          </Box>
        </Paper>
      ) : null}

      <CriticalAlerts alerts={criticalAlerts} />

      {!hasClubs && data.note ? (
        <NoClubsMessage data={data} />
      ) : hasClubs ? (
        <ClubsListTable
          clubs={clubsToDisplay}
          data={data}
          expandedClubs={expandedClubs}
          onToggleExpanded={toggleExpanded}
          statusFilter={statusFilter}
          severityFilter={severityFilter}
          weekdayFilter={weekdayFilter}
          hasProblemsFilter={hasProblemsFilter}
          onStatusFilterChange={(value) => changeFilter(() => setStatusFilter(value))}
          onSeverityFilterChange={(value) => changeFilter(() => setSeverityFilter(value))}
          onWeekdayFilterChange={(value) => changeFilter(() => setWeekdayFilter(value))}
          onHasProblemsFilterChange={(value) => changeFilter(() => setHasProblemsFilter(value))}
          clubsPage={clubsPage}
          clubsLimit={clubsLimit}
          onPageChange={setClubsPage}
          onLimitChange={setClubsLimit}
          onExpandedClubsReset={() => setExpandedClubs(new Set())}
        />
      ) : null}
    </Box>
  );
};
