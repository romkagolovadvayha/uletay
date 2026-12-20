import { API_BASE_URL, API_FALLBACK_URLS } from '../config/api';
import { createFailoverFetch, type TransportInit } from './failover';
const transport=createFailoverFetch({primary:API_BASE_URL,fallbacks:API_FALLBACK_URLS});
export function apiFetch(path:string,init:TransportInit={},timeoutMs=10000) {return transport(path,init,timeoutMs);}

/** Non-2xx responses remain available to the caller for status handling. */
export function apiFetchJson(path: string, init: TransportInit = {}, timeoutMs = 10_000) {
  return transport(path, init, timeoutMs, async response => ({
    response,
    payload: response.ok && response.status !== 204 ? await response.json() as unknown : undefined,
  }));
}
