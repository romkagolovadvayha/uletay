import { config } from './config';

// request_id alone is chosen by the client. Only a matching synthetic account
// AND fixture request identify a sample, so genuine messages keep their IDs.
const preview = process.env.NODE_ENV !== 'production' && config.dbName === 'uletay_web_design'
  && config.dbPort === 3352 && ['localhost', '127.0.0.1'].includes(config.dbHost);

export const sampleMessage = "(u.vk_id LIKE 'preview-chat-%' AND m.request_id LIKE 'preview-chat-v1-%')";
const sampleReply = "(ru.vk_id LIKE 'preview-chat-%' AND r.request_id LIKE 'preview-chat-v1-%')";
export const visibleMessage = preview ? 'TRUE' : `NOT ${sampleMessage}`;
export const visibleReply = preview ? 'TRUE' : `NOT ${sampleReply}`;

// Old clients can still have samples in their in-memory feeds after a deploy.
// Address the two indexed ranges independently, without scanning all messages.
const recentDeletes = 'SELECT id FROM chat_messages WHERE deleted_at>DATE_SUB(NOW(),INTERVAL 10 MINUTE) ORDER BY id DESC LIMIT 500';
export const removedMessages = preview ? recentDeletes : `
  (${recentDeletes}) UNION
  (SELECT m.id FROM chat_users u JOIN chat_messages m ON m.user_id=u.id WHERE ${sampleMessage})
`;
