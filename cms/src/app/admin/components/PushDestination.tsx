'use client';

import { useState } from 'react';
import type { AppData } from '@/types';
import { matchesAdminSearch } from '@/lib/admin-navigation';

const screens: [string, string][] = [
  ['/', 'Главная'],
  ['/schedule', 'Расписание'],
  ['/favorites', 'Моё расписание'],
  ['/map', 'Карта'],
  ['/autographs', 'Автограф-сессии'],
  ['/headliners', 'Хэдлайнеры'],
  ['/playlist', 'Плейлист'],
  ['/foodcourt', 'Фудкорт'],
  ['/chat', 'Чат фестиваля'],
  ['/about', 'О фестивале'],
  ['/rules', 'Правила'],
  ['/settings', 'Настройки'],
];

const groups = [
  { id: 'schedule', name: 'Выступление', path: '/schedule/live/' },
  { id: 'autographs', name: 'Автограф-сессия', path: '/autographs/' },
  { id: 'headliners', name: 'Артист', path: '/headliners/' },
  { id: 'foodcourt', name: 'Заведение', path: '/foodcourt/' },
] as const;

export function PushDestination({
  data,
  setDestination,
}: {
  data: AppData;
  setDestination: (name: string) => void;
}) {
  const [target, setTarget] = useState('/');
  const [query, setQuery] = useState('');
  const [choice, setChoice] = useState('');
  const [custom, setCustom] = useState('');
  const group = groups.find((entry) => entry.id === target);
  const options =
    group &&
    data[group.id]
      .map((item) => ({
        path: group.path + encodeURIComponent(item.id),
        name: 'artist' in item ? item.artist + ' · ' + item.date + ', ' + item.startTime : item.name,
      }))
      .filter((item) => matchesAdminSearch(query, item.name));

  return (
    <>
      <label>
        Экран при нажатии
        <select
          name={group || target === 'custom' ? undefined : 'targetPath'}
          value={target}
          onChange={(e) => {
            const selection = e.target.value;
            setTarget(selection);
            setQuery('');
            setChoice('');
            setDestination(
              selection === 'custom'
                ? custom.trim()
                : (screens.find(([url]) => url === selection)?.[1] ?? ''),
            );
          }}
        >
          <optgroup label="Основные экраны">
            {screens.map(([path, label]) => (
              <option key={path} value={path}>
                {label}
              </option>
            ))}
          </optgroup>
          <optgroup label="Конкретная карточка">
            {groups.map(
              (entry) =>
                data[entry.id].length > 0 && (
                  <option key={entry.id} value={entry.id}>
                    {entry.name}…
                  </option>
                ),
            )}
            <option value="custom">Указать адрес вручную…</option>
          </optgroup>
        </select>
      </label>
      {group && options && (
        <div className="cm-stack">
          <label>
            Найти карточку
            <input
              type="search"
              placeholder="Поиск по названию или дате"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setChoice('');
                setDestination('');
              }}
            />
          </label>
          <label>
            {group.name}
            <select
              required
              name="targetPath"
              value={choice}
              onChange={(e) => {
                setChoice(e.target.value);
                setDestination(e.target.value ? e.target.selectedOptions[0].text : '');
              }}
            >
              <option value="">
                {options.length ? 'Выберите из списка · ' + options.length : 'Нет совпадений'}
              </option>
              {options.map((item) => (
                <option key={item.path} value={item.path}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {target === 'custom' && (
        <label>
          Адрес внутри приложения
          <input
            name="customPath"
            required
            pattern="/(?!/).*"
            maxLength={255}
            value={custom}
            onChange={(e) => {
              setCustom(e.target.value);
              setDestination(e.target.value.trim());
            }}
            placeholder="/map/entrance-main"
            autoComplete="off"
            title="Укажите внутренний адрес, который начинается с одного знака /"
          />
        </label>
      )}
    </>
  );
}
