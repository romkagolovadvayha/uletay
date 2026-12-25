'use client';

import {
  Ambulance, Box, CarFront, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Crosshair,
  DoorOpen, Droplets, Eye, EyeOff, Fence, Hand, Info, LocateFixed, Magnet, Map, Maximize2, Minimize2,
  Mic2, Minus, MousePointer2, Move, Plus, Redo2, RotateCcw, RotateCw, Scaling,
  Search, Shield, ShowerHead, SquareDashed, Store, Tent, Toilet, Trees, Undo2,
  Utensils, X, type LucideIcon,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useLatestRef } from '@/hooks/useLatestRef';
import { normalizeAdminSearch } from '@/lib/admin-navigation';
import type { FestivalMapConfig, MapPathsGeoJson, MapPoisGeoJson, MapZonesGeoJson } from '@/types';
import type { VenueObjects, VenueTransform } from '../../../../../src/types/map';
import { buildSiteData, loadVenueFrame, postToVenue, sendSiteImages } from '../../../../../src/components/map/editor';
import css from './VenueObjectEditor.module.css';

type Props = {
  config: FestivalMapConfig;
  zones: MapZonesGeoJson;
  paths: MapPathsGeoJson;
  pois: MapPoisGeoJson;
  objects: VenueObjects;
  onChange: (next: VenueObjects) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
};

type Item = { id: number; name: string; category: string; x: number; z: number };
type Field = Exclude<keyof VenueTransform, 'hidden'>;
type Send = (command: { type: string; [key: string]: unknown }) => void;

const tools = [
  ['select', 'Выбор', MousePointer2, 'V', 'Тяните объект мышью. Для группы нажимайте Ctrl или ⌘ при выборе.'],
  ['box', 'Рамка', SquareDashed, 'B', 'Обведите объекты мышью. Удерживайте Ctrl или ⌘, чтобы добавить к выделению.'],
  ['move', 'Сдвиг', Move, 'G', 'Тяните выделение по карте. Зажмите Shift для шага в 1 м.'],
  ['rotate', 'Поворот', RotateCw, 'R', 'Тяните влево или вправо для поворота вокруг центра. Shift даёт шаг 15°.'],
  ['scale', 'Размер', Scaling, 'S', 'Тяните вправо или вверх для увеличения, влево или вниз для уменьшения. Shift даёт шаг 10%.'],
  ['pan', 'Рука', Hand, 'H', 'Тяните карту, чтобы перемещаться. Правая кнопка мыши поворачивает обзор.'],
] as const;
type Tool = typeof tools[number][0];

const groups: Record<string, [string, LucideIcon]> = {
  stage: ['Сцены', Mic2], entrance: ['Входы', DoorOpen], medical: ['Медпункты', Ambulance],
  security: ['Охрана', Shield], info: ['Информация', Info], water: ['Вода', Droplets],
  shower: ['Душевые', ShowerHead], toilet: ['Туалеты', Toilet], foodcourt: ['Фудкорт', Utensils],
  building: ['Павильоны', Store], custom: ['Прочее', Box], autocamp: ['Автокемпинг', CarFront],
  comfort: ['Комфорт', Tent], camping: ['Палатки', Tent], parking: ['Парковка', CarFront],
  tree: ['Деревья', Trees], fence: ['Ограждения', Fence],
};
const rank = Object.fromEntries(Object.keys(groups).map((key, i) => [key, i]));
const baseline: VenueTransform = { dx: 0, dz: 0, angle: 0, scale: 1, lift: 0 };
const fields: [Field, string, string, number, number][] = [
  ['dx', 'Сдвиг X', 'м', -3000, 3000],
  ['dz', 'Сдвиг Z', 'м', -3000, 3000],
  ['angle', 'Поворот', '°', -360, 360],
  ['scale', 'Размер', '%', 10, 800],
  ['lift', 'Высота', 'м', -10, 100],
];

function Inspector({ ids, item, objects, send }: {
  ids: number[]; item?: Item; objects: VenueObjects; send: Send;
}) {
  const values = ids.map(id => objects[id] ?? baseline);
  const multiple = ids.length > 1;
  const hidden = values.some(item => item.hidden);
  const heading = multiple ? 'Выбрано ' + ids.length : item?.name ?? 'Объект №' + ids[0];
  const [warning, setWarning] = useState('');
  const [collapsed, setCollapsed] = useState(false);
  const apply = (action: string, value?: number, field?: Field) =>
    send({ type: 'editObjects', action, value, field });

  return (
    <div className={css.inspector}>
      <div className={css.selection}>
        <button className={css.heading} type="button" aria-expanded={!collapsed} title={collapsed ? 'Развернуть свойства' : 'Свернуть свойства'}
          onClick={() => setCollapsed(c => !c)}>
          <ChevronDown size={15} aria-hidden />
          <strong role="status" title={heading}>{heading}</strong>
        </button>
        <button type="button" title="Показать выделение (F)" aria-label="Показать выделение"
          onClick={() => apply('focus')}><Crosshair size={16} aria-hidden /></button>
        <button type="button" title="Снять выделение (Esc)" aria-label="Снять выделение"
          onClick={() => send({ type: 'selectObjects', ids: [] })}><X size={16} aria-hidden /></button>
      </div>
      {!collapsed && <>
        {multiple && <p>Значение поля применится к каждому объекту.</p>}
        <div className={css.fields}>
          {fields.map(([field, label, unit, min, max]) => {
            const value = values[0][field];
            const mixed = multiple && values.some(v => v[field] !== value);
            const factor = field === 'scale' ? 100 : 1;
            const shown = mixed ? '' : String(Number((value * factor).toFixed(3)));
            return (
              <label key={field}>
                {label}
                <span>
                  <input
                    key={shown}
                    aria-label={label}
                    type="number"
                    inputMode="decimal"
                    defaultValue={shown}
                    placeholder={mixed ? 'Разные' : undefined}
                    min={min} max={max} step="any"
                    title={label + ' от ' + min + ' до ' + max + ' ' + unit}
                    onFocus={e => { setWarning(''); e.currentTarget.select(); }}
                    onKeyDown={e => {
                      if (e.key === 'Escape') e.currentTarget.value = shown;
                      if (e.key === 'Enter' || e.key === 'Escape') {
                        e.preventDefault();
                        e.currentTarget.blur();
                      }
                    }}
                    onBlur={e => {
                      const input = e.currentTarget;
                      if (input.value === shown && !input.validity.badInput) return;
                      if (input.value === '' || !input.validity.valid) {
                        input.value = shown;
                        setWarning(label + ' от ' + min + ' до ' + max + ' ' + unit);
                        return;
                      }
                      const next = input.valueAsNumber / factor;
                      // The model normalizes angles and rounds to 0.001. Let
                      // the resulting transform supply the final display value.
                      input.value = shown;
                      apply('set', next, field);
                    }}
                  />
                  <small>{unit}</small>
                </span>
              </label>
            );
          })}
          <button type="button" title="Повернуть выделение на 90°" onClick={() => apply('rotate', 90)}>
            <RotateCw size={15} aria-hidden /> +90°
          </button>
        </div>
        {warning && <p role="alert">{warning}</p>}
        <div className={css.actions}>
          <button type="button" onClick={() => apply(hidden ? 'show' : 'hide')}>
            {hidden ? <Eye size={15} aria-hidden /> : <EyeOff size={15} aria-hidden />}
            {hidden ? 'Показать' : 'Скрыть'}
          </button>
          <button type="button" onClick={() => apply('reset')} disabled={!ids.some(id => objects[id])}
            title="Вернуть исходные параметры выделенных объектов">
            <RotateCcw size={15} aria-hidden /> Сбросить
          </button>
        </div>
      </>}
    </div>
  );
}

const pageSize = 40;

function Catalog({ items, objects, ids, send }: {
  items: Item[]; objects: VenueObjects; ids: number[]; send: Send;
}) {
  const [query, setQuery] = useState('');
  const [changes, setChanges] = useState(false);
  const [page, setPage] = useState(0);
  const selected = useMemo(() => new Set(ids), [ids]);
  // Only rebuild the text index when a new model loads, never during a drag.
  const index = useMemo(() => items.map(item => ({
    item, text: normalizeAdminSearch(item.name + ' ' + (groups[item.category]?.[0] ?? '') + ' #' + item.id),
  })), [items]);
  const words = useMemo(() => normalizeAdminSearch(query).split(/\s+/).filter(Boolean), [query]);
  const filters = changes ? objects : null;
  const results = useMemo(() => index.filter(({ item, text }) =>
    (!filters || filters[item.id]) && words.every(word => text.includes(word))), [index, filters, words]);
  const pages = Math.max(1, Math.ceil(results.length / pageSize));
  const current = Math.min(page, pages - 1);
  const modified = Object.keys(objects).length;
  return (
    <div className={css.catalog}>
      <div className={css.tabs} role="group" aria-label="Список объектов">
        <button type="button" aria-pressed={!changes} onClick={() => { setChanges(false); setPage(0); }}>
          Объекты <span>{items.length.toLocaleString('ru')}</span>
        </button>
        <button type="button" aria-pressed={changes} onClick={() => { setChanges(true); setPage(0); }}>
          Правки <span>{modified}</span>
        </button>
      </div>
      <label className={css.search}>
        <Search size={16} aria-hidden />
        <input type="search" aria-label="Поиск 3D-объектов" placeholder="Название или номер"
          value={query} onChange={e => { setQuery(e.currentTarget.value); setPage(0); }} />
      </label>
      <div className={css.items} key={current + ':' + changes + ':' + query}>
        {results.slice(current * pageSize, (current + 1) * pageSize).map(({ item }) => {
          const [label, Icon] = groups[item.category] ?? groups.custom;
          const checked = selected.has(item.id);
          const override = objects[item.id];
          return (
            <button type="button" key={item.id} aria-pressed={checked} className={css.row}
              title={item.name + ' · ' + label + ' · #' + item.id}
              onClick={event => {
                const add = event.ctrlKey || event.metaKey;
                const next = !add ? [item.id] : checked
                  ? ids.filter(id => id !== item.id) : [...ids, item.id];
                send({ type: 'selectObjects', ids: next, focus: next.length > 0 });
              }}>
              <span className={css.glyph}><Icon size={16} aria-hidden /></span>
              <span className={css.name}>{item.name}</span>
              {override?.hidden ? <EyeOff size={14} aria-label="Скрыт" />
                : override && <span className={css.dot} role="img" aria-label="Изменён" />}
              <small>#{item.id}</small>
            </button>
          );
        })}
        {!results.length && <p>{changes && !modified ? 'Здесь появятся изменённые объекты.' : 'Ничего не найдено'}</p>}
      </div>
      {pages > 1 && <div className={css.pager}>
        <button type="button" aria-label="Предыдущая страница" disabled={current === 0}
          onClick={() => setPage(current - 1)}><ChevronLeft size={15} aria-hidden /></button>
        <span>{current * pageSize + 1}–{Math.min((current + 1) * pageSize, results.length)} из {results.length.toLocaleString('ru')}</span>
        <button type="button" aria-label="Следующая страница" disabled={current + 1 === pages}
          onClick={() => setPage(current + 1)}><ChevronRight size={15} aria-hidden /></button>
      </div>}
    </div>
  );
}

export default function VenueObjectEditor({
  config, zones, paths, pois, objects, onChange, undo, redo, canUndo, canRedo,
}: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const applied = useRef<VenueObjects | null>(null);
  const [html, setHtml] = useState('');
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [items, setItems] = useState<Item[]>([]);
  const [ids, setIds] = useState<number[]>([]);
  const [fullscreen, setFullscreen] = useState(false);
  const [canExpand, setCanExpand] = useState(() => typeof document !== 'undefined' && !!document.fullscreenEnabled);
  useEffect(() => {
    const sync = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  const [mode, setMode] = useState<'3d' | '2d'>('3d');
  const [tool, setTool] = useState<Tool>('select');
  const [snap, setSnap] = useState(false);
  const [help, setHelp] = useState(false);
  const current = useLatestRef({ onChange, undo, redo, canUndo, canRedo });
  const send = useCallback<Send>(command => postToVenue(frame, command), []);
  const site = useMemo(() => buildSiteData({ zones, paths, pois, filter: 'all' }), [zones, paths, pois]);
  const activeTool = tools.find(t => t[0] === tool)!;
  const loaded = ready && items.length > 0 && !failed;

  useEffect(() => loadVenueFrame(frame, setHtml, message => {
    const actions = current.current;
    switch (message.type) {
      case 'ready': applied.current = null; setReady(true); break;
      case 'error': setFailed(true); break;
      case 'objectCatalog':
        if (Array.isArray(message.items)) {
          const catalog: Item[] = message.items.filter(item => item && Number.isInteger(item.id)
            && typeof item.name === 'string' && typeof item.category === 'string');
          catalog.sort((a, b) => (rank[a.category] ?? 20) - (rank[b.category] ?? 20));
          setItems(catalog);
        }
        break;
      case 'objectSelection':
        if (Array.isArray(message.ids)) setIds(message.ids.filter(Number.isInteger));
        break;
      case 'objectChanges':
        if (message.data && typeof message.data === 'object' && !Array.isArray(message.data)) {
          applied.current = message.data as VenueObjects;
          actions.onChange(applied.current);
        }
        break;
      case 'history':
        if (message.redo && actions.canRedo) actions.redo();
        if (!message.redo && actions.canUndo) actions.undo();
        break;
      case 'editorTool':
        if (tools.some(t => t[0] === message.tool)) setTool(message.tool as Tool);
        break;
    }
  }, () => setFailed(true)), [attempt, current]);

  useEffect(() => {
    if (ready) send({ type: 'site', data: site });
  }, [ready, send, site]);
  useEffect(() => {
    if (ready) send({ type: 'state', data: { mode, top: 8, bottom: 8, reduceMotion: true } });
  }, [ready, send, mode]);
  useEffect(() => {
    // A large group may contain thousands of transforms. Only send the
    // initial draft and changes from outside the frame, including undo/redo.
    if (ready && applied.current !== objects) {
      applied.current = objects;
      send({ type: 'objects', data: objects });
    }
  }, [ready, send, objects]);
  useEffect(() => {
    if (ready) send({ type: 'editor', tool, snap });
  }, [ready, send, tool, snap]);
  useEffect(() => {
    if (ready) return sendSiteImages(config, zones, path => path, send);
  }, [ready, config, zones, send]);
  useEffect(() => {
    if (!ready || loaded || failed) return;
    const timer = window.setTimeout(() => setFailed(true), 15000);
    return () => window.clearTimeout(timer);
  }, [ready, loaded, failed]);

  // The frame handles shortcuts while the canvas owns focus. Keep them alive
  // after a toolbar/list click without intercepting typing or browser shortcuts.
  function shortcut(event: KeyboardEvent<HTMLDivElement>) {
    if (!loaded || event.target instanceof HTMLInputElement || event.altKey) return;
    const mod = event.ctrlKey || event.metaKey;
    if (mod && (event.code === 'KeyZ' || event.code === 'KeyY')) {
      const repeat = event.code === 'KeyY' || event.shiftKey;
      if (repeat && canRedo) redo();
      if (!repeat && canUndo) undo();
    } else if (mod) return;
    else if (event.key === 'Escape') {
      if (help) setHelp(false);
      else send({ type: 'selectObjects', ids: [] });
    } else if (event.code === 'KeyF') send({ type: 'editObjects', action: 'focus' });
    else if (event.key === 'Delete') send({ type: 'editObjects', action: 'hide' });
    else {
      const match = tools.find(t => 'Key' + t[3] === event.code);
      if (!match) return;
      setTool(match[0]);
    }
    event.preventDefault();
    event.stopPropagation();
  }

  return (
    <div className={css.editor} onKeyDown={shortcut} data-map-engine="venue-editor">
      <div className={css.toolbar}>
        <div className={css.tools} role="group" aria-label="Инструменты 3D-редактора">
          {tools.map(([key, label, Icon, hotkey]) => (
            <button type="button" key={key} title={label + ' (' + hotkey + ')'} aria-label={label}
              aria-pressed={tool === key} aria-keyshortcuts={hotkey}
              onClick={() => setTool(key)}>
              <Icon size={17} aria-hidden /><span>{label}</span>
            </button>
          ))}
        </div>
        <div className={css.history}>
          <button type="button" aria-label="Привязка" title="Шаг 1 м, 15° и 10% (Shift)" aria-pressed={snap}
            onClick={() => setSnap(s => !s)}><Magnet size={16} aria-hidden /> Привязка</button>
          <button type="button" title="Отменить (Ctrl+Z)" aria-label="Отменить" disabled={!canUndo}
            onClick={undo}><Undo2 size={17} aria-hidden /></button>
          <button type="button" title="Повторить (Ctrl+Y)" aria-label="Повторить" disabled={!canRedo}
            onClick={redo}><Redo2 size={17} aria-hidden /></button>
          {canExpand && (
            <button type="button" title={fullscreen ? 'Свернуть' : 'На весь экран'}
              aria-label={fullscreen ? 'Свернуть' : 'На весь экран'}
              onClick={event => {
                const panel = event.currentTarget.closest<HTMLElement>('.map-draw-editor');
                const change = fullscreen ? document.exitFullscreen() : panel?.requestFullscreen();
                void change?.catch(() => setCanExpand(false));
              }}>
              {fullscreen ? <Minimize2 size={17} aria-hidden /> : <Maximize2 size={17} aria-hidden />}
            </button>
          )}
          <button type="button" title="Управление мышью и клавишами" aria-label="Подсказки 3D-редактора"
            aria-expanded={help} onClick={() => setHelp(h => !h)}><CircleHelp size={17} aria-hidden /></button>
        </div>
      </div>
      {help && <div className={css.help}>
        <p><b>Выделение</b> Ctrl или ⌘ и клик добавляют объект в группу или убирают его. Чтобы нарисовать рамку, начните со свободного места.</p>
        <p><b>Камера</b> Колесо меняет масштаб, правая кнопка поворачивает карту. Зажмите пробел и тяните мышью, чтобы сдвинуть её.</p>
        <p><b>Правка</b> Тяните за угол для изменения размера, за круг для поворота. Стрелки сдвигают, F приближает, Delete скрывает, Esc снимает выбор.</p>
      </div>}
      <div className={css.layout}>
        <div className={css.canvas}>
          {html && !failed && (
            <iframe ref={frame} title="Редактор 3D-объектов фестиваля" sandbox="allow-scripts" srcDoc={html} />
          )}
          {!loaded ? <div className={css.loading} role={failed ? 'alert' : 'status'}>
            <Box size={26} aria-hidden />
            {failed ? <>
              Не удалось загрузить 3D-объекты.
              <button type="button" onClick={() => {
                setReady(false); setFailed(false); setHtml(''); setItems([]); setIds([]);
                setAttempt(n => n + 1);
              }}>Повторить</button>
            </> : 'Загружаем 3D-объекты…'}
          </div> : <>
            <div className={css.views} role="group" aria-label="Ракурс">
              <button type="button" aria-pressed={mode === '3d'} onClick={() => setMode('3d')}>
                <Box size={15} aria-hidden />3D
              </button>
              <button type="button" aria-pressed={mode === '2d'} onClick={() => setMode('2d')}>
                <Map size={15} aria-hidden />Сверху
              </button>
            </div>
            <div className={css.home}>
              <button type="button" onClick={() => send({ type: 'home' })}>
                <LocateFixed size={16} aria-hidden /> Весь фестиваль
              </button>
            </div>
            <div className={css.zoom}>
              <button type="button" title="Приблизить" aria-label="Приблизить"
                onClick={() => send({ type: 'zoom', delta: 1 })}><Plus size={18} aria-hidden /></button>
              <button type="button" title="Отдалить" aria-label="Отдалить"
                onClick={() => send({ type: 'zoom', delta: -1 })}><Minus size={18} aria-hidden /></button>
            </div>
          </>}
        </div>
        <aside className={css.sidebar} aria-label="Свойства 3D-объектов">
          {ids.length > 0 && <Inspector ids={ids} objects={objects}
            item={ids.length === 1 ? items.find(item => item.id === ids[0]) : undefined} send={send} />}
          <Catalog items={items} ids={ids} send={send} objects={objects} />
        </aside>
      </div>
      <div className={css.caption}>
        <span><b>{activeTool[1]}</b> {activeTool[4]}</span>
        <span>Зоны, входы и маршруты меняются отдельно в 2D.</span>
      </div>
    </div>
  );
}
