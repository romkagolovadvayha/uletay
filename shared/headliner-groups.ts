type LinkedArtist = { id: string; linkedHeadlinerIds?: string[] };

export function getHeadlinerGroup<T extends LinkedArtist>(headliners: readonly T[], headlinerId: string): T[] {
  return resolveHeadlinerGroup(indexHeadliners(headliners), headlinerId);
}

export function indexHeadliners<T extends LinkedArtist>(headliners: readonly T[]) {
  return new Map(headliners.map((item) => [item.id, item]));
}

export function resolveHeadlinerGroup<T extends LinkedArtist>(byId: ReadonlyMap<string, T>, headlinerId: string): T[] {
  const start = byId.get(headlinerId);
  if (!start) {
    return [];
  }

  const visited = new Set<string>([headlinerId]);
  const queue = [...(start.linkedHeadlinerIds ?? [])];

  while (queue.length > 0) {
    const id = queue.pop();
    if (!id || visited.has(id)) {
      continue;
    }
    visited.add(id);
    const member = byId.get(id);
    if (!member) {
      continue;
    }
    for (const linkedId of member.linkedHeadlinerIds ?? []) {
      if (!visited.has(linkedId)) {
        queue.push(linkedId);
      }
    }
  }

  return [...visited]
    .map((id) => byId.get(id))
    .filter((item): item is T => Boolean(item));
}
