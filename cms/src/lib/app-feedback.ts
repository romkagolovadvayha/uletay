import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { isAppStore, type AppFeedbackInput, type AppStore } from '../../../shared/app-engagement';
import { getPool } from './db';

export async function saveAppFeedback(input: AppFeedbackInput) {
  const { requestId, store, version, rating, comment } = input;
  // A network retry must not replace the first comment or reset its status.
  await getPool().execute(
    `INSERT INTO app_feedback (request_id, store, app_version, rating, comment)
     VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE id=id`,
    [requestId, store, version, rating, comment],
  );
}

export type FeedbackFilters = {
  store?: AppStore;
  status?: 'new' | 'handled';
  rating?: string;
  page?: string;
};

type Params = { get(name: string): unknown };
export function parseFeedbackFilters(params: Params): FeedbackFilters {
  const store = params.get('store');
  const status = params.get('status');
  const rating = params.get('rating');
  const page = params.get('page');
  return {
    store: isAppStore(store) ? store : undefined,
    status: status === 'new' || status === 'handled' ? status : undefined,
    rating: typeof rating === 'string' && /^[1-5]$/.test(rating) ? rating : undefined,
    page: typeof page === 'string' && /^[1-9]\d{0,7}$/.test(page) ? page : undefined,
  };
}

interface FeedbackRow extends RowDataPacket {
  id: number;
  store: AppStore;
  version: string;
  rating: number;
  comment: string;
  created: number;
  handled: 0 | 1;
}

export async function listAppFeedback(filters: FeedbackFilters) {
  const where: string[] = [];
  const args: string[] = [];
  if (filters.store) { where.push('store=?'); args.push(filters.store); }
  if (filters.rating) { where.push('rating=?'); args.push(filters.rating); }
  if (filters.status) where.push(filters.status === 'new' ? 'handled_at IS NULL' : 'handled_at IS NOT NULL');
  const clause = where.length ? ' WHERE ' + where.join(' AND ') : '';
  const [counts] = await getPool().execute<RowDataPacket[]>(
    'SELECT COUNT(*) AS total, COUNT(*) - COUNT(handled_at) AS unread FROM app_feedback' + clause,
    args,
  );
  const { total, unread } = counts[0];
  const size = 25;
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(Number(filters.page ?? 1), pages);
  const [rows] = await getPool().query<FeedbackRow[]>(
    `SELECT id, store, app_version AS version, rating, comment, UNIX_TIMESTAMP(created_at) AS created,
       handled_at IS NOT NULL AS handled
     FROM app_feedback` + clause + ' ORDER BY id DESC LIMIT ? OFFSET ?',
    [...args, size, (page - 1) * size],
  );
  return { rows, total, unread, pages, page };
}

export async function markAppFeedback(id: number, handled: boolean) {
  const [result] = await getPool().execute<ResultSetHeader>(
    'UPDATE app_feedback SET handled_at=IF(?, COALESCE(handled_at, NOW()), NULL) WHERE id=?',
    [handled, id],
  );
  return result.affectedRows;
}
