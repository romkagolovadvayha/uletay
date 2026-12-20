import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { RowDataPacket } from 'mysql2';
import { requireAdminSession } from '@/lib/session';
import { getPool } from '@/lib/db';
import { getClientAppData } from '@/lib/app-data';
import { chatDisplayName, chatId } from '@/lib/chat-input';
export const dynamic = 'force-dynamic';
async function moderate(form: FormData) {
  'use server';
  await requireAdminSession(); const id = chatId(form.get('id')); if (!id) return;
  if (form.get('action') === 'block') {
    await getPool().execute('UPDATE chat_users SET is_active=FALSE WHERE id=(SELECT user_id FROM foodcourt_reviews WHERE id=?)', [id]);
    await getPool().execute('DELETE FROM chat_sessions WHERE user_id=(SELECT user_id FROM foodcourt_reviews WHERE id=?)', [id]);
  } else await getPool().execute("UPDATE foodcourt_reviews SET body='',deleted_at=NOW(),moderated_at=NOW() WHERE id=?", [id]);
  revalidatePath('/admin/food-reviews');
}
export default async function FoodReviewsModeration() {
  try { await requireAdminSession(); } catch { redirect('/admin/login'); }
  const data = await getClientAppData();
  const [rows] = await getPool().query<RowDataPacket[]>('SELECT r.*,u.display_name,u.is_active,(SELECT COUNT(*) FROM foodcourt_review_reports p WHERE p.review_id=r.id) AS reports FROM foodcourt_reviews r JOIN chat_users u ON u.id=r.user_id ORDER BY reports DESC,r.id DESC LIMIT 100');
  return <main style={{ maxWidth: 960, margin: '40px auto', padding: 24 }}><a href="/admin?tab=foodcourt">Вернуться к фудкорту</a><h1>Отзывы о фудкорте</h1><p>Последние 100 отзывов за все годы. Жалобы показаны первыми. Скрытые отзывы и отзывы заблокированных участников исключаются из рейтинга.</p>{!rows.length ? <p>Отзывов пока нет.</p> : rows.map(row => <article key={row.id} style={{ padding: '20px 0', borderBottom: '1px solid #777' }}><strong>{data.foodcourt.find(item => item.id === row.vendor_id)?.name || row.vendor_id}</strong><p>{chatDisplayName(row.display_name)} · {'★'.repeat(row.stars)}{'☆'.repeat(5 - row.stars)} · {row.review_year}</p>{row.reports > 0 ? <p>Жалоб: {row.reports}</p> : null}<p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{row.deleted_at ? 'Отзыв удалён' : row.body}</p><form action={moderate}><input type="hidden" name="id" value={row.id} />{!row.deleted_at ? <button name="action" value="delete">Скрыть отзыв и оценку</button> : null}{row.is_active ? <button name="action" value="block" style={{ marginLeft: 16 }}>Ограничить доступ автора</button> : <span>Автор заблокирован</span>}</form></article>)}</main>;
}
