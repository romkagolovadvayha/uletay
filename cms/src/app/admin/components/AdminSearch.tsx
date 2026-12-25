'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { matchesAdminSearch, type AdminSearchItem } from '@/lib/admin-navigation';
import { AdminIcon } from './AdminIcon';

export function AdminSearch({ items }: { items: AdminSearchItem[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const results = (
    query.trim()
      ? items.filter((item) => matchesAdminSearch(query, item.title, item.detail, item.keywords))
      : items.filter((item) => item.detail === 'Раздел')
  ).slice(0, 18);
  function open() {
    setQuery('');
    dialog.current?.showModal();
    input.current?.focus();
  }
  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (
        !dialog.current?.open &&
        (((event.ctrlKey || event.metaKey) && event.code === 'KeyK') ||
          (event.key === '/' &&
            !(event.target as Element)?.closest?.('input,textarea,select,[contenteditable]') &&
            !document.querySelector('dialog[open]')))
      ) {
        event.preventDefault();
        open();
      }
    }
    document.addEventListener('keydown', keydown);
    return () => document.removeEventListener('keydown', keydown);
  }, []);
  return (
    <>
      <button
        type="button"
        className="admin-search-trigger"
        onClick={open}
        aria-label="Поиск по админке"
      >
        <AdminIcon name="search" size={18} />
        <span>Поиск по разделам, артистам, программе…</span>
        <kbd>Ctrl K</kbd>
      </button>
      <dialog
        ref={dialog}
        className="admin-search-dialog"
        aria-labelledby="admin-search-title"
        onKeyDown={(event) => {
          const links = Array.from(
            dialog.current?.querySelectorAll<HTMLAnchorElement>('.admin-search-results a') ?? [],
          );
          if (!links.length) return;
          const current = links.findIndex((link) => link === document.activeElement);
          if (event.key === 'Enter' && event.target === input.current) {
            event.preventDefault();
            links[0].click();
          }
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (current < 0 && event.target !== input.current) return;
            if (event.key === 'ArrowDown') links[(current + 1) % links.length].focus();
            else if (current === 0) input.current?.focus();
            else links[current < 0 ? links.length - 1 : current - 1].focus();
          }
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <div className="admin-search-box">
          <div className="admin-search-heading">
            <h2 id="admin-search-title">Быстрый переход</h2>
            <button
              type="button"
              className="icon-button"
              aria-label="Закрыть поиск"
              onClick={() => dialog.current?.close()}
            >
              <AdminIcon name="close" />
            </button>
          </div>
          <label className="admin-search-input">
            <span className="visually-hidden">Раздел, артист или точка питания</span>
            <AdminIcon name="search" />
            <input
              ref={input}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Раздел, артист или точка питания…"
            />
          </label>
          <div className="admin-search-results" aria-label="Результаты поиска">
            {results.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={(event) => {
                  if (!event.defaultPrevented) dialog.current?.close();
                }}
              >
                <span>
                  <strong>{item.title}</strong>
                  <small>{item.detail}</small>
                </span>
                <AdminIcon name="arrow" size={18} />
              </Link>
            ))}
            {!results.length && (
              <p className="empty-state" role="status">
                Ничего не найдено. Попробуйте другое название.
              </p>
            )}
          </div>
          <p className="admin-search-footer">↑ ↓ Выбрать · Enter Открыть · Esc Закрыть</p>
        </div>
      </dialog>
    </>
  );
}
