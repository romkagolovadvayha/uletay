import Link from 'next/link';
import { ArrowLeft, CalendarDays, Music2, UsersRound } from 'lucide-react';
import { LinkedArtistsField } from './LinkedArtistsField';
import { ArtistGenresField, ArtistMusicLink, ArtistNameField } from './ArtistGenresField';
import { EditorForm, SaveBar } from './EditorForm';
import { CollectionToolbar } from './CollectionToolbar';
import { matchesAdminSearch, adminHref } from '@/lib/admin-navigation';
import { ContentRevision } from './ContentRevision';
import { upsertHeadlinerAction } from '../actions';
import { AdminImageUpload } from './AdminImageUpload';
import { HeadlinersSortableTable } from './HeadlinersSortableTable';
import { ArtistFestivalButton } from './ArtistFestivalButton';
import { ProgramEmpty, ProgramPager, ProgramViews, catalogPage, slotDate } from './ProgramList';
import type { AutographSession, Headliner, SchedulePerformance } from '@/types';
import { presetHint } from '@/lib/image-presets';
import { resolveAdminImageSrc } from '@/lib/resolve-admin-image';
import { formatHeadlinerYears } from '@/lib/headliner-helpers';
import { formatAlternateNamesInput } from '@/lib/headliner-groups';
import { VERIFIED_VK_MUSIC } from '../../../../../shared/vk-headliners';

type Props = {
  items: Headliner[];
  editId?: string;
  query?: string;
  yearFilter?: string;
  festivalYear: number;
  page?: string;
  status?: string;
  schedule?: SchedulePerformance[];
  autographs?: AutographSession[];
};

export function HeadlinersEditor({
  items,
  editId,
  query = '',
  yearFilter,
  festivalYear,
  page,
  status,
  schedule = [],
  autographs = [],
}: Props) {
  const filter = status === 'no-photo' || status === 'no-bio' ? status : undefined;
  const listHref = adminHref('headliners', { q: query, year: yearFilter, status: filter, page });
  const isNew = editId === 'new';
  const editing = !isNew && editId ? items.find((item) => item.id === editId) : undefined;
  if (editId && !isNew && !editing)
    return (
      <section className="panel">
        <h2>Артист не найден</h2>
        <Link href={listHref} className="btn-secondary">
          К списку
        </Link>
      </section>
    );

  if (editId) {
    const others = items
      .filter((item) => item.id !== editing?.id)
      .map((item) => ({ id: item.id, name: item.name }));
    const appearances = [
      ...schedule.map((item) => ({ ...item, tab: 'schedule' as const })),
      ...autographs.map((item) => ({ ...item, tab: 'autographs' as const })),
    ]
      .filter((item) => item.headlinerId === editing?.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    return (
      <>
        <Link className="editor-back" href={listHref}>
          <ArrowLeft size={16} /> К артистам
        </Link>
        <EditorForm
          key={editId}
          action={upsertHeadlinerAction}
          className="panel editor-panel program-form"
        >
          <ContentRevision />
          <input type="hidden" name="_returnTo" value={listHref} />
          <input type="hidden" name="isNew" value={isNew ? '1' : '0'} />
          {editing && <input type="hidden" name="id" value={editing.id} />}
          <div className="panel-heading">
            <h2>{editing?.name || 'Новый артист'}</h2>
          </div>
          <div className="panel-body program-edit-grid">
            <div className="grid program-fields">
              <ArtistNameField initial={editing?.name} others={others} />
              <label className="span-2">
                Годы участия
                <input
                  name="years"
                  defaultValue={editing ? formatHeadlinerYears(editing.years).replace(/^—$/, '') : ''}
                  placeholder={'2026, ' + festivalYear}
                  pattern="\s*(?:(?:20\d{2}|2100)(?:[,;\s]+(?:20\d{2}|2100))*\s*)?"
                  title="Годы от 2000 до 2100 через запятую"
                />
                <span className="hint">
                  Из расписания и автограф-сессий годы добавятся автоматически. Обычное сохранение не
                  отправляет push.
                </span>
              </label>
              <label className="span-2">
                Об артисте
                <textarea
                  name="description"
                  rows={4}
                  defaultValue={editing?.description ?? ''}
                  placeholder="Короткое описание для посетителей"
                />
              </label>
              <ArtistGenresField selected={editing?.genres} />
            </div>
            <div className="program-art">
              <AdminImageUpload
                aspect="square"
                currentSrc={resolveAdminImageSrc(editing?.imageUrl, editing?.name)}
                currentValue={editing?.imageUrl}
                hint={presetHint('artist')}
                label="Фото артиста"
              />
              <label>
                Цвет карточки{' '}
                <input name="imageTint" type="color" defaultValue={editing?.imageTint ?? '#4A1C1C'} />
              </label>
            </div>
          </div>
          {!!appearances.length && (
            <details className="advanced-panel program-more">
              <summary>
                <CalendarDays size={16} /> В программе · {appearances.length}
              </summary>
              <div className="program-links">
                {appearances.map((item) => (
                  <Link key={item.tab + item.id} href={adminHref(item.tab, { edit: item.id })}>
                    {item.tab === 'schedule' ? 'Выступление' : 'Автограф-сессия'} ·{' '}
                    {slotDate(item.date, true)} · {item.startTime}
                  </Link>
                ))}
              </div>
            </details>
          )}
          <details className="advanced-panel program-more">
            <summary>
              <Music2 size={16} /> Карточка ВКонтакте
            </summary>
            <div className="grid program-fields">
              <label>
                Подпись под названием
                <input
                  name="vkSubtitle"
                  maxLength={70}
                  defaultValue={editing?.vkSubtitle ?? ''}
                  placeholder="Панк-рок · Фолк"
                />
                <span className="hint">Без подписи будут видны жанры или год участия.</span>
              </label>
              <ArtistMusicLink
                initial={editing?.vkMusicUrl ?? (editing ? VERIFIED_VK_MUSIC[editing.id] : '') ?? ''}
              />
            </div>
          </details>
          <details className="advanced-panel program-more">
            <summary>
              <UsersRound size={16} /> Другие названия и связи
            </summary>
            <div className="grid program-fields">
              <label className="span-2">
                Прежние названия и псевдонимы, по одному в строке
                <textarea
                  name="alternateNames"
                  rows={3}
                  defaultValue={formatAlternateNamesInput(editing?.alternateNames)}
                />
              </label>
              {editing && <LinkedArtistsField items={others} selected={editing.linkedHeadlinerIds} />}
            </div>
          </details>
          <SaveBar cancelHref={listHref}>
            <ArtistFestivalButton
              preview={process.env.ADMIN_PREVIEW === '1'}
              year={festivalYear}
              participating={editing?.years.includes(festivalYear) ?? false}
            />
          </SaveBar>
        </EditorForm>
      </>
    );
  }

  const years = [...new Set([festivalYear, ...items.flatMap((item) => item.years)])].sort(
    (a, b) => b - a,
  );
  const events = new Set([...schedule, ...autographs].map((item) => item.headlinerId));
  const matched = items
    .filter((item) =>
      matchesAdminSearch(
        query,
        item.name,
        item.alternateNames?.join(' '),
        item.genres?.join(' '),
        item.years.join(' '),
      ),
    )
    .map((item) => ({
      id: item.id,
      name: item.name,
      years: item.years,
      genres: item.genres,
      hasBio: Boolean(item.description?.trim() && item.description.trim() !== item.name.trim()),
      hasEvents: events.has(item.id),
      uploaded: Boolean(item.imageUrl),
      imageSrc: resolveAdminImageSrc(item.imageUrl, item.name),
    }));
  const byYear = matched.filter((item) => !yearFilter || item.years.includes(Number(yearFilter)));
  const rows = byYear.filter((item) =>
    filter === 'no-photo' ? !item.uploaded || !item.imageSrc : filter === 'no-bio' ? !item.hasBio : true,
  );
  const filtered = Boolean(query || yearFilter || filter);
  const base = adminHref('headliners', { q: query, year: yearFilter, status: filter });
  const { current } = catalogPage(rows.length, page);
  const href = current > 1 ? base + '&page=' + current : base;
  return (
    <div className="program-workspace">
      <CollectionToolbar
        key={href}
        tab="headliners"
        query={query}
        addLabel="Артиста"
        addHref={href + '&edit=new'}
        placeholder="Артист, псевдоним или жанр"
        filtered={filtered}
      >
        <label>
          <span className="visually-hidden">Год участия</span>
          <select name="year" defaultValue={yearFilter ?? ''}>
            <option value="">Все годы</option>
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </label>
        {filter && <input type="hidden" name="status" value={filter} />}
      </CollectionToolbar>
      <section className="panel collection-panel program-catalog">
        <div className="panel-heading">
          <div className="program-title">
            <h2>Каталог артистов</h2>
            <span className="count-badge">{rows.length}</span>
          </div>
          <span className="program-subtle">
            {filtered
              ? 'Для изменения порядка сбросьте фильтры'
              : 'Для перестановки нажмите на номер или перетащите его'}
          </span>
        </div>
        <ProgramViews
          label="Состав и заполнение карточек"
          views={[
            {
              label: 'Все артисты',
              count: matched.length,
              href: adminHref('headliners', { q: query }),
              active: !yearFilter && !filter,
            },
            {
              label: 'Состав ' + festivalYear,
              count: matched.filter((row) => row.years.includes(festivalYear)).length,
              href: adminHref('headliners', { q: query, year: String(festivalYear) }),
              active: yearFilter === String(festivalYear) && !filter,
            },
            {
              label: 'Без фото',
              count: byYear.filter((row) => !row.uploaded || !row.imageSrc).length,
              active: filter === 'no-photo',
              href: adminHref('headliners', {
                q: query,
                year: yearFilter,
                status: filter === 'no-photo' ? undefined : 'no-photo',
              }),
            },
            {
              label: 'Без описания',
              count: byYear.filter((row) => !row.hasBio).length,
              active: filter === 'no-bio',
              href: adminHref('headliners', {
                q: query,
                year: yearFilter,
                status: filter === 'no-bio' ? undefined : 'no-bio',
              }),
            },
          ]}
        />
        {rows.length ? (
          <>
            <div className="panel-body table-wrap">
              <HeadlinersSortableTable
                key={href}
                items={rows}
                listHref={href}
                sortable={!filtered}
                page={page}
                festivalYear={festivalYear}
              />
            </div>
            <ProgramPager total={rows.length} page={page} href={base} />
          </>
        ) : (
          <ProgramEmpty message="Пока нет артистов" filtered={filtered} href={adminHref('headliners')} />
        )}
      </section>
    </div>
  );
}
