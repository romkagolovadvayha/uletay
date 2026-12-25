import Link from 'next/link';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { Check, ListFilter, MessageSquare, Star, Undo2 } from 'lucide-react';
import type { RowDataPacket } from 'mysql2';
import { APP_STORE_IDS } from '../../../../../shared/app-engagement';
import { adminHref } from '@/lib/admin-navigation';
import { listAppFeedback, markAppFeedback, parseFeedbackFilters } from '@/lib/app-feedback';
import { storeNames } from '@/lib/app-updates';
import { getPool } from '@/lib/db';
import { requireAdminSession } from '@/lib/session';
import { SubmitButton } from './EditorForm';
import { EmptyInbox, Pagination, Stars } from './CommunityUi';

async function changeFeedbackStatus(form: FormData) {
  'use server';
  await requireAdminSession();
  const id = form.get('id');
  const handled = form.get('handled');
  const filters = parseFeedbackFilters(form);
  if (
    typeof id !== 'string' ||
    !/^[1-9]\d{0,9}$/.test(id) ||
    (handled !== '1' && handled !== '0') ||
    !(await markAppFeedback(Number(id), handled === '1'))
  ) {
    redirect(adminHref('app-feedback', { ...filters, error: 'Отзыв не найден.' }));
  }
  revalidatePath('/admin');
  redirect(adminHref('app-feedback', filters));
}

const formatTime = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Samara',
  dateStyle: 'medium',
  timeStyle: 'short',
});

export async function AppFeedback({ params }: { params: Record<string, string | undefined> }) {
  const filters = parseFeedbackFilters({ get: (key) => params[key] });
  const [{ rows, total, page, pages }, [ratings]] = await Promise.all([
    listAppFeedback(filters),
    getPool().query<RowDataPacket[]>(
      'SELECT rating,COUNT(*) AS n,COUNT(*)-COUNT(handled_at) AS unread FROM app_feedback' +
        (filters.store ? ' WHERE store=?' : '') +
        ' GROUP BY rating',
      filters.store ? [filters.store] : [],
    ),
  ]);
  const count = ratings.reduce((sum, r) => sum + Number(r.n), 0);
  const unread = ratings.reduce((sum, r) => sum + Number(r.unread), 0);
  const average = count
    ? ratings.reduce((sum, r) => sum + Number(r.n) * Number(r.rating), 0) / count
    : 0;
  const store = filters.store;
  const reset = adminHref('app-feedback');
  const filtered = Boolean(store || filters.rating || filters.status);
  return (
    <div className="cm-space">
      <div className="cm-feedback-layout">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Отзывы об удобстве приложения</h2>
              <p>Найдено {total} · Время местное (UTC+4)</p>
            </div>
            {unread > 0 && !filters.status ? (
              <Link className="btn-secondary" href={adminHref('app-feedback', { store, status: 'new' })}>
                <MessageSquare size={15} /> Новые · {unread}
              </Link>
            ) : (
              <span className="cm-badge">
                <MessageSquare size={14} /> Видно только команде
              </span>
            )}
          </div>
          <form
            className="panel-body cm-filters"
            method="get"
            action="/admin"
            key={adminHref('app-feedback', filters)}
          >
            <input name="tab" type="hidden" value="app-feedback" />
            <label>
              Статус
              <select name="status" defaultValue={filters.status ?? ''}>
                <option value="">Все</option>
                <option value="new">Новые</option>
                <option value="handled">Обработанные</option>
              </select>
            </label>
            <label>
              Магазин
              <select name="store" defaultValue={store ?? ''}>
                <option value="">Все магазины</option>
                {APP_STORE_IDS.map((id) => (
                  <option key={id} value={id}>
                    {storeNames[id]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Оценка
              <select name="rating" defaultValue={filters.rating ?? ''}>
                <option value="">Любая</option>
                {[5, 4, 3, 2, 1].map((value) => (
                  <option key={value} value={value}>
                    {value} из 5
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="btn-primary">
              <ListFilter size={15} /> Показать
            </button>
            {filtered && (
              <Link className="btn-secondary" href={reset}>
                Сбросить
              </Link>
            )}
          </form>
          {!rows.length && (
            <EmptyInbox
              title={filtered ? 'По этим фильтрам отзывов нет' : 'В приложении пока нет отзывов'}
            >
              {filtered && <Link href={reset}>Все отзывы</Link>}
            </EmptyInbox>
          )}
          {rows.map((row) => (
            <article key={row.id} className="cm-entry cm-feedback">
              <div className="cm-entry-copy">
                <div className="cm-meta">
                  <Stars value={row.rating} />
                  <span className="cm-badge" data-tone={row.handled ? 'green' : 'amber'}>
                    {row.handled ? 'Обработан' : 'Новый'}
                  </span>
                  <span>
                    {storeNames[row.store]} · {row.version}
                  </span>
                  <time dateTime={new Date(row.created * 1000).toISOString()}>
                    {formatTime.format(row.created * 1000)}
                  </time>
                </div>
                <p className="cm-text" dir="auto">
                  {row.comment}
                </p>
              </div>
              <form action={changeFeedbackStatus} className="cm-actions">
                <input type="hidden" name="id" value={row.id} />
                <input type="hidden" name="handled" value={row.handled ? '0' : '1'} />
                {Object.entries(filters).map(
                  ([key, value]) => value && <input key={key} type="hidden" name={key} value={value} />,
                )}
                <SubmitButton className="btn-secondary">
                  {row.handled ? (
                    <>
                      <Undo2 size={15} /> Вернуть в новые
                    </>
                  ) : (
                    <>
                      <Check size={15} /> Отметить обработанным
                    </>
                  )}
                </SubmitButton>
              </form>
            </article>
          ))}
          <Pagination
            page={page}
            pages={pages}
            href={(n) => adminHref('app-feedback', { ...filters, page: String(n) })}
          />
        </section>
        <aside className="panel">
          <div className="panel-heading">
            <div>
              <h2>Оценки</h2>
              <p>{store ? storeNames[store] : 'Все магазины'} · за всё время</p>
            </div>
          </div>
          <div className="panel-body cm-stack">
            <div className="cm-rating-head">
              <strong>
                {average
                  ? average.toLocaleString('ru-RU', {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })
                  : '—'}
              </strong>
              <span>
                <Stars value={Math.round(average)} />
                <span className="cm-note">Всего отзывов · {count}</span>
              </span>
            </div>
            <div className="cm-rating-chart">
              {[5, 4, 3, 2, 1].map((n) => {
                const amount = Number(ratings.find((item) => item.rating === n)?.n ?? 0);
                return (
                  <Link
                    key={n}
                    href={adminHref('app-feedback', { store, rating: String(n) })}
                    aria-label={n + ' из 5, отзывов ' + amount}
                  >
                    {n}
                    <Star size={13} fill="currentColor" />
                    <span className="cm-track">
                      <span style={{ width: count ? (amount * 100) / count + '%' : 0 }} />
                    </span>
                    {amount}
                  </Link>
                );
              })}
            </div>
            <dl className="cm-details cm-divider">
              <div>
                <dt>Новые</dt>
                <dd>
                  <Link href={adminHref('app-feedback', { store, status: 'new' })}>{unread} →</Link>
                </dd>
              </div>
              <div>
                <dt>Обработанные</dt>
                <dd>
                  <Link href={adminHref('app-feedback', { store, status: 'handled' })}>
                    {count - unread} →
                  </Link>
                </dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}
