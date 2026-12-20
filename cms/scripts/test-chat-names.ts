import assert from 'node:assert/strict';
import type { RowDataPacket } from 'mysql2';
import { chatDisplayName } from '../src/lib/chat-input';
import { serializeMessage } from '../src/lib/chat';

assert.equal(chatDisplayName('Д&#39;Артаньян'), "Д'Артаньян");
assert.equal(chatDisplayName('А&amp;Б &quot;Музыка&quot; &#x1F3B8;'), 'А&Б "Музыка" 🎸');
assert.equal(chatDisplayName('А&amp;#039;Б &apos; &#x27;'), "А'Б ' '");
for (const plain of ['Ёлка 🎶', 'Rock & Roll', 'A&B', 'Иван-Илья', 'О’Брайен', '&#0; &#xD800; &#9999999; &nope;']) {
  assert.equal(chatDisplayName(plain), plain);
}
const body = 'В сообщении &amp; &#39; остаются как введены';
const message = serializeMessage({
  id: 2, user_id: 10, display_name: 'Д&#39;Артаньян', body, created_at: new Date(),
  reply_id: 1, reply_user_id: 11, reply_name: 'Рок &amp; ролл', reply_body: body,
} as unknown as RowDataPacket);
assert.equal(message.name, "Д'Артаньян");
assert.equal(message.reply?.name, 'Рок & ролл');
assert.equal(message.text, body);
assert.equal(message.reply?.text, body);
console.log('Chat display names, quoted authors and verbatim message bodies passed.');
