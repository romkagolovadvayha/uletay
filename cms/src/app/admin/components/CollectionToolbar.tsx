import Link from 'next/link';
import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import type { AdminTab } from '@/types';
import { adminHref } from '@/lib/admin-navigation';
import { AdminIcon } from './AdminIcon';

export function CollectionToolbar({
  tab,
  query = '',
  addLabel,
  addHref,
  placeholder = 'Поиск по названию…',
  filtered,
  children,
}: {
  tab: AdminTab;
  query?: string;
  addLabel: string;
  addHref?: string;
  placeholder?: string;
  filtered?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="collection-toolbar">
      <form className="collection-filters" method="get" action="/admin">
        <input type="hidden" name="tab" value={tab} />
        <label className="collection-search">
          <span className="visually-hidden">Поиск в списке</span>
          <AdminIcon name="search" size={18} />
          <input type="search" name="q" defaultValue={query} placeholder={placeholder} />
        </label>
        {children}
        <button type="submit" className="btn-secondary">
          Найти
        </button>
        {filtered && (
          <Link className="filter-reset" href={adminHref(tab)}>
            Сбросить
          </Link>
        )}
      </form>
      <Link className="btn-primary" href={addHref ?? adminHref(tab, { edit: 'new' })}>
        <Plus size={16} /> Добавить {addLabel.toLocaleLowerCase('ru')}
      </Link>
    </div>
  );
}
