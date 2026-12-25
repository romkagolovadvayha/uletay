import { ArrowLeft, Contact, MessageSquareText } from 'lucide-react';
import Link from 'next/link';
import type { FoodCourtCategory, FoodCourtVendor } from '@/types';
import { matchesAdminSearch, adminHref } from '@/lib/admin-navigation';
import { presetHint } from '@/lib/image-presets';
import { resolveAdminFoodcourtImageSrc } from '@/lib/resolve-admin-image';
import { upsertFoodcourtAction } from '../actions';
import { EditorForm, SaveBar } from './EditorForm';
import { CollectionToolbar } from './CollectionToolbar';
import { ContentRevision } from './ContentRevision';
import { FoodcourtMenuFields } from './FoodcourtMenuFields';
import { AdminImageUpload } from './AdminImageUpload';
import { FoodcourtSortableTable } from './FoodcourtSortableTable';
import { ProgramEmpty, ProgramPager, ProgramViews, catalogPage } from './ProgramList';

const CATEGORIES: Record<FoodCourtCategory, string> = {
  hot: 'Горячее',
  drinks: 'Напитки',
  desserts: 'Десерты',
};

type Props = {
  items: FoodCourtVendor[];
  editId?: string;
  query?: string;
  categoryFilter?: string;
  page?: string;
  status?: string;
};

export function FoodcourtEditor({ items, editId, query = '', categoryFilter, page, status }: Props) {
  const filter = status === 'no-photo' || status === 'no-menu' ? status : undefined;
  const base = adminHref('foodcourt', { q: query, category: categoryFilter, status: filter });
  const isNew = editId === 'new';
  const editing = !isNew && editId ? items.find((item) => item.id === editId) : undefined;
  const categories = Object.entries(CATEGORIES).map(([value, label]) => (
    <option key={value} value={value}>
      {label}
    </option>
  ));
  if (editId && !isNew && !editing)
    return (
      <section className="panel">
        <h2>Заведение не найдено</h2>
        <Link href={base} className="btn-secondary">
          К списку
        </Link>
      </section>
    );
  if (editId) {
    const listHref = adminHref('foodcourt', {
      q: query,
      category: categoryFilter,
      status: filter,
      page,
    });
    return (
      <>
        <Link className="editor-back" href={listHref}>
          <ArrowLeft size={16} /> К заведениям
        </Link>
        <EditorForm
          key={editId}
          action={upsertFoodcourtAction}
          className="panel editor-panel program-form"
        >
          <ContentRevision />
          <input type="hidden" name="_returnTo" value={listHref} />
          <input type="hidden" name="isNew" value={isNew ? '1' : '0'} />
          {editing && <input type="hidden" name="id" value={editing.id} />}
          <div className="panel-heading">
            <h2>{editing?.name || 'Новое заведение'}</h2>
            <a className="btn-secondary btn-sm" href="#menu">
              К меню ↓
            </a>
          </div>
          <div className="panel-body program-edit-grid">
            <div className="grid program-fields">
              <label>
                Название
                <input name="name" defaultValue={editing?.name ?? ''} required pattern=".*\S.*" />
              </label>
              <label>
                Категория
                <select
                  name="category"
                  defaultValue={editing?.category ?? categoryFilter ?? 'hot'}
                  required
                >
                  {categories}
                </select>
              </label>
              <label>
                Расположение
                <input
                  name="location"
                  defaultValue={editing?.location ?? ''}
                  placeholder="У главной сцены"
                  required
                />
              </label>
              <label>
                Часы работы
                <input
                  name="hours"
                  defaultValue={editing?.hours ?? ''}
                  placeholder="10:00 — 02:00"
                  required
                />
              </label>
              <label>
                Цена от
                <input
                  name="priceFrom"
                  defaultValue={editing?.priceFrom ?? ''}
                  placeholder="от 450 ₽"
                  required
                />
              </label>
              <label>
                Диапазон цен
                <input
                  name="priceRange"
                  defaultValue={editing?.priceRange ?? ''}
                  placeholder="200 — 600 ₽"
                />
              </label>
              <label className="span-2">
                Расстояние
                <input
                  name="distance"
                  defaultValue={editing?.distance ?? ''}
                  placeholder="80 м"
                  required
                />
              </label>
              <label className="span-2">
                Описание
                <textarea
                  name="description"
                  rows={3}
                  defaultValue={editing?.description ?? ''}
                  required
                />
              </label>
            </div>
            <div className="program-art">
              <AdminImageUpload
                aspect="square"
                currentSrc={resolveAdminFoodcourtImageSrc(editing?.imageUrl, editing?.id)}
                currentValue={editing?.imageUrl}
                hint={presetHint('thumb')}
                label="Фото заведения"
              />
              <label>
                Цвет карточки{' '}
                <input name="imageTint" type="color" defaultValue={editing?.imageTint ?? '#5C3D2E'} />
              </label>
            </div>
          </div>
          <FoodcourtMenuFields initialMenu={editing?.menu} photos={editing?.menuImageUrls} />
          <details className="advanced-panel program-more">
            <summary>
              <Contact size={16} /> Контакты и примечания
            </summary>
            <div className="grid program-fields">
              <label>
                Название организации
                <input name="legalName" defaultValue={editing?.legalName ?? ''} maxLength={300} />
              </label>
              <label>
                Контакты
                <input name="contacts" defaultValue={editing?.contacts ?? ''} maxLength={500} />
              </label>
              <label className="span-2">
                Примечание для посетителей
                <textarea name="notes" defaultValue={editing?.notes ?? ''} rows={3} maxLength={2000} />
              </label>
            </div>
          </details>
          <SaveBar cancelHref={listHref} />
        </EditorForm>
      </>
    );
  }

  const matched = items
    .filter(
      (item) =>
        (!categoryFilter || categoryFilter === item.category) &&
        matchesAdminSearch(
          query,
          item.name,
          item.location,
          CATEGORIES[item.category],
          item.menu
            ?.flatMap((section) => [section.title, ...section.items.map((dish) => dish.name)])
            .join(' '),
        ),
    )
    .map((item) => ({
      id: item.id,
      name: item.name,
      category: item.category,
      hours: item.hours,
      location: item.location,
      photos: item.menuImageUrls?.length ?? 0,
      priceFrom: item.priceFrom,
      dishes: item.menu?.reduce((sum, section) => sum + section.items.length, 0) ?? 0,
      imageSrc: resolveAdminFoodcourtImageSrc(item.imageUrl, item.id),
    }));
  const filtered = Boolean(categoryFilter || query || filter);
  const rows = matched.filter((item) =>
    filter === 'no-photo' ? !item.imageSrc : filter === 'no-menu' ? !item.dishes && !item.photos : true,
  );
  const { current } = catalogPage(rows.length, page);
  const href = current > 1 ? base + '&page=' + current : base;
  const view = (status?: string) =>
    adminHref('foodcourt', { q: query, category: categoryFilter, status });
  return (
    <div className="program-workspace">
      <CollectionToolbar
        key={href}
        tab="foodcourt"
        query={query}
        addLabel="Заведение"
        filtered={filtered}
        addHref={href + '&edit=new'}
        placeholder="Заведение, место или блюдо"
      >
        <label>
          <span className="visually-hidden">Категория</span>
          <select name="category" defaultValue={categoryFilter ?? ''}>
            <option value="">Все категории</option>
            {categories}
          </select>
        </label>
        {filter && <input type="hidden" name="status" value={filter} />}
      </CollectionToolbar>
      <section className="panel collection-panel program-catalog">
        <div className="panel-heading">
          <div className="program-title">
            <h2>Заведения</h2>
            <span className="count-badge">{rows.length}</span>
          </div>
          <Link className="btn-secondary btn-sm" href="/admin/food-reviews">
            <MessageSquareText size={15} /> Отзывы и оценки
          </Link>
        </div>
        <ProgramViews
          label="Заполнение карточек заведений"
          views={[
            { label: 'Все', count: matched.length, active: !filter, href: view() },
            {
              label: 'Без меню',
              count: matched.filter((item) => !item.dishes && !item.photos).length,
              active: filter === 'no-menu',
              href: view('no-menu'),
            },
            {
              label: 'Без фото',
              count: matched.filter((item) => !item.imageSrc).length,
              active: filter === 'no-photo',
              href: view('no-photo'),
            },
          ]}
        />
        {rows.length ? (
          <>
            <div className="panel-body table-wrap">
              <FoodcourtSortableTable
                key={href}
                items={rows}
                listHref={href}
                sortable={!filtered}
                page={page}
              />
            </div>
            <ProgramPager total={rows.length} page={page} href={base} />
          </>
        ) : (
          <ProgramEmpty filtered={filtered} href={adminHref('foodcourt')} message="Пока нет заведений" />
        )}
      </section>
    </div>
  );
}
