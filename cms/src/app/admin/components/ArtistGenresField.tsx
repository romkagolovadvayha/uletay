'use client';

import Link from 'next/link';
import { useState } from 'react';
import { isVkMusicUrl } from '../../../../../shared/vk-headliners';
import { adminHref, normalizeAdminSearch } from '@/lib/admin-navigation';
import { ARTIST_GENRE_OPTIONS } from '../../../../../shared/music-genres';
import { SearchableTags } from './LinkedArtistsField';

const artistKey = (value: string) => normalizeAdminSearch(value).replace(/\s+/g, ' ');

export function ArtistNameField({
  initial = '',
  others,
}: {
  initial?: string;
  others: { id: string; name: string }[];
}) {
  const [duplicate, setDuplicate] = useState<string>();
  return (
    <div className="span-2">
      <label>
        Имя артиста или группы
        <input
          name="name"
          defaultValue={initial}
          required
          pattern=".*\S.*"
          onChange={(event) => {
            const value = artistKey(event.currentTarget.value);
            const existing = others.find((item) => artistKey(item.name) === value);
            setDuplicate(existing?.id);
            event.currentTarget.setCustomValidity(
              existing ? 'Артист с таким именем уже есть в каталоге' : '',
            );
          }}
        />
      </label>
      {duplicate && (
        <p className="hint" role="status">
          Такой артист уже есть.{' '}
          <Link href={adminHref('headliners', { edit: duplicate })} target="_blank" rel="noopener">
            Открыть карточку ↗
          </Link>
        </p>
      )}
    </div>
  );
}

export function ArtistMusicLink({ initial }: { initial: string }) {
  return (
    <label>
      Ссылка на VK Музыку
      <input
        name="vkMusicUrl"
        type="url"
        maxLength={1000}
        defaultValue={initial}
        placeholder="https://vk.ru/artist/…"
        onChange={(event) => {
          const value = event.currentTarget.value.trim();
          event.currentTarget.setCustomValidity(
            !value || isVkMusicUrl(value)
              ? ''
              : 'Укажите HTTPS-ссылку на артиста, альбом или плейлист в VK Музыке',
          );
        }}
      />
      <span className="hint">
        Страница артиста, альбом или плейлист. Без ссылки откроется поиск по имени.
      </span>
    </label>
  );
}

const items = ARTIST_GENRE_OPTIONS.map((name) => ({ id: name, name }));

export function ArtistGenresField({ selected = [] }: { selected?: string[] }) {
  return (
    <>
      <input type="hidden" name="genresPresent" value="1" />
      <SearchableTags items={items} selected={selected} genres />
    </>
  );
}
