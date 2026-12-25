'use client';

import { useState } from 'react';
import { Check, ChevronDown, X } from 'lucide-react';
import { matchesAdminSearch } from '@/lib/admin-navigation';
import { useEditorChange } from './EditorForm';

type Props = {
  items: { id: string; name: string }[];
  selected?: string[];
};

export function SearchableTags({ items, selected = [], genres }: Props & { genres?: boolean }) {
  const markDirty = useEditorChange();
  const [query, setQuery] = useState('');
  const [values, setValues] = useState(selected);
  const visible = items.filter((item) => matchesAdminSearch(query, item.name));
  const toggle = (id: string) => {
    markDirty();
    setValues((previous) =>
      previous.includes(id) ? previous.filter((value) => value !== id) : [...previous, id],
    );
  };
  return (
    <section className="program-picker span-2">
      <div className="program-title">
        <strong>{genres ? 'Музыкальные жанры' : 'Связанные артисты'}</strong>
        <span className="count-badge">{values.length}</span>
      </div>
      {values.length > 0 && (
        <div className="program-tags">
          {values.map((id) => {
            const name = items.find((item) => item.id === id)?.name ?? id;
            return (
              <span key={id}>
                <input type="hidden" name={genres ? 'genres' : 'linkedHeadlinerIds'} value={id} />
                <button type="button" onClick={() => toggle(id)} aria-label={'Убрать «' + name + '»'}>
                  {name} <X size={13} />
                </button>
              </span>
            );
          })}
        </div>
      )}
      <details>
        <summary>
          {genres ? 'Выбрать жанры' : 'Связать с артистами'}
          <ChevronDown size={16} />
        </summary>
        <label data-no-dirty>
          <span className="visually-hidden">{genres ? 'Найти жанр' : 'Найти артиста'}</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={genres ? 'Например, фолк-рок' : 'Введите имя артиста'}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.preventDefault();
            }}
          />
        </label>
        <div className="program-options">
          {visible.map(({ id, name }) => (
            <button key={id} type="button" aria-pressed={values.includes(id)} onClick={() => toggle(id)}>
              {name}
              {values.includes(id) && <Check size={14} />}
            </button>
          ))}
          {!visible.length && <span className="hint">Совпадений нет</span>}
        </div>
      </details>
      {!genres && <p className="hint">У связанных карточек объединятся статистика и треки.</p>}
    </section>
  );
}

export function LinkedArtistsField(props: Props) {
  return <SearchableTags {...props} />;
}
