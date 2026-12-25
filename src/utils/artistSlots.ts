import { getArtistWishId } from '../../shared/artist-identity';
import type { Headliner } from '../types';
import type { ProgramEvent } from '../components/programEvents';
import { favoriteKey } from './favoriteKeys';

type Artist = Pick<Headliner, 'id' | 'linkedHeadlinerIds'>;

export function programArtistIds(artist: Artist) {
  return new Set([artist.id, ...(artist.linkedHeadlinerIds ?? [])].map(getArtistWishId));
}

/**
 * An artist is one selection, even before publication or after a slot is replaced.
 * Only the current festival's performances participate. Autographs remain separate.
 */
export function artistFavorites(artists: Artist[], program: ProgramEvent[]) {
  const groups = new Map<string, Set<string>>();
  for (const artist of artists) {
    if (!artist.linkedHeadlinerIds?.length) continue;
    const ids = programArtistIds(artist);
    for (const id of ids) {
      const existing = groups.get(id);
      if (existing) for (const member of existing) ids.add(member);
    }
    for (const id of ids) groups.set(id, ids);
  }

  const owners = new Map<string, string>();
  const ownerForArtist = (id: string) => {
    const identity = getArtistWishId(id);
    const group = groups.get(identity);
    return favoriteKey('artist', group && group.size > 1 ? [...group].sort()[0] : identity);
  };
  for (const artist of artists) {
    owners.set(favoriteKey('artist', artist.id), ownerForArtist(artist.id));
  }
  for (const event of program) {
    if (event.kind === 'performance' && event.headlinerId) {
      owners.set(favoriteKey('performance', event.id), ownerForArtist(event.headlinerId));
    }
  }

  function owner(key: string) {
    // Old installations can contain a profile ID no longer listed under its former name.
    return owners.get(key) ?? (key.startsWith('artist:') ? ownerForArtist(key.slice('artist:'.length)) : key);
  }

  function expand(keys: string[]) {
    const selected = new Set(keys.map(owner));
    const result = new Set(selected);
    for (const [key, artist] of owners) if (selected.has(artist)) result.add(key);
    return result;
  }

  function update(keys: string[], key: string, added: boolean) {
    const target = owner(key);
    const next = keys.filter(item => owner(item) !== target);
    if (added) next.push(target);
    return next;
  }

  return { owner, expand, update };
}
