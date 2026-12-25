'use client';

import { useId, useMemo, useRef, useState } from 'react';
import { Check, Search, X } from 'lucide-react';
import { matchesAdminSearch, normalizeAdminSearch } from '@/lib/admin-navigation';
import { ProgramImage } from './ProgramList';
import { useEditorChange } from './EditorForm';

export type HeadlinerSearchOption = {
  id: string;
  name: string;
  aliases?: string;
  previewSrc?: string;
};

type Props = {
  name: string;
  headliners: HeadlinerSearchOption[];
  defaultValue?: string;
  required?: boolean;
  onSelect?: (id: string) => void;
};

export function HeadlinerSearchSelect({
  name,
  headliners,
  defaultValue = '',
  required,
  onSelect,
}: Props) {
  const uid = useId();
  const markDirty = useEditorChange();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const initial = headliners.find((item) => item.id === defaultValue);
  const [query, setQuery] = useState(initial?.name ?? '');
  const [selectedId, setSelectedId] = useState(initial?.id ?? '');
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const selected = headliners.find((item) => item.id === selectedId);
  const filtered = useMemo(() => {
    const matches = headliners.filter((item) => matchesAdminSearch(query, item.name, item.aliases));
    const q = normalizeAdminSearch(query);
    return matches.sort(
      (a, b) =>
        Number(normalizeAdminSearch(b.name).startsWith(q)) -
          Number(normalizeAdminSearch(a.name).startsWith(q)) || a.name.localeCompare(b.name, 'ru'),
    );
  }, [headliners, query]);

  function setSelection(item?: HeadlinerSearchOption) {
    const id = item?.id ?? '';
    input.current?.setCustomValidity(required && !id ? 'Выберите артиста из списка' : '');
    setSelectedId(id);
    onSelect?.(id);
    markDirty();
  }

  function pick(item: HeadlinerSearchOption) {
    setSelection(item);
    setQuery(item.name);
    setOpen(false);
    setCursor(0);
  }

  return (
    <div className="program-combo">
      <input type="hidden" name={name} value={selectedId} />
      {selected ? <ProgramImage src={selected.previewSrc} /> : <Search size={17} aria-hidden />}
      <input
        ref={input}
        type="text"
        role="combobox"
        aria-label="Артист"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? uid : undefined}
        aria-activedescendant={open && filtered[cursor] ? uid + '-' + cursor : undefined}
        required={required}
        value={query}
        placeholder="Найти артиста"
        autoComplete="off"
        onChange={(event) => {
          const value = event.target.value;
          setQuery(value);
          setOpen(true);
          setCursor(0);
          if (list.current) list.current.scrollTop = 0;
          setSelection(
            headliners.find((item) => normalizeAdminSearch(item.name) === normalizeAdminSearch(value)),
          );
        }}
        onFocus={(event) => {
          event.currentTarget.select();
          setOpen(true);
        }}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === 'Escape') {
            setOpen(false);
            return;
          }
          if (event.key === 'Enter' && open) {
            event.preventDefault();
            if (filtered[cursor]) pick(filtered[cursor]);
            return;
          }
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
          event.preventDefault();
          const next = !open
            ? 0
            : Math.max(0, Math.min(filtered.length - 1, cursor + (event.key === 'ArrowDown' ? 1 : -1)));
          setCursor(next);
          setOpen(true);
          list.current?.children[next]?.scrollIntoView({ block: 'nearest' });
        }}
      />
      {query && (
        <button
          type="button"
          aria-label="Очистить выбор артиста"
          onClick={() => {
            setQuery('');
            setSelection();
            setCursor(0);
            input.current?.focus();
            setOpen(true);
          }}
        >
          <X size={16} />
        </button>
      )}
      {open && (
        <ul
          id={uid}
          role="listbox"
          ref={list}
          aria-label="Артисты"
          onMouseDown={(event) => event.preventDefault()}
        >
          {filtered.map((item, index) => (
            <li
              key={item.id}
              id={uid + '-' + index}
              role="option"
              aria-selected={item.id === selectedId}
              className={cursor === index ? 'is-current' : undefined}
              onPointerMove={() => setCursor(index)}
              onClick={() => pick(item)}
            >
              <ProgramImage src={item.previewSrc} />
              <span>{item.name}</span>
              {item.id === selectedId && <Check size={16} />}
            </li>
          ))}
          {!filtered.length && (
            <li role="option" aria-disabled="true" aria-selected="false">
              Артист не найден
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
