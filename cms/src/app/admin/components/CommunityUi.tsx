import Link from 'next/link';
import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Inbox, Star, type LucideIcon } from 'lucide-react';

type Metric = {
  label: string;
  value: number | string;
  Icon: LucideIcon;
  tone?: 'green' | 'violet' | 'amber' | 'red';
  hint?: ReactNode;
  fraction?: number;
};

export function Metrics({ items }: { items: Metric[] }) {
  return (
    <div className="cm-metrics">
      {items.map(({ label, value, Icon, tone, hint, fraction }) => (
        <section key={label} className="cm-metric" data-tone={tone}>
          <div className="cm-between">
            <div>
              <div className="cm-cap">{label}</div>
              <strong>{value.toLocaleString('ru-RU')}</strong>
            </div>
            <span className="cm-icon">
              <Icon size={20} aria-hidden />
            </span>
          </div>
          {hint && <div className="cm-note">{hint}</div>}
          {fraction !== undefined && (
            <div className="cm-track" aria-hidden>
              <span style={{ width: Math.min(100, Math.max(0, fraction * 100)) + '%' }} />
            </div>
          )}
        </section>
      ))}
    </div>
  );
}

export function Stars({ value }: { value: number }) {
  return (
    <span className="cm-stars" role="img" aria-label={value + ' из 5'}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={15}
          aria-hidden
          fill={n <= value ? 'currentColor' : 'none'}
          data-empty={n > value}
        />
      ))}
    </span>
  );
}

export function EmptyInbox({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="cm-empty">
      <span className="cm-icon">
        <Inbox size={24} aria-hidden />
      </span>
      <strong>{title}</strong>
      {children}
    </div>
  );
}

export function Pagination({
  page,
  pages,
  href,
}: {
  page: number;
  pages: number;
  href: (n: number) => string;
}) {
  if (pages <= 1) return null;
  return (
    <nav className="cm-pager" aria-label="Страницы">
      {page > 1 && (
        <Link className="btn-secondary" href={href(page - 1)}>
          <ChevronLeft size={15} /> Назад
        </Link>
      )}
      <span>
        {page} из {pages}
      </span>
      {page < pages && (
        <Link className="btn-secondary" href={href(page + 1)}>
          Далее <ChevronRight size={15} />
        </Link>
      )}
    </nav>
  );
}
