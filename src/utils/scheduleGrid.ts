import type { SchedulePerformance, StageId } from '../types';
import { filterByFestivalDay } from './festivalTime';
import { getEndDateTime, getEventTiming, parseDateTime, sortByStartTime } from './performanceTime';

export type StageSlot = {
  performance: SchedulePerformance;
  status: 'past' | 'live' | 'next' | 'soon';
  progress: number;
};

type StageColumn = {
  past: StageSlot[];
  live: StageSlot[];
  upcoming: StageSlot[];
};

export function getStageRows(
  performances: SchedulePerformance[],
  festivalDay: string,
  now: Date,
  stageIds: readonly StageId[],
) {
  const columns = new Map<StageId, StageColumn>();
  for (const id of stageIds) columns.set(id, { past: [], live: [], upcoming: [] });

  for (const performance of sortByStartTime(filterByFestivalDay(performances, festivalDay))) {
    const column = columns.get(performance.stageId);
    if (!column) continue;
    const start = parseDateTime(performance.date, performance.startTime);
    const end = getEndDateTime(performance.date, performance.startTime, performance.endTime);
    const { status: phase, progress } = getEventTiming(start, end, now);
    const status = phase === 'upcoming' ? (column.upcoming.length ? 'soon' : 'next') : phase;
    column[phase].push({ performance, status, progress });
  }

  // Work backwards from LIVE for past shows, forwards for the next shows.
  // A stage on a break leaves its LIVE cell empty and keeps its next set aligned.
  const stages = Array.from(columns.values());
  const count = (phase: keyof StageColumn) => Math.max(0, ...stages.map((stage) => stage[phase].length));
  const past = count('past');
  const live = count('live');
  const upcoming = count('upcoming');
  const rows: (StageSlot | null)[][] = Array.from({ length: past + live + upcoming }, (_, index) =>
    stages.map((stage) => {
      if (index < past) {
        const offset = live || upcoming ? past - stage.past.length : 0;
        return stage.past[index - offset] ?? null;
      }
      if (index < past + live) return stage.live[index - past] ?? null;
      return stage.upcoming[index - past - live] ?? null;
    }),
  );
  return { rows, liveRow: live ? past : null };
}
