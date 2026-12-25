import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../api/apiFetch';
import { chatStore, type ChatMessage } from '../api/chatStore';

type ChatActionsOptions = {
  platform: 'native' | 'web';
  headers: () => Record<string, string>;
  read: <T>(response: Response) => Promise<T>;
  onAuthError: () => void;
};

type PendingMessage = { id: string; text: string; replyTo: number | null };

/** Each mounted composer owns its retry key, in-flight guard and feedback. */
export function useChatActions({ platform, headers, read, onAuthError }: ChatActionsOptions) {
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [sending, setSending] = useState(false);
  const inFlight = useRef(false);
  const pending = useRef<PendingMessage | null>(null);
  const web = platform === 'web';

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), web ? 5000 : 3500);
    return () => clearTimeout(timer);
  }, [notice, web]);

  // Web moderation uses the browser session. Native moderation can replay
  // against the API fallback with its bearer token.
  const options = () =>
    web ? { headers: headers(), credentials: 'include' as const } : { headers: headers(), replaySafe: true };

  async function postMessage(
    draft: string,
    reply: ChatMessage | null,
    onSent: (message: ChatMessage, text: string, replyTo: number | null) => void,
  ) {
    const text = draft.trim();
    if (!text || inFlight.current) return;
    if (web && [...text].length > 2000) {
      setError('Сообщение должно содержать не больше 2000 символов');
      return;
    }

    inFlight.current = true;
    setSending(true);
    setError('');
    const replyTo = reply?.id || null;
    try {
      // If the acknowledgement is lost, retrying the same text and reply
      // must reuse the key so the server cannot create a second message.
      if (pending.current?.text !== text || pending.current.replyTo !== replyTo) {
        const id = web ? crypto.randomUUID() : `native_${Date.now()}_${Math.random().toString(36).slice(2, 14)}`;
        pending.current = { text, replyTo, id };
      }
      const requestId = pending.current.id;
      const body = web ? { text, replyTo, requestId } : { id: requestId, text, replyTo, requestId };
      const response = await apiFetch('/chat/messages', {
        ...options(),
        method: 'POST',
        replaySafe: true,
        body: JSON.stringify(body),
      });
      const { message } = await read<{ message: ChatMessage }>(response);
      onSent(message, text, replyTo);
      pending.current = null;
    } catch (e) {
      const status = (e as { status?: number }).status;
      setError(web && status === 401 ? '' : (e as Error).message);
      if (status === 401 || (!web && status === 403)) onAuthError();
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  }

  async function report(id: number) {
    try {
      await read(
        await apiFetch('/chat/report', {
          ...options(),
          method: 'POST',
          body: JSON.stringify({ messageId: id }),
        }),
      );
      setNotice('Жалоба отправлена модератору');
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function remove(id: number) {
    try {
      await read(await apiFetch(`/chat/messages/${id}`, { ...options(), method: 'DELETE' }));
      chatStore.remove(id);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  }

  return { error, setError, notice, setNotice, sending, postMessage, report, remove };
}
