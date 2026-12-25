import type { ProgramEvent } from '../components/programEvents';

type EventRef = Pick<ProgramEvent, 'kind'|'id'>;

// Only reference public event IDs. Never serialize a profile or device data.
function ref(event: EventRef) {
  return (event.kind === 'autograph' ? 'a' : 'p') + encodeURIComponent(event.id);
}
export function encodePlan(year: number, events: EventRef[]) {
  return [year, ...events.map(ref)].join(',');
}
export function comparePlan(program: ProgramEvent[], year: number, token: unknown) {
  if (typeof token !== 'string' || token.length > 32000) return;
  const [season,...keys] = token.split(',');
  if (season !== String(year) || !keys.length || keys.some(key => !/^[ap].+/.test(key))) return;
  const ids = new Set(keys);
  const friend = program.filter(event => ids.has(ref(event)));
  const common = friend.filter(event => event.saved);
  return {friend, common, unavailable: ids.size - friend.length};
}
export function planPages(events: ProgramEvent[]) {
  const pages: ProgramEvent[][] = [];
  for (const event of events) {
    let last = pages.at(-1);
    if (!last || last[0].day !== event.day || last.length >= 8) {
      last = [];
      pages.push(last);
    }
    last.push(event);
  }
  return pages;
}
