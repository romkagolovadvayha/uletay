import { ArrowLeft, CalendarDays, Clock3, Pencil, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { matchesAdminSearch, adminHref } from '@/lib/admin-navigation';
import { resolveAdminImageSrc } from '@/lib/resolve-admin-image';
import type { AutographSession, Headliner, SchedulePerformance, Stage } from '@/types';
import {
  deleteScheduleAction,
  upsertScheduleAction,
  deleteAutographAction,
  upsertAutographAction,
} from '../actions';
import { EditorForm, SaveBar } from './EditorForm';
import { CollectionToolbar } from './CollectionToolbar';
import { ContentRevision } from './ContentRevision';
import { DeleteButton } from './DeleteButton';
import { ProgramSlotFields } from './ProgramSlotFields';
import {
  ProgramEmpty,
  ProgramImage,
  ProgramViews,
  slotDate,
  slotBounds,
  slotsOverlap,
} from './ProgramList';

type Entry = SchedulePerformance & AutographSession;

export type ProgramProps = {
  items: Entry[];
  stages: Stage[];
  headliners: Headliner[];
  editId?: string;
  query?: string;
  stageFilter?: string;
  dateFilter?: string;
  status?: string;
  festivalYear?: number;
  yearFilter?: string;
};

function identifyOverlaps(items: Entry[]) {
  const sorted = items.map((item) => ({ item, ...slotBounds(item) })).sort((a, b) => a.start - b.start);
  const overlaps = new Set<string>();
  sorted.forEach((a, i) => {
    for (let j = i + 1; j < sorted.length && sorted[j].start < a.end; j++) {
      const b = sorted[j];
      if (!slotsOverlap(a.item, b.item)) continue;
      overlaps.add(a.item.id);
      overlaps.add(b.item.id);
    }
  });
  return overlaps;
}

export function ScheduleEditor(props: ProgramProps) {
  return <ProgramEditor {...props} tab="schedule" />;
}

export function ProgramEditor({
  items,
  stages,
  headliners,
  editId,
  query = '',
  stageFilter,
  dateFilter: selectedDate,
  status,
  festivalYear,
  yearFilter,
  tab,
}: ProgramProps & { tab: 'schedule' | 'autographs' }) {
  const shows = tab === 'schedule';
  const kind = shows ? 'Выступление' : 'Автограф-сессию';
  const category = shows ? 'competition' : 'no-location';
  const filter = status === 'overlap' || status === category ? status : undefined;
  const year = yearFilter && /^\d{4}$/.test(yearFilter) ? yearFilter : undefined;
  const dateFilter =
    selectedDate && year && !selectedDate.startsWith(year + '-') ? undefined : selectedDate;
  const filters = { q: query, stage: stageFilter, year, date: dateFilter, status: filter };
  const listHref = adminHref(tab, filters);
  const isNew = editId === 'new';
  const editing = items.find((item) => item.id === editId);
  if (editId && !isNew && !editing)
    return (
      <section className="panel">
        <h2>Запись не найдена</h2>
        <Link href={listHref} className="btn-secondary">
          К списку
        </Link>
      </section>
    );

  if (editId) {
    const artists = headliners.map((item) => ({
      id: item.id,
      name: item.name,
      aliases: item.alternateNames?.join(' '),
      previewSrc: resolveAdminImageSrc(item.imageUrl, item.name),
    }));
    return (
      <>
        <Link className="editor-back" href={listHref}>
          <ArrowLeft size={16} /> {shows ? 'К расписанию' : 'К автограф-сессиям'}
        </Link>
        <EditorForm
          key={editId}
          action={shows ? upsertScheduleAction : upsertAutographAction}
          className="panel editor-panel program-form"
        >
          <ContentRevision />
          <input type="hidden" name="_returnTo" value={listHref} />
          <input type="hidden" name="isNew" value={isNew ? '1' : '0'} />
          {editing && <input type="hidden" name="id" value={editing.id} />}
          <div className="panel-heading">
            <div>
              <h2>{editing?.artist || (shows ? 'Новое выступление' : 'Новая автограф-сессия')}</h2>
              <p>Местное время фестиваля, UTC+4{shows ? '. Длительность до 60 минут.' : '.'}</p>
            </div>
          </div>
          <ProgramSlotFields
            key={editId}
            rows={items}
            stages={stages}
            artists={artists}
            editing={editing}
            shows={shows}
            stageFilter={stageFilter}
            dateFilter={dateFilter}
          />
          <SaveBar
            cancelHref={listHref}
            label={isNew ? (shows ? 'Добавить выступление' : 'Добавить сессию') : undefined}
          />
        </EditorForm>
      </>
    );
  }

  const artists = new Map(headliners.map((item) => [item.id, item]));
  const stageMap = new Map<string, Stage>(stages.map((stage) => [stage.id, stage]));
  const overlaps = identifyOverlaps(items);
  const years = [
    ...new Set([
      ...items.map((item) => item.date.slice(0, 4)),
      ...(festivalYear ? [String(festivalYear)] : []),
    ]),
  ]
    .sort()
    .reverse();
  const inSeason = year ? items.filter((item) => item.date.startsWith(year + '-')) : items;
  const dates = [...new Set(inSeason.map((item) => item.date).filter(Boolean))].sort(
    (a, b) => b.slice(0, 4).localeCompare(a.slice(0, 4)) || a.localeCompare(b),
  );
  const matched = inSeason.filter((item) => {
    const stage = stageMap.get(item.stageId);
    return (
      (!stageFilter || stageFilter === item.stageId) &&
      matchesAdminSearch(
        query,
        item.artist,
        artists.get(item.headlinerId)?.alternateNames?.join(' '),
        item.location,
        stage?.shortName,
        stage?.name,
        item.date,
        item.startTime,
      )
    );
  });
  const withStatus = (item: Entry) =>
    filter === 'overlap'
      ? overlaps.has(item.id)
      : filter === category
        ? shows
          ? item.isCompetition
          : !item.location?.trim()
        : true;
  const visible = matched.filter(withStatus);
  const rows = visible
    .filter((item) => !dateFilter || item.date === dateFilter)
    .sort((a, b) => a.startTime.localeCompare(b.startTime) || a.stageId.localeCompare(b.stageId));
  const filtered = Boolean(query || year || stageFilter || dateFilter || filter);
  const dateTabs = dates.length <= 7;
  const differentYears = new Set(dates.map((date) => date.slice(0, 4))).size > 1;
  return (
    <div className="program-workspace">
      <CollectionToolbar
        key={listHref}
        tab={tab}
        query={query}
        addLabel={kind}
        addHref={listHref + '&edit=new'}
        filtered={filtered}
        placeholder={shows ? 'Артист, сцена или время' : 'Артист, место или время'}
      >
        <label>
          <span className="visually-hidden">Сцена</span>
          <select name="stage" defaultValue={stageFilter ?? ''}>
            <option value="">Все сцены</option>
            {stages.map((stage) => (
              <option key={stage.id} value={stage.id}>
                {stage.shortName}
              </option>
            ))}
          </select>
        </label>
        {(years.length > 1 || year) && (
          <label>
            <span className="visually-hidden">Год</span>
            <select name="year" defaultValue={year ?? ''}>
              <option value="">Все годы</option>
              {years.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
        )}
        {!dateTabs ? (
          <label>
            <span className="visually-hidden">Дата</span>
            <select name="date" defaultValue={dateFilter || ''}>
              <option value="">Все даты</option>
              {dates.map((date) => (
                <option key={date} value={date}>
                  {date.split('-').reverse().join('.')}
                </option>
              ))}
            </select>
          </label>
        ) : (
          dateFilter && <input type="hidden" name="date" value={dateFilter} />
        )}
        <label>
          <span className="visually-hidden">Тип события</span>
          <select name="status" defaultValue={filter ?? ''}>
            <option value="">{shows ? 'Все выступления' : 'Все встречи'}</option>
            <option value={category}>{shows ? 'Только конкурсные' : 'Без места встречи'}</option>
            <option value="overlap">
              Пересечения ({matched.filter((item) => overlaps.has(item.id)).length})
            </option>
          </select>
        </label>
      </CollectionToolbar>
      <section className="panel collection-panel program-catalog">
        <div className="panel-heading">
          <div className="program-title">
            <h2>{shows ? 'Программа выступлений' : 'Встречи с артистами'}</h2>
            <span className="count-badge">{rows.length}</span>
          </div>
          <span className="program-subtle">
            <Clock3 size={14} /> Время фестиваля · UTC+4
          </span>
        </div>
        {dateTabs && dates.length > 0 && (
          <ProgramViews
            label="Дни фестиваля"
            views={[
              {
                label: 'Все дни',
                count: visible.length,
                href: adminHref(tab, { ...filters, date: undefined }),
                active: !dateFilter,
              },
              ...dates.map((date) => ({
                label: differentYears ? date.split('-').reverse().join('.') : slotDate(date),
                count: visible.filter((item) => item.date === date).length,
                href: adminHref(tab, { ...filters, date }),
                active: dateFilter === date,
              })),
            ]}
          />
        )}
        {rows.length === 0 ? (
          <ProgramEmpty
            message={shows ? 'Расписание пока пусто' : 'Пока нет автограф-сессий'}
            filtered={filtered}
            href={adminHref(tab)}
          />
        ) : (
          <div className="panel-body table-wrap">
            <table className="data-table responsive-table program-table">
              <thead>
                <tr>
                  <th>Артист</th>
                  <th>Время</th>
                  <th>Сцена</th>
                  {!shows && <th>Место встречи</th>}
                  <th className="program-actions-title">Действия</th>
                </tr>
              </thead>
              {dates.map((date) => {
                const day = rows.filter((row) => row.date === date);
                if (!day.length) return null;
                const past = festivalYear && Number(date.slice(0, 4)) < festivalYear;
                return (
                  <tbody key={date}>
                    <tr className="program-day">
                      <th scope="rowgroup" colSpan={shows ? 4 : 5}>
                        <div>
                          <CalendarDays size={15} /> {slotDate(date, true)}
                          {past ? <span className="program-pill">Архив</span> : null}
                        </div>
                      </th>
                    </tr>
                    {day.map((item) => {
                      const artist = artists.get(item.headlinerId);
                      const stage = stageMap.get(item.stageId);
                      const editHref = listHref + '&edit=' + encodeURIComponent(item.id);
                      return (
                        <tr key={item.id}>
                          <td className="row-title">
                            <Link href={editHref} prefetch={false} className="program-person">
                              <ProgramImage src={resolveAdminImageSrc(artist?.imageUrl, item.artist)} />
                              <span>
                                {item.artist}
                                {item.isCompetition && (
                                  <small className="program-pill is-purple">Конкурс</small>
                                )}
                              </span>
                            </Link>
                          </td>
                          <td data-label="Время">
                            <span className="program-time">
                              {item.startTime}–{item.endTime}
                              {overlaps.has(item.id) && (
                                <small className="program-pill is-warning">
                                  <TriangleAlert size={12} /> Пересечение
                                </small>
                              )}
                            </span>
                          </td>
                          <td data-label="Сцена">
                            <span className="program-stage">
                              <i style={{ backgroundColor: stage?.color }} />
                              {stage?.shortName || item.stageId}
                            </span>
                          </td>
                          {!shows && (
                            <td data-label="Место встречи">
                              {item.location || (
                                <span className="program-pill is-warning">Не указано</span>
                              )}
                            </td>
                          )}
                          <td className="row-actions">
                            <Link
                              prefetch={false}
                              className="btn-secondary btn-sm"
                              href={editHref}
                              aria-label={'Изменить · ' + item.artist}
                            >
                              <Pencil size={14} /> Изменить
                            </Link>
                            <DeleteButton
                              recordName={
                                item.artist + ' · ' + slotDate(item.date, true) + ' · ' + item.startTime
                              }
                              action={shows ? deleteScheduleAction : deleteAutographAction}
                              id={item.id}
                              returnTo={listHref}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                );
              })}
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
