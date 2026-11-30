import { bindChatPushSubscription, type ChatPushSubscription } from '@/lib/chat-push';
import { chatFailure, chatResponse, ChatError, requireChatUser } from '@/lib/chat';
import { readRequestJson, RequestJsonError } from '@/lib/request-json';
import { consumeRateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const user = await requireChatUser(request);
    const bearer = request.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
    if (!bearer) throw new ChatError('Войдите ещё раз, чтобы включить уведомления об ответах', 401);
    consumeRateLimit('chat-push-subscription', String(user.id), 60, 60_000);
    const input = await readRequestJson(request, 8192);
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new ChatError('Неверная подписка уведомлений');
    await bindChatPushSubscription(user.id, bearer, input as ChatPushSubscription);
    return chatResponse({ ok: true });
  } catch (error) {
    if (error instanceof RequestJsonError) return chatResponse({ error: error.message }, error.status);
    if (error instanceof TypeError) return chatResponse({ error: error.message }, 400);
    return chatFailure(error);
  }
}
