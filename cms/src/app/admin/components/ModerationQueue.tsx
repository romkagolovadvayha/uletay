import Link from 'next/link';
import { Ban, EyeOff, Flag, ListFilter, MessagesSquare, RotateCw, Star, Trash2 } from 'lucide-react';
import type { RowDataPacket } from 'mysql2';
import { getPool } from '@/lib/db';
import { chatDisplayName } from '@/lib/chat-input';
import { visibleMessage } from '@/lib/chat-visibility';
import { ConfirmSubmit } from './ConfirmSubmit';
import { EmptyInbox, Metrics, Pagination, Stars } from './CommunityUi';

export type ModerationFilters = {
  q?: string;
  status?: string;
  vendor?: string;
  rating?: string;
  page?: string;
};

type Props = {
  filters: ModerationFilters;
  vendors?: { id: string; name: string }[];
  action: (form: FormData) => Promise<void>;
};

const formatTime = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Europe/Samara',
});
const size = 20;
const text = (input?: string) => (typeof input === 'string' ? input.trim().slice(0, 190) : '');

export async function ModerationQueue({ filters, vendors, action }: Props) {
  const reviews = !!vendors;
  const path = reviews ? '/admin/food-reviews' : '/admin/chat';
  const q = text(filters.q);
  const status = ['reported', 'visible', 'hidden', 'blocked'].includes(text(filters.status))
    ? text(filters.status)
    : '';
  const vendor = reviews ? (vendors.find((item) => item.id === filters.vendor)?.id ?? '') : '';
  const rating = reviews && /^[1-5]$/.test(text(filters.rating)) ? text(filters.rating) : '';
  function href(page: number, state = status) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries({ q, vendor, rating, status: state }))
      if (value) query.set(key, value);
    if (page > 1) query.set('page', String(page));
    return path + (query.size ? '?' + query : '');
  }
  // Both queues keep report counts and deleted entries, but never return a deleted body.
  const from = reviews
    ? 'foodcourt_reviews m JOIN chat_users u ON u.id=m.user_id LEFT JOIN (SELECT review_id,COUNT(*) AS n FROM foodcourt_review_reports GROUP BY review_id) r ON r.review_id=m.id'
    : 'chat_messages m JOIN chat_users u ON u.id=m.user_id LEFT JOIN (SELECT message_id,COUNT(*) AS n FROM chat_reports GROUP BY message_id) r ON r.message_id=m.id';
  const visible = reviews ? '(m.deleted_at IS NULL AND u.is_active=TRUE)' : '(m.deleted_at IS NULL)';
  const reported = '(' + visible + ' AND COALESCE(r.n,0)>0)';
  const filtersSql = [reviews ? 'TRUE' : visibleMessage];
  const args: string[] = [];
  if (q) {
    filtersSql.push('(LOCATE(?,u.display_name)>0 OR (m.deleted_at IS NULL AND LOCATE(?,m.body)>0))');
    args.push(q, q);
  }
  if (rating) {
    filtersSql.push('m.stars=?');
    args.push(rating);
  }
  if (vendor) {
    filtersSql.push('m.vendor_id=?');
    args.push(vendor);
  }
  const base = ' FROM ' + from + ' WHERE ' + filtersSql.join(' AND ');
  const [summary] = await getPool().query<RowDataPacket[]>(
    'SELECT COUNT(*) AS total, SUM(' +
      reported +
      ') AS reported, SUM(' +
      visible +
      ') AS visible_count, ' +
      'SUM(u.is_active=FALSE) AS blocked, COUNT(DISTINCT CASE WHEN u.is_active=FALSE THEN u.id END) AS blocked_users' +
      base,
    args,
  );
  const counts = summary[0];
  const total = Number(counts.total);
  const active = Number(counts.visible_count);
  const flagged = Number(counts.reported);
  const hidden = total - active;
  const states: Record<string, { sql: string; count: number; label: string }> = {
    '': { sql: 'TRUE', count: total, label: 'Все' },
    reported: { sql: reported, count: flagged, label: 'С жалобами' },
    visible: { sql: visible, count: active, label: 'Опубликованы' },
    hidden: { sql: 'NOT ' + visible, count: hidden, label: 'Скрытые' },
    blocked: { sql: 'u.is_active=FALSE', count: Number(counts.blocked), label: 'Автор заблокирован' },
  };
  const pages = Math.max(1, Math.ceil(states[status].count / size));
  const page = Math.min(pages, /^[1-9]\d{0,7}$/.test(text(filters.page)) ? Number(filters.page) : 1);
  const [rows] = await getPool().query<RowDataPacket[]>(
    'SELECT m.id,IF(m.deleted_at IS NULL,m.body,NULL) AS body,m.deleted_at,m.created_at,u.display_name,u.is_active,' +
      'COALESCE(r.n,0) AS reports' +
      (reviews ? ',m.vendor_id,m.review_year,m.stars' : '') +
      base +
      ' AND ' +
      states[status].sql +
      ' ORDER BY ' +
      reported +
      ' DESC,' +
      visible +
      ' DESC, reports DESC,m.id DESC LIMIT ? OFFSET ?',
    [...args, size, (page - 1) * size],
  );
  const names = new Map(vendors?.map((v) => [v.id, v.name]));
  const isFiltered = q || vendor || rating || status;
  return (
    <div className="cm-space">
      <Metrics
        items={[
          {
            label: reviews ? 'Всего отзывов' : 'Всего сообщений',
            value: total,
            Icon: reviews ? Star : MessagesSquare,
          },
          { label: 'С жалобами', value: flagged, Icon: Flag, tone: 'amber' },
          { label: 'Скрыто', value: hidden, Icon: EyeOff, tone: 'violet' },
          {
            label: 'Заблокировано авторов',
            value: Number(counts.blocked_users),
            Icon: Ban,
            tone: 'red',
          },
        ]}
      />
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>{reviews ? 'Отзывы посетителей' : 'Сообщения участников'}</h2>
            <p>
              Вверху публикации с жалобами. Время местное (UTC+4).
              {reviews && ' Скрытые отзывы и оценки заблокированных авторов исключены из рейтинга.'}
            </p>
          </div>
          <div className="cm-actions">
            {reviews && (
              <Link className="btn-secondary" href="/admin?tab=foodcourt">
                К фудкорту
              </Link>
            )}
            <a className="btn-secondary" href={href(page)}>
              <RotateCw size={15} /> Обновить
            </a>
          </div>
        </div>
        <div className="panel-body cm-stack">
          <nav className="cm-tabs" aria-label="Статус публикаций">
            {Object.entries(states).map(([id, state]) => (
              <Link key={id} href={href(1, id)} aria-current={id === status ? 'page' : undefined}>
                {state.label} <span>{state.count.toLocaleString('ru-RU')}</span>
              </Link>
            ))}
          </nav>
          <form method="get" action={path} className="cm-filters" key={href(page)}>
            {status && <input name="status" type="hidden" value={status} />}
            <label className="cm-query">
              Поиск
              <input
                type="search"
                name="q"
                defaultValue={q}
                maxLength={190}
                placeholder="Имя автора или фрагмент текста"
              />
            </label>
            {reviews && (
              <>
                <label>
                  Заведение
                  <select name="vendor" defaultValue={vendor}>
                    <option value="">Все заведения</option>
                    {vendors.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Оценка
                  <select name="rating" defaultValue={rating}>
                    <option value="">Любая</option>
                    {[5, 4, 3, 2, 1].map((value) => (
                      <option key={value} value={value}>
                        {value} из 5
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
            <button type="submit" className="btn-primary">
              <ListFilter size={15} /> Показать
            </button>
            {isFiltered && (
              <Link className="btn-secondary" href={path}>
                Сбросить
              </Link>
            )}
          </form>
        </div>
        {!rows.length && (
          <EmptyInbox
            title={
              isFiltered
                ? 'Нет публикаций по этим фильтрам'
                : reviews
                  ? 'Отзывов пока нет'
                  : 'Сообщений пока нет'
            }
          >
            {isFiltered && <Link href={path}>Показать все</Link>}
          </EmptyInbox>
        )}
        {rows.map((row) => {
          const name = chatDisplayName(row.display_name);
          const createdAt = new Date(row.created_at);
          return (
            <article key={row.id} className="cm-entry">
              <div className="cm-avatar" aria-hidden>
                {name.slice(0, 1).toUpperCase()}
              </div>
              <div className="cm-entry-copy">
                <div className="cm-meta">
                  <strong>{name}</strong>
                  <time dateTime={createdAt.toISOString()}>{formatTime.format(createdAt)}</time>
                  {Number(row.reports) > 0 && (
                    <span className="cm-badge" data-tone="amber">
                      <Flag size={13} /> Жалоб · {row.reports}
                    </span>
                  )}
                  {!row.is_active && (
                    <span className="cm-badge" data-tone="red">
                      Автор заблокирован
                    </span>
                  )}
                </div>
                {reviews && (
                  <div className="cm-meta">
                    <Stars value={row.stars} />
                    <strong>{names.get(row.vendor_id) ?? row.vendor_id}</strong> {row.review_year}
                  </div>
                )}
                {row.deleted_at ? (
                  <em className="cm-note">{reviews ? 'Отзыв скрыт' : 'Сообщение удалено'}</em>
                ) : (
                  <p className="cm-text" dir="auto">
                    {row.body || 'Без комментария'}
                  </p>
                )}
              </div>
              <div className="cm-actions">
                {!row.deleted_at && (
                  <form action={action}>
                    <input type="hidden" name="id" value={row.id} />
                    <input type="hidden" name="action" value="delete" />
                    <ConfirmSubmit
                      title={reviews ? 'Скрыть отзыв и оценку?' : 'Удалить сообщение?'}
                      detail={
                        <>
                          <p>{name}</p>
                          <p>{row.body || 'Без комментария'}</p>
                          {reviews
                            ? 'Текст удалится, а оценка перестанет влиять на рейтинг. Отменить это действие нельзя.'
                            : 'Текст исчезнет из чата у всех участников. Восстановить его нельзя.'}
                        </>
                      }
                      confirm={reviews ? 'Скрыть отзыв' : 'Удалить'}
                    >
                      {reviews ? <EyeOff size={15} /> : <Trash2 size={15} />}{' '}
                      {reviews ? 'Скрыть' : 'Удалить'}
                    </ConfirmSubmit>
                  </form>
                )}
                {!!row.is_active && (
                  <form action={action}>
                    <input type="hidden" name="id" value={row.id} />
                    <input type="hidden" name="action" value="block" />
                    <ConfirmSubmit
                      variant="secondary"
                      title="Ограничить доступ автора?"
                      confirm="Заблокировать"
                      detail={
                        'Все сеансы пользователя «' +
                        name +
                        '» завершатся. Пользователь потеряет доступ к чату, а его оценки перестанут влиять на рейтинг заведений.'
                      }
                    >
                      <Ban size={15} /> Заблокировать
                    </ConfirmSubmit>
                  </form>
                )}
              </div>
            </article>
          );
        })}
        <Pagination page={page} pages={pages} href={(n) => href(n)} />
      </section>
    </div>
  );
}
