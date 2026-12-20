import { Stage, SchedulePerformance } from '../types';
import { stageColors } from '../theme/palettes';
import { FAMILY_LABEL } from '../../shared/public-facts';

/** Minimal festival stub until API loads. No offline schedule seed. */
export const festivalInfo = {
  name: 'УЛЕТАЙ',
  year: 2027,
  startDate: '2027-07-07',
  endDate: '2027-07-11',
  location: 'Лагуново, Удмуртия',
  locationShort: 'Удмуртия, с. Лагуново',
  ageRating: FAMILY_LABEL,
};

export const stages: Stage[] = [
  { id: 'ren-tv', name: 'СЦЕНА РЕН ТВ', shortName: 'РЕН ТВ', color: stageColors['ren-tv'] },
  { id: 'south', name: 'ЮЖНАЯ СЦЕНА', shortName: 'Южная', color: stageColors.south },
  { id: 'west', name: 'ЗАПАДНАЯ СЦЕНА', shortName: 'Западная', color: stageColors.west },
];

export const schedulePerformances: SchedulePerformance[] = [];
