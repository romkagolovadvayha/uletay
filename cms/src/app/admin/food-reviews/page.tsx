import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdminSession } from '@/lib/session';
import { getPool } from '@/lib/db';
import { getClientAppData } from '@/lib/app-data';
import { chatId } from '@/lib/chat-input';
import { SectionShell } from '../components/SectionShell';
import { ModerationQueue, type ModerationFilters } from '../components/ModerationQueue';

export const dynamic = 'force-dynamic';

async function moderate(form: FormData) {
  'use server';
  await requireAdminSession();
  const id = chatId(form.get('id'));
  if (!id) return;
  if (form.get('action') === 'block') {
    await getPool().execute(
      'UPDATE chat_users SET is_active=FALSE WHERE id=(SELECT user_id FROM foodcourt_reviews WHERE id=?)',
      [id],
    );
    await getPool().execute(
      'DELETE FROM chat_sessions WHERE user_id=(SELECT user_id FROM foodcourt_reviews WHERE id=?)',
      [id],
    );
  } else if (form.get('action') === 'delete') {
    await getPool().execute(
      "UPDATE foodcourt_reviews SET body='',deleted_at=NOW(),moderated_at=NOW() WHERE id=? AND deleted_at IS NULL",
      [id],
    );
  }
  revalidatePath('/admin/food-reviews');
}

export default async function FoodReviewsModeration({
  searchParams,
}: {
  searchParams: Promise<ModerationFilters>;
}) {
  try {
    await requireAdminSession();
  } catch {
    redirect('/admin/login');
  }
  const data = await getClientAppData();
  return (
    <SectionShell activeTab="food-reviews">
      <ModerationQueue filters={await searchParams} vendors={data.foodcourt} action={moderate} />
    </SectionShell>
  );
}
