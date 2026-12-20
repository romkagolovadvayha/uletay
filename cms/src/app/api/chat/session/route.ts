import { randomBytes } from 'node:crypto';
import { browserChatBearer, chatFailure, chatResponse, currentChatUser, getChatSession, requireChatUser } from '@/lib/chat';
import { vkAuthConfigured } from '@/lib/vk-auth';
import { getPool } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const session = await getChatSession();
    if (!session.csrf) {
      session.csrf = randomBytes(24).toString('base64url');
      await session.save();
    }
    const user = await currentChatUser(session);
    const bearer = user ? await browserChatBearer(user.id, request) : null;
    return chatResponse({ user, csrf: session.csrf, bearer, loginAvailable: vkAuthConfigured() });
  } catch (error) { return chatFailure(error); }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireChatUser(request);
    await getPool().execute('DELETE FROM chat_sessions WHERE user_id=?', [user.id]);
    await getPool().execute('DELETE FROM chat_push_subscriptions WHERE user_id=?', [user.id]);
    (await getChatSession()).destroy();
    return chatResponse({ ok: true });
  } catch (error) { return chatFailure(error); }
}
