export const CHAT_MAX_LENGTH = 2000;
export function normalizeChatText(value: unknown): string {
  if (typeof value !== 'string') throw new Error('Напишите сообщение');
  const text = value.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  if (!text || [...text].length > CHAT_MAX_LENGTH) throw new Error(`Сообщение должно содержать от 1 до ${CHAT_MAX_LENGTH} символов`);
  return text;
}
export function chatId(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  if ((typeof value!=='number'&&typeof value!=='string') || (typeof value==='string'&&!/^[1-9][0-9]*$/.test(value)))throw new Error('Неверный номер сообщения');
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw new Error('Неверный номер сообщения');
  return id;
}
export function chatRequestId(value: unknown): string {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9_-]{16,64}$/.test(value)) throw new Error('Неверный идентификатор отправки');
  return value;
}

// VK may return HTML entities in otherwise plain text. Format stored names
// at the API boundary so existing messages and older clients benefit too.
const nameEntities: Record<string, string> = {
  amp: '&', apos: "'", quot: '"', lt: '<', gt: '>', nbsp: ' ',
  laquo: '«', raquo: '»', rsquo: '’', lsquo: '‘', ndash: '–', mdash: '—',
};
export function chatDisplayName(value: string): string {
  if (!value.includes('&')) return value;
  return value.replace(/&(?:amp;)?(#(?:[xX][0-9a-fA-F]{1,8}|[0-9]{1,8})|[a-zA-Z]{2,8});/g, (raw, key: string) => {
    if (!key.startsWith('#')) return Object.hasOwn(nameEntities, key) ? nameEntities[key] : raw;
    const code = /^#x/i.test(key) ? parseInt(key.slice(2), 16) : Number(key.slice(1));
    if (code < 32 || (code >= 127 && code <= 159) || (code >= 0xd800 && code <= 0xdfff) || code > 0x10ffff) return raw;
    return String.fromCodePoint(code);
  });
}
