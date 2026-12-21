import Link from 'next/link';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { APP_STORE_IDS } from '../../../../../shared/app-engagement';
import { adminHref } from '@/lib/admin-navigation';
import { listAppFeedback, markAppFeedback, parseFeedbackFilters } from '@/lib/app-feedback';
import { storeNames } from '@/lib/app-updates';
import { requireAdminSession } from '@/lib/session';
import { SubmitButton } from './EditorForm';

async function changeFeedbackStatus(form: FormData) {
  'use server';
  await requireAdminSession();
  const id = form.get('id');
  const handled = form.get('handled');
  const filters = parseFeedbackFilters(form);
  if (typeof id !== 'string' || !/^[1-9]\d{0,9}$/.test(id) || (handled !== '1' && handled !== '0')
    || !(await markAppFeedback(Number(id), handled === '1'))) {
    redirect(adminHref('app-feedback', { ...filters, error: 'Отзыв не найден.' }));
  }
  revalidatePath('/admin');
  redirect(adminHref('app-feedback', filters));
}

const formatTime = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Samara', dateStyle: 'medium', timeStyle: 'short',
});

export async function AppFeedback({ params }: { params: Record<string, string | undefined> }) {
  const filters = parseFeedbackFilters({ get: (key) => params[key] });
  const { rows, total, unread, page, pages } = await listAppFeedback(filters);
  const pageHref = (number: number) => adminHref('app-feedback', { ...filters, page: String(number) });
  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Отзывы об удобстве приложения</h2>
          <p>По выбранным фильтрам найдено {total} · Новых {unread} · Время местное (UTC+4)</p>
        </div>
      </div>
      <form className="panel-body app-feedback-filters" method="get" action="/admin">
        <input name="tab" type="hidden" value="app-feedback" />
        <label>Статус
          <select name="status" defaultValue={filters.status}>
            <option value="">Все</option>
            <option value="new">Новые</option>
            <option value="handled">Обработанные</option>
          </select>
        </label>
        <label>Магазин
          <select name="store" defaultValue={filters.store}>
            <option value="">Все</option>
            {APP_STORE_IDS.map((store) => <option key={store} value={store}>{storeNames[store]}</option>)}
          </select>
        </label>
        <label>Оценка
          <select name="rating" defaultValue={filters.rating}>
            <option value="">Все</option>
            {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} из 5</option>)}
          </select>
        </label>
        <button type="submit" className="btn-primary">Показать</button>
        <Link className="btn-secondary" href={adminHref('app-feedback')}>Сбросить</Link>
      </form>
      {rows.length === 0 && (
        <p className="panel-body hint">{filters.store || filters.status || filters.rating
          ? 'По этим фильтрам отзывов нет.' : 'Пока никто не оставил отзыв в приложении.'}</p>
      )}
      {rows.map((row) => (
        <article key={row.id} className="panel-body app-feedback-item">
          <div className="app-feedback-meta">
            <strong>{row.rating} из 5</strong>
            <span className={row.handled ? 'app-handled' : 'app-new'}>{row.handled ? 'Обработан' : 'Новый'}</span>
            <span>{storeNames[row.store]} · {row.version}</span>
            <time dateTime={new Date(row.created * 1000).toISOString()}>{formatTime.format(row.created * 1000)}</time>
          </div>
          <p dir="auto">{row.comment}</p>
          <form action={changeFeedbackStatus}>
            <input type="hidden" name="id" value={row.id} />
            <input type="hidden" name="handled" value={row.handled ? '0' : '1'} />
            {Object.entries(filters).map(([key, value]) => (
              value && <input key={key} type="hidden" name={key} value={value} />
            ))}
            <SubmitButton className="btn-secondary">{row.handled ? 'Вернуть в новые' : 'Отметить обработанным'}</SubmitButton>
          </form>
        </article>
      ))}
      {pages > 1 && (
        <nav className="panel-body app-feedback-meta" aria-label="Страницы отзывов">
          {page > 1 && <Link className="btn-secondary" href={pageHref(page - 1)}>Назад</Link>}
          <span>Страница {page} из {pages}</span>
          {page < pages && <Link className="btn-secondary" href={pageHref(page + 1)}>Далее</Link>}
        </nav>
      )}
    </section>
  );
}
