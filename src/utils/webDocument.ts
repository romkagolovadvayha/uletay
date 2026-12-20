/** A route is checked on entry, not on local state changes (such as search text). */
export function isCatalogPath(path: string) {
  return /^\/(?:$|(?:rules|help|schedule|autographs|map|foodcourt|wishes|headliners)(?:\/|$))/.test(path);
}

/** Keep the existing, usable HTML instead of serializing another copy of the
 * map or catalog into every page. A matching cache or a lineup preview can
 * render immediately. Chat, personal screens and offline launches never wait. */
export function pendingWebDocument(page: Document, revision: string | undefined, online: boolean) {
  if (!online || !isCatalogPath(page.location.pathname)) return null;
  const published = page.querySelector('meta[name="uletay-revision"]')?.getAttribute('content');
  if (published && revision === published) return null;
  if (page.getElementById('festival-lineup-data') && !revision) return null;
  return page.getElementById('seo-fallback');
}
