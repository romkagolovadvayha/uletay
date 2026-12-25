import type { ProgramEvent } from '../components/programEvents';
import { favoriteKey } from './favoriteKeys';
import { getEndDateTime, parseDateTime } from './performanceTime';

export type PlanSlot = Pick<ProgramEvent, 'date' | 'startTime' | 'endTime' | 'place'>;
type PlanIdentity = Pick<ProgramEvent, 'kind' | 'id' | 'key' | 'artist'>;
export type PlanChange = PlanIdentity & { previous: PlanSlot; current: PlanSlot; changedAt: number };
export type PlanConflict = { event: ProgramEvent; minutes: number };

function interval(event: ProgramEvent) {
  return {
    event,
    start: parseDateTime(event.date, event.startTime).getTime(),
    end: getEndDateTime(event.date, event.startTime, event.endTime).getTime(),
  };
}

// Dates are calendar dates, including the sets after midnight. Adjacent sets are OK.
function findConflicts(candidate: ProgramEvent, saved: ReturnType<typeof interval>[]): PlanConflict[] {
  const a = interval(candidate);
  const conflicts: PlanConflict[] = [];
  for (const b of saved) {
    if (b.event.key === candidate.key) continue;
    const overlap = Math.min(a.end, b.end) - Math.max(a.start, b.start);
    if (overlap > 0) conflicts.push({ event: b.event, minutes: Math.round(overlap / 60000) });
  }
  return conflicts;
}

export function planConflicts(candidate: ProgramEvent, saved: ProgramEvent[]) {
  return findConflicts(candidate, saved.map(interval));
}

export function planConflictLabels(events: ProgramEvent[]) {
  const saved = events.map(interval);
  const labels = new Map<string, string>();
  for (const event of events) {
    const conflicts = findConflicts(event, saved);
    if (!conflicts.length) continue;
    const first = conflicts[0];
    const extra = conflicts.length > 1 ? ' и ещё ' + (conflicts.length - 1) : '';
    labels.set(event.key, 'Пересечение ' + first.minutes + ' мин · ' + first.event.artist + extra);
  }
  return labels;
}

type StoredSlot = PlanSlot & { artistKey?: string };
export type PlanHistory = { slots: Record<string, StoredSlot>; changes: PlanChange[] };
const HISTORY_LIMIT = 50;

function validSlot(value: unknown): value is PlanSlot {
  if (!value || typeof value !== 'object') return false;
  const slot = value as StoredSlot;
  return (slot.artistKey === undefined || (typeof slot.artistKey === 'string' && slot.artistKey.startsWith('artist:'))) &&
    typeof slot.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(slot.date) &&
    typeof slot.startTime === 'string' && typeof slot.endTime === 'string' && typeof slot.place === 'string' &&
    Number.isFinite(parseDateTime(slot.date, slot.startTime).getTime()) &&
    Number.isFinite(parseDateTime(slot.date, slot.endTime).getTime());
}

function validChange(value: unknown): value is PlanChange {
  if (!value || typeof value !== 'object') return false;
  const change = value as PlanChange;
  return (change.kind === 'performance' || change.kind === 'autograph') &&
    typeof change.id === 'string' && typeof change.artist === 'string' &&
    change.key === change.kind + ':' + change.id && Number.isFinite(change.changedAt) &&
    validSlot(change.previous) && validSlot(change.current);
}

export function readPlanHistory(raw: string | null): PlanHistory {
  try {
    const data = raw ? JSON.parse(raw) : null;
    if (data?.slots && typeof data.slots === 'object' && Array.isArray(data.changes)) {
      return {
        slots: Object.fromEntries(Object.entries(data.slots).filter(([, value]) => validSlot(value))) as PlanHistory['slots'],
        changes: data.changes.filter(validChange).slice(0, HISTORY_LIMIT),
      };
    }
  } catch {
    // A corrupted history must never prevent adding favorites.
  }
  return { slots: {}, changes: [] };
}

export function updatePlanHistory(
  history: PlanHistory,
  events: ProgramEvent[],
  favorites: string[],
  changedAt: number,
  owner: (key: string) => string = key => key,
): PlanHistory {
  const selected = new Set(favorites);
  // Keep the last known slot through temporary gaps in a publication.
  const slots: PlanHistory['slots'] = {};
  for (const [key, slot] of Object.entries(history.slots)) {
    if (selected.has(key) || (slot.artistKey && selected.has(slot.artistKey))) slots[key] = slot;
  }
  const added: PlanChange[] = [];
  for (const event of events) {
    const { date, startTime, endTime, place, kind, id, artist, key } = event;
    const storageKey = favoriteKey(kind, id);
    if (!selected.has(storageKey)) continue;
    const previous = history.slots[storageKey];
    const current = { date, startTime, endTime, place };
    // The derived performance key disappears with the slot. Its artist
    // remains selected until the visitor explicitly removes the favorite.
    slots[storageKey] = kind === 'performance' && event.headlinerId
      ? { ...current, artistKey: owner(favoriteKey('artist', event.headlinerId)) }
      : current;
    if (previous && (previous.date !== date || previous.startTime !== startTime ||
      previous.endTime !== endTime || previous.place !== place)) {
      added.push({ key, kind, id, artist, previous, current, changedAt });
    }
  }
  return {
    slots,
    changes: added.length ? [...added, ...history.changes].slice(0, HISTORY_LIMIT) : history.changes,
  };
}
