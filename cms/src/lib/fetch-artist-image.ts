/** Third-party search results and redirects may still point to the retired provider. */
export async function fetchArtistImage(value: string, userAgent: string): Promise<Response> {
  let url = new URL(value);
  for (let redirects = 0; redirects <= 5; redirects++) {
    const host = url.hostname.toLowerCase().replace(/\.$/, '');
    if (!['https:', 'http:'].includes(url.protocol) ||
        /(^|\.)(last\.fm|lastfm\.ru|lastfm\.com|audioscrobbler\.com|lastfm\.freetls\.fastly\.net)$/.test(host) ||
        (host.endsWith('.fastly.net') && url.pathname.startsWith('/i/u/'))) {
      throw new Error('Image source unavailable');
    }
    const response = await fetch(url, { headers: { 'User-Agent': userAgent }, redirect: 'manual' });
    const location = response.headers.get('location');
    if (![301, 302, 303, 307, 308].includes(response.status) || !location) return response;
    await response.body?.cancel();
    url = new URL(location, url);
  }
  throw new Error('Too many image redirects');
}
