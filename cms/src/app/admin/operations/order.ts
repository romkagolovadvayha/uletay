import { AppDataConflictError, getAppData, saveAppData } from '@/lib/app-data';

export async function reorderCatalog(
  section: 'headliners' | 'foodcourt',
  ids: string[],
  revision?: string,
): Promise<{ ok: true; revision: string } | { ok: false; error: string }> {
  if (!Array.isArray(ids) || ids.length === 0) {
    return { ok: false, error: 'Пустой список' };
  }

  const data = await getAppData();
  const items = data[section];
  const byId = new Map(items.map((item) => [item.id, item] as const));
  const position = new Map<string, number>();

  for (const id of ids) {
    if (typeof id !== 'string' || !id.trim() || position.has(id)) {
      continue;
    }
    const item = byId.get(id);
    if (!item) {
      return { ok: false, error: 'Неизвестная запись' };
    }
    position.set(id, position.size);
  }

  // Stable sort leaves omitted items in their original order.
  items.sort((a, b) => (position.get(a.id) ?? position.size) - (position.get(b.id) ?? position.size));
  data.revision = revision;
  try {
    await saveAppData(data);
    return { ok: true, revision: data.revision! };
  } catch (error) {
    return { ok: false, error: error instanceof AppDataConflictError ? error.message : 'Не удалось сохранить порядок' };
  }
}
