import Link from 'next/link';
import { ChevronLeft, ChevronRight, ImageOff, SearchX } from 'lucide-react';

export function ProgramImage({ src }: { src?: string }) {
  if (!src)
    return (
      <span className="program-missing-image" role="img" aria-label="Нет фото">
        <ImageOff size={17} />
      </span>
    );
  return <img className="list-thumb" loading="lazy" width={40} height={40} src={src} alt="" />;
}

export function ProgramViews({
  label,
  views,
}: {
  label: string;
  views: { label: string; count: number; href: string; active: boolean }[];
}) {
  return (
    <nav className="program-views" aria-label={label}>
      {views.map(({ label, count, href, active }) => (
        <Link key={href} prefetch={false} href={href} aria-current={active ? 'page' : undefined}>
          {label}
          <span>{count}</span>
        </Link>
      ))}
    </nav>
  );
}

export function ProgramEmpty({
  filtered,
  href,
  message,
}: {
  filtered: boolean;
  href: string;
  message: string;
}) {
  return (
    <div className="program-empty">
      <SearchX size={26} aria-hidden />
      <strong>{filtered ? 'Нет совпадений' : message}</strong>
      {filtered && (
        <Link className="btn-secondary btn-sm" href={href}>
          Сбросить фильтры
        </Link>
      )}
    </div>
  );
}

const PAGE_SIZE = 20;

export function catalogPage(total: number, value?: string) {
  const last = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const current = Math.min(last, Math.max(1, Math.floor(Number(value)) || 1));
  return { current, last, offset: (current - 1) * PAGE_SIZE, limit: PAGE_SIZE };
}

export function ProgramPager({ total, page, href }: { total: number; page?: string; href: string }) {
  const { current, last, offset, limit } = catalogPage(total, page);
  if (last === 1) return null;
  const pages = Array.from({ length: last }, (_, i) => i + 1).filter(
    (n) => n === 1 || n === last || Math.abs(n - current) <= 1,
  );
  const link = (n: number) => (n === 1 ? href : href + '&page=' + n);
  return (
    <nav className="program-pager" aria-label="Страницы каталога">
      <span>
        {offset + 1}–{Math.min(total, offset + limit)} из {total}
      </span>
      <div>
        {current > 1 && (
          <Link prefetch={false} href={link(current - 1)} aria-label="Предыдущая страница">
            <ChevronLeft size={16} />
          </Link>
        )}
        {pages.map((n, i) => (
          <span key={n}>
            {i > 0 && n - pages[i - 1] > 1 && <span aria-hidden>…</span>}
            <Link
              prefetch={false}
              href={link(n)}
              aria-label={'Страница ' + n}
              aria-current={current === n ? 'page' : undefined}
            >
              {n}
            </Link>
          </span>
        ))}
        {current < last && (
          <Link prefetch={false} href={link(current + 1)} aria-label="Следующая страница">
            <ChevronRight size={16} />
          </Link>
        )}
      </div>
    </nav>
  );
}

type Slot = { date: string; startTime: string; endTime: string; stageId: string; headlinerId: string };

export function slotBounds(slot: Slot) {
  const start = Date.parse(slot.date + 'T' + slot.startTime + 'Z');
  let end = Date.parse(slot.date + 'T' + slot.endTime + 'Z');
  if (end < start) end += 86_400_000;
  return { start, end, duration: (end - start) / 60_000 };
}

export function slotsOverlap(a: Slot, b: Slot) {
  if (a.stageId !== b.stageId && (!a.headlinerId || a.headlinerId !== b.headlinerId)) return false;
  const one = slotBounds(a);
  const two = slotBounds(b);
  return one.start < two.end && two.start < one.end;
}

export function slotDate(date: string, long = false) {
  const value = new Date(date + 'T00:00:00Z');
  if (Number.isNaN(value.getTime())) return date;
  return value.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: long ? 'long' : 'short',
    weekday: long ? 'long' : 'short',
    timeZone: 'UTC',
    ...(long ? { year: 'numeric' } : {}),
  });
}
