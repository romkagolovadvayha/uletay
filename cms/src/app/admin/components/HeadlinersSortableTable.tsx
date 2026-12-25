'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { GripVertical, Pencil, X } from 'lucide-react';
import { useRef, useState, useTransition, type ReactNode } from 'react';
import { useContentRevision, useUpdateContentRevision } from './ContentRevision';
import { deleteHeadlinerAction, reorderHeadlinersAction } from '../actions';
import { DeleteButton } from './DeleteButton';
import { ProgramImage, catalogPage } from './ProgramList';
import { formatHeadlinerYears } from '@/lib/headliner-helpers';
import type { Headliner } from '@/types';

type Row = { id: string; name: string; imageSrc?: string };
type Artist = Pick<Headliner, 'id' | 'name' | 'years' | 'genres'> &
  Row & { hasBio: boolean; hasEvents: boolean; uploaded: boolean };

export type CatalogProps<T extends Row> = {
  items: T[];
  listHref: string;
  sortable: boolean;
  page?: string;
};

export function CatalogTable<T extends Row>({
  items,
  listHref,
  sortable,
  page,
  reorder,
  remove,
  titles,
  cells,
  detail,
  canDelete,
}: CatalogProps<T> & {
  reorder: typeof reorderHeadlinersAction;
  remove: typeof deleteHeadlinerAction;
  titles: string[];
  cells: (row: T, editHref: string) => ReactNode;
  detail?: (row: T) => ReactNode;
  canDelete?: (row: T) => boolean;
}) {
  const revision = useContentRevision();
  const updateRevision = useUpdateContentRevision();
  const router = useRouter();
  const [rows, setRows] = useState(items);
  const [drag, setDrag] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();
  const [position, setPosition] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const rank = useRef<HTMLInputElement>(null);
  const { offset, limit } = catalogPage(rows.length, page);

  function move(from: number, to: number) {
    if (!sortable || pending || from === to || !Number.isInteger(to) || to < 0 || to >= rows.length)
      return;
    const next = rows.slice();
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setRows(next);
    setError('');
    startTransition(async () => {
      try {
        const result = await reorder(
          next.map((row) => row.id),
          revision,
        );
        if (result.ok) {
          updateRevision(result.revision);
          router.refresh();
          return;
        }
        setError(result.error);
      } catch {
        setError('Не удалось сохранить порядок. Попробуйте ещё раз.');
      }
      setRows(rows);
    });
  }

  function clearDrag() {
    setDrag(null);
    setOver(null);
  }

  return (
    <>
      {pending && (
        <div className="program-saving" role="status">
          Сохраняем порядок…
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <table className="data-table responsive-table program-table">
        <thead>
          <tr>
            {sortable && (
              <th scope="col" aria-label="Порядок">
                №
              </th>
            )}
            {titles.map((title) => (
              <th key={title}>{title}</th>
            ))}
            <th className="program-actions-title">Действия</th>
          </tr>
        </thead>
        <tbody>
          {rows.slice(offset, offset + limit).map((item, i) => {
            const index = offset + i;
            const editHref = listHref + '&edit=' + encodeURIComponent(item.id);
            return (
              <tr
                key={item.id}
                className={
                  drag === index
                    ? 'sortable-row-dragging'
                    : over === index
                      ? 'sortable-row-over'
                      : undefined
                }
                onDragOver={(event) => {
                  if (drag === null) return;
                  event.preventDefault();
                  setOver(index);
                }}
                onDrop={(event) => {
                  if (drag === null) return;
                  event.preventDefault();
                  move(drag, index);
                  clearDrag();
                }}
              >
                {sortable && (
                  <td className="program-order-cell">
                    <button
                      className="program-position"
                      type="button"
                      draggable={!pending}
                      disabled={pending}
                      aria-label={'Переместить «' + item.name + '» с позиции ' + (index + 1)}
                      aria-haspopup="dialog"
                      title="Перетащите или нажмите, чтобы указать номер"
                      onDragStart={(event) => {
                        event.dataTransfer.effectAllowed = 'move';
                        event.dataTransfer.setData('text/plain', item.id);
                        setDrag(index);
                      }}
                      onDragEnd={clearDrag}
                      onClick={() => {
                        if (!rank.current || !dialog.current) return;
                        setPosition(index);
                        rank.current.value = String(index + 1);
                        dialog.current.showModal();
                        rank.current.select();
                      }}
                    >
                      <GripVertical size={16} />
                      {index + 1}
                    </button>
                  </td>
                )}
                <td className="row-title">
                  <Link href={editHref} prefetch={false} className="program-person">
                    <ProgramImage src={item.imageSrc} />
                    <span>
                      {item.name}
                      {detail?.(item)}
                    </span>
                  </Link>
                </td>
                {cells(item, editHref)}
                <td className="row-actions">
                  <Link
                    className="btn-secondary btn-sm"
                    prefetch={false}
                    href={editHref}
                    aria-label={'Изменить · ' + item.name}
                  >
                    <Pencil size={14} /> Изменить
                  </Link>
                  {canDelete && !canDelete(item) ? (
                    <span
                      className="program-pill"
                      title="Чтобы удалить артиста, сначала уберите его из программы"
                    >
                      В программе
                    </span>
                  ) : (
                    <DeleteButton
                      recordName={item.name}
                      action={remove}
                      id={item.id}
                      returnTo={listHref}
                    />
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {sortable && (
        <dialog
          ref={dialog}
          aria-label="Изменить порядок"
          className="program-order-dialog"
          onClose={() => setPosition(null)}
        >
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (rank.current && position !== null) move(position, rank.current.valueAsNumber - 1);
              dialog.current?.close();
            }}
          >
            <div className="program-title">
              <h2>Порядок в каталоге</h2>
              <button
                className="icon-button"
                type="button"
                aria-label="Закрыть"
                onClick={() => dialog.current?.close()}
              >
                <X size={18} />
              </button>
            </div>
            <strong>{position !== null && rows[position]?.name}</strong>
            <label>
              Позиция от 1 до {rows.length}
              <input ref={rank} type="number" inputMode="numeric" min={1} max={rows.length} required />
            </label>
            <div>
              <button className="btn-secondary" type="button" onClick={() => dialog.current?.close()}>
                Отмена
              </button>
              <button className="btn-primary" type="submit">
                Переместить
              </button>
            </div>
          </form>
        </dialog>
      )}
    </>
  );
}

function ArtistYears({ years, festivalYear }: { years: number[]; festivalYear: number }) {
  const others = years.filter((year) => year !== festivalYear);
  return (
    <span className="program-years" title={formatHeadlinerYears(years)}>
      {years.includes(festivalYear) && <span className="program-pill is-purple">{festivalYear}</span>}
      {others.slice(0, 3).join(', ')}
      {!years.length && '—'}
      {others.length > 3 && <small>+{others.length - 3}</small>}
    </span>
  );
}

export function HeadlinersSortableTable({
  festivalYear,
  ...props
}: CatalogProps<Artist> & { festivalYear: number }) {
  return (
    <CatalogTable
      {...props}
      reorder={reorderHeadlinersAction}
      remove={deleteHeadlinerAction}
      titles={['Артист', 'Годы участия', 'Карточка']}
      detail={(item) => <small>{item.genres?.slice(0, 2).join(' · ') || 'Жанры не выбраны'}</small>}
      canDelete={(item) => !item.hasEvents}
      cells={(item) => (
        <>
          <td data-label="Годы участия">
            <ArtistYears years={item.years} festivalYear={festivalYear} />
          </td>
          <td data-label="Карточка">
            <span className="program-tags">
              {item.imageSrc && !item.uploaded && <span className="program-pill">Фото из архива</span>}
              {!item.imageSrc && <span className="program-pill is-warning">Без фото</span>}
              {!item.hasBio && <span className="program-pill is-warning">Без описания</span>}
              {item.imageSrc && item.uploaded && item.hasBio && (
                <span className="program-pill is-green">Фото и описание</span>
              )}
            </span>
          </td>
        </>
      )}
    />
  );
}
