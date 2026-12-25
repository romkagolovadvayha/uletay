import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdminSession } from '@/lib/session';
import { getPool } from '@/lib/db';
import { chatId } from '@/lib/chat-input';
import { publishChatEvent } from '@/lib/chat-events';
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
      'UPDATE chat_users SET is_active=FALSE WHERE id=(SELECT user_id FROM chat_messages WHERE id=?)',
      [id],
    );
    await getPool().execute(
      'DELETE FROM chat_sessions WHERE user_id=(SELECT user_id FROM chat_messages WHERE id=?)',
      [id],
    );
  } else if (form.get('action') === 'delete') {
    await getPool().execute(
      "UPDATE chat_messages SET body='',deleted_at=NOW() WHERE id=? AND deleted_at IS NULL",
      [id],
    );
    publishChatEvent({ type: 'removed', id });
  }
  revalidatePath('/admin/chat');
}

export default async function ChatModeration({
  searchParams,
}: {
  searchParams: Promise<ModerationFilters>;
}) {
  try {
    await requireAdminSession();
  } catch {
    redirect('/admin/login');
  }
  return (
    <SectionShell activeTab="chat">
      <ModerationQueue filters={await searchParams} action={moderate} />
    </SectionShell>
  );
}
