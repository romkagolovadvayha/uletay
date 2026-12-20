import { chatFailure, chatResponse, ChatError, requireChatUser } from '@/lib/chat';
import { chatId } from '@/lib/chat-input';
import { getPool } from '@/lib/db';
import { consumeRateLimit } from '@/lib/rate-limit';
import { visibleMessage } from '@/lib/chat-visibility';

export async function POST(request: Request) {
  try {
    const user = await requireChatUser(request);
    consumeRateLimit('chat-report', String(user.id), 10, 60_000);
    const input = await request.json();
    const id = chatId(input.messageId);
    if (!id) throw new ChatError('Неверный номер сообщения');
    await getPool().execute(
      `INSERT IGNORE INTO chat_reports (message_id,user_id)
       SELECT m.id,? FROM chat_messages m JOIN chat_users u ON u.id=m.user_id
       WHERE m.id=? AND m.deleted_at IS NULL AND ${visibleMessage}`,
      [user.id, id],
    );
    return chatResponse({ ok: true });
  } catch (error) { return chatFailure(error); }
}
