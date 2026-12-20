import { createHash } from 'node:crypto';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import { getPool } from './db';
import { chatDisplayName } from './chat-input';
import { sendPushToChatUser } from './push';

export type ChatPushSubscription = { provider?: unknown; token?: unknown; endpoint?: unknown };

/** Bind only an existing, enabled subscription, using a still-valid server session. */
export async function bindChatPushSubscription(userId: number, bearer: string, input: ChatPushSubscription): Promise<void> {
  const provider = input.endpoint ? 'web' : String(input.provider);
  if (!['expo', 'rustore', 'web'].includes(provider)) throw new TypeError('Неизвестный провайдер уведомлений');
  const key = provider === 'web' ? input.endpoint : input.token;
  if (typeof key !== 'string' || !key || key.length > 4096) throw new TypeError('Неверная подписка уведомлений');
  const table = provider === 'rustore' ? 'push_rustore_subscriptions' : 'push_subscriptions';
  const column = provider === 'rustore' ? 'token_hash' : provider === 'web' ? 'endpoint_hash' : 'expo_token';
  const value = provider === 'expo' ? key : createHash('sha256').update(key).digest('hex');
  await getPool().execute(
    `INSERT INTO chat_push_subscriptions (provider, subscription_id, user_id)
     SELECT ?, p.id, s.user_id FROM ${table} p
     JOIN chat_sessions s ON s.token_hash = ? AND s.expires_at > NOW() AND s.user_id = ?
     JOIN chat_users u ON u.id = s.user_id AND u.is_active = TRUE
     WHERE p.${column} = ? AND p.active = TRUE
     ON DUPLICATE KEY UPDATE user_id = VALUES(user_id)`,
    [provider, createHash('sha256').update(bearer).digest('hex'), userId, value],
  );
}

export async function sendChatReplyNotification(messageId: number, sender = sendPushToChatUser) {
  const pool = getPool();
  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT m.body, u.display_name, r.user_id AS recipient_id
     FROM chat_messages m JOIN chat_users u ON u.id = m.user_id
     JOIN chat_messages r ON r.id = m.reply_to
     JOIN chat_users recipient ON recipient.id = r.user_id
     WHERE m.id = ? AND m.deleted_at IS NULL AND r.deleted_at IS NULL
       AND m.user_id <> r.user_id AND u.is_active = TRUE AND recipient.is_active = TRUE`,
    [messageId],
  );
  if (!rows[0]) return;
  // A concurrent request retry can return the same message. Claim it once.
  const [claim] = await pool.execute<ResultSetHeader>(
    'INSERT IGNORE INTO chat_reply_notifications (message_id) VALUES (?)', [messageId],
  );
  if (!claim.affectedRows) return;
  const row = rows[0];
  const result = await sender({
    title: 'Вам ответили в общем чате',
    body: `${chatDisplayName(row.display_name)}: ${row.body}`.replace(/\s+/g, ' ').slice(0, 500).replace(/[\uD800-\uDBFF]$/, ''),
    targetPath: '/chat',
  }, Number(row.recipient_id));
  if (result.errors.length) console.error('[chat-push] Delivery failed:', result.errors);
  return result;
}
