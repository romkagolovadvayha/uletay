import { chatFailure, chatResponse, ChatError, listChatMessages, sendChatMessage } from '@/lib/chat';
import { chatId } from '@/lib/chat-input';
import { after } from 'next/server';
import { sendChatReplyNotification } from '@/lib/chat-push';
export const dynamic='force-dynamic';
export async function GET(request:Request) {try{const url=new URL(request.url);let before,after;try{before=chatId(url.searchParams.get('before'));after=chatId(url.searchParams.get('after'));}catch{throw new ChatError('Неверная страница чата');}if(before&&after)throw new ChatError('Неверная страница чата');return chatResponse(await listChatMessages(before,after));}catch(error){return chatFailure(error);}}
export async function POST(request: Request) {
  try {
    const message = await sendChatMessage(request);
    if (message.reply) after(async () => {
      try { await sendChatReplyNotification(message.id); }
      catch { console.error('[chat-push] Reply notification failed'); }
    });
    return chatResponse({ message }, 201);
  } catch (error) { return chatFailure(error); }
}
