const ESCAPE = '~';

/**
 * Keeps an entity id inside one URL segment without relying on encoded slashes,
 * which nginx and client-side routers may normalize differently.
 */
export function encodeSeoRouteId(value: string): string {
  return value
    .replaceAll(ESCAPE, '~7E')
    .replaceAll('/', '~2F')
    .replaceAll('.', '~2E');
}

export function decodeSeoRouteId(value: string): string {
  return value
    .replaceAll(/~2F/gi, '/')
    .replaceAll(/~2E/gi, '.')
    .replaceAll(/~7E/gi, ESCAPE);
}

export function decodeSeoRouteParam(value: string): string {
  try {
    return decodeSeoRouteId(decodeURIComponent(value));
  } catch {
    return decodeSeoRouteId(value);
  }
}
