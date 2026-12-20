export type TransportOptions = { primary: string; fallbacks: string[]; fetcher?: typeof fetch; now?: () => number };
export type TransportInit = RequestInit & { replaySafe?: boolean };

/** A remembered route avoids paying the failed origin's timeout on every request. */
export function createFailoverFetch({ primary, fallbacks, fetcher = fetch, now = Date.now }: TransportOptions) {
  let preferred = primary;
  let preferredUntil = 0;
  const bases = [...new Set([primary, ...fallbacks])];

  // Preserve the Response API for streaming callers. JSON consumers can pass a
  // reader so the same cancellation and retry rules apply until the final byte.
  function transport(path: string, init?: TransportInit, timeoutMs?: number): Promise<Response>;
  function transport<T>(path: string, init: TransportInit, timeoutMs: number, read: (response: Response) => Promise<T>): Promise<T>;
  async function transport<T>(path: string, init: TransportInit = {}, timeoutMs = 10_000, read?: (response: Response) => Promise<T>): Promise<T | Response> {
    const { replaySafe = false, ...requestInit } = init;
    const safe = ['GET', 'HEAD'].includes((init.method || 'GET').toUpperCase()) || replaySafe;
    const sessionPath = path.startsWith('/chat/session') || path.startsWith('/chat/auth/');
    const first = !sessionPath && preferredUntil > now() ? preferred : primary;
    const candidates = safe && !sessionPath ? [first, ...bases.filter(base => base !== first)] : [first];
    const wantsJson = requestInit.headers && new Headers(requestInit.headers).get('Accept') === 'application/json';
    for (let index = 0; index < candidates.length; index++) {
      if (init.signal?.aborted) throw init.signal.reason || new DOMException('Aborted', 'AbortError');
      const base = candidates[index];
      const controller = new AbortController();
      const abort = () => controller.abort(init.signal?.reason);
      init.signal?.addEventListener('abort', abort, { once: true });
      const start = now();
      // An unresponsive origin should fail over quickly. Once headers arrive,
      // keep the full per-attempt budget for a large catalog on slow networks.
      let timer = setTimeout(() => controller.abort(), index === 0 && candidates.length > 1 ? Math.min(timeoutMs, 5500) : timeoutMs);
      const aborted = new Promise<never>((_, reject) => {
        controller.signal.addEventListener('abort', () => {
          reject(controller.signal.reason || Object.assign(new Error('Request aborted'), { name: 'AbortError' }));
        }, { once: true });
      });
      try {
        const response = await Promise.race([aborted, fetcher(`${base}${path}`, {
          ...requestInit, signal: controller.signal, credentials: base === primary ? init.credentials : 'omit',
        })]);
        const wrongType = wantsJson && response.ok && response.status !== 204 && !response.headers.get('content-type')?.includes('json');
        const retryable = response.status === 408 || response.status >= 500 || wrongType;
        if (retryable && index < candidates.length - 1) {
          void response.body?.cancel().catch(() => {});
          continue;
        }
        clearTimeout(timer);
        timer = setTimeout(() => controller.abort(), Math.max(0, timeoutMs - (now() - start)));
        const result = read ? await Promise.race([read(response), aborted]) : response;
        if (!retryable) {
          preferred = base;
          preferredUntil = base === primary ? 0 : now() + 60_000;
        }
        return result;
      } catch (error) {
        if (init.signal?.aborted || index === candidates.length - 1) throw error;
      } finally {
        clearTimeout(timer);
        init.signal?.removeEventListener('abort', abort);
      }
    }
    throw new Error('API unavailable');
  }
  return transport;
}
