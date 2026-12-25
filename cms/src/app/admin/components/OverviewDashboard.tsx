'use client';

import { useSyncExternalStore, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  CircleDashed,
  Clock3,
  Download,
  MapPinned,
  MicVocal,
  PenLine,
  Plus,
  Radio,
  Send,
  Settings2,
  Utensils,
  X,
} from 'lucide-react';
import { adminHref } from '@/lib/admin-navigation';
import type { OverviewModel } from '@/lib/admin-overview';

const festivalDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Samara' });
function subscribeDate(notify: () => void) {
  const timer = window.setInterval(notify, 60_000);
  document.addEventListener('visibilitychange', notify);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', notify);
  };
}

type YearStat = OverviewModel['history'][number];
const num = (v: number) => v.toLocaleString('ru-RU');
const colors = ['#4f46e5', '#8b5cf6', '#10b981', '#f59e0b', '#0891b2'];
const shortcuts = [
  { tab: 'schedule', text: 'Выступление', icon: CalendarDays },
  { tab: 'headliners', text: 'Артиста', icon: MicVocal },
  { tab: 'autographs', text: 'Автограф-сессию', icon: PenLine },
  { tab: 'foodcourt', text: 'Точку питания', icon: Utensils },
] as const;

function exportCsv(rows: YearStat[]) {
  const csv = [
    'Год;Всего артистов;Впервые;Повторно',
    ...rows.map((s) => [s.year, s.total, s.first, s.total - s.first].join(';')),
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'uletay-artists-' + rows[0].year + '-' + rows.at(-1)?.year + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Trend({ rows }: { rows: YearStat[] }) {
  const [returning, setReturning] = useState(false);
  const [point, setPoint] = useState<number | null>(null);
  const [muted, setMuted] = useState<0 | 1 | null>(null);
  const index = point === null ? null : Math.min(rows.length - 1, Math.max(0, point));
  const high = Math.max(1, ...rows.map((d) => d.total));
  const step =
    [1, 2, 5, 10, 20, 25, 30, 40, 50, 100, 200, 500, 1000].find((n) => n * 5 >= high) ??
    Math.ceil(high / 5);
  const ceiling = step * 5;
  const x = (i: number) => (rows.length === 1 ? 50 : (i / (rows.length - 1)) * 100);
  const val = (i: number, k: number) =>
    k === 0 ? rows[i].total : returning ? rows[i].total - rows[i].first : rows[i].first;
  const y = (i: number, k: number) => 100 - (100 * val(i, k)) / ceiling;
  function line(k: number) {
    return rows
      .map((_, i) => {
        if (!i) return 'M' + x(i) + ',' + y(i, k);
        const mid = (x(i - 1) + x(i)) / 2;
        return `C${mid},${y(i - 1, k)} ${mid},${y(i, k)} ${x(i)},${y(i, k)}`;
      })
      .join(' ');
  }
  const labels = ['Всего артистов', returning ? 'Повторно' : 'Впервые'];
  return (
    <section className="panel trend-card">
      <div className="dash-card-head">
        <div>
          <h2>Артисты по годам</h2>
          <p>Состав прошедших фестивалей по данным каталога</p>
        </div>
        <div className="segmented">
          <button aria-pressed={!returning} onClick={() => setReturning(false)}>
            Дебюты
          </button>
          <button aria-pressed={returning} onClick={() => setReturning(true)}>
            Возвращения
          </button>
        </div>
      </div>
      {rows.length ? (
        <>
          <div className="trend-legends">
            {labels.map((label, k) => (
              <button
                key={k}
                aria-pressed={muted !== k}
                onClick={() => setMuted(muted === k ? null : (k as 0 | 1))}
              >
                <i style={{ background: k ? '#10b981' : '#6366f1' }} />
                {label}
              </button>
            ))}
          </div>
          <div className="trend-wrap">
            <div
              className="trend-plot"
              onPointerLeave={() => setPoint(null)}
              onPointerMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                setPoint(Math.round(((e.clientX - rect.left) / rect.width) * (rows.length - 1)));
              }}
            >
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="trend-tick" style={{ top: i * 20 + '%' }}>
                  <span>{num(ceiling - step * i)}</span>
                </div>
              ))}
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
                {[0, 1].map((k) =>
                  muted === k ? null : (
                    <g key={k}>
                      <defs>
                        <linearGradient id={'trend-' + k} x1="0%" x2="0%" y1="0%" y2="100%">
                          <stop offset="0%" stopColor={k ? '#10b981' : '#6366f1'} stopOpacity=".15" />
                          <stop offset="100%" stopColor={k ? '#10b981' : '#6366f1'} stopOpacity="0" />
                        </linearGradient>
                      </defs>
                      <path
                        d={line(k) + ' L' + x(rows.length - 1) + ',100 L' + x(0) + ',100 Z'}
                        fill={'url(#trend-' + k + ')'}
                      />
                      <path
                        d={line(k)}
                        stroke={k ? '#10b981' : '#6366f1'}
                        vectorEffect="non-scaling-stroke"
                        strokeWidth={k ? 2 : 3}
                        strokeDasharray={k ? '5 5' : undefined}
                        fill="none"
                      />
                    </g>
                  ),
                )}
              </svg>
              {rows.map((r, i) => (
                <Link
                  key={r.year}
                  href={adminHref('headliners', { year: String(r.year) })}
                  onFocus={() => setPoint(i)}
                  onBlur={() => setPoint(null)}
                  style={{ left: x(i) + '%', width: 100 / Math.max(2, rows.length) + '%' }}
                  className="trend-point"
                  aria-label={`${r.year} год, всего ${r.total}, впервые ${r.first}. Открыть состав`}
                >
                  {(i % Math.ceil(rows.length / 10) === 0 || i === rows.length - 1) && (
                    <span
                      className={
                        i % Math.ceil(rows.length / 5) === 0 || i === rows.length - 1 ? 'major' : ''
                      }
                    >
                      {r.year}
                    </span>
                  )}
                </Link>
              ))}
              {index !== null && (
                <div className="trend-guide" style={{ left: x(index) + '%' }}>
                  {[0, 1].map((k) =>
                    k === muted ? null : (
                      <i
                        key={k}
                        style={{ top: y(index, k) + '%', background: k ? '#10b981' : '#6366f1' }}
                      />
                    ),
                  )}
                  <div className={x(index) > 50 ? 'trend-tip reverse' : 'trend-tip'}>
                    <strong>{rows[index].year}</strong>
                    {labels.map((label, k) =>
                      k === muted ? null : (
                        <span key={k}>
                          {label}
                          <b>{val(index, k)}</b>
                        </span>
                      ),
                    )}
                  </div>
                </div>
              )}
              {rows.length === 1 && <i className="one-sample" style={{ top: y(0, 0) + '%' }} />}
            </div>
          </div>
          <div className="trend-summary">
            <div>
              Фестивалей<strong>{rows.length}</strong>
            </div>
            <div>
              Участий<strong>{num(rows.reduce((n, r) => n + r.total, 0))}</strong>
            </div>
            <div>
              Максимум
              <strong>
                {high} <span>в {rows.find((r) => r.total === high)?.year}</span>
              </strong>
            </div>
          </div>
        </>
      ) : (
        <p className="empty-state">В каталоге пока нет данных прошлых лет.</p>
      )}
    </section>
  );
}

function Distribution({ model }: { model: OverviewModel }) {
  const [food, setFood] = useState(!model.programYear);
  const [active, setActive] = useState<number | null>(null);
  const values = food ? model.foods : model.stageStats;
  const total = values.reduce((s, v) => s + v.count, 0);
  const percent = (n: number) =>
    total ? ((100 * n) / total).toLocaleString('ru-RU', { maximumFractionDigits: 1 }) : 0;
  const hit = active === null ? null : values[active];
  return (
    <section className="panel breakdown">
      <div className="dash-card-head">
        <div>
          <h2>{food ? 'Фудкорт' : 'Сцены фестиваля'}</h2>
          <p>
            {food ? 'Распределение точек по категориям' : 'Выступления по сценам · ' + model.programYear}
          </p>
        </div>
        <button
          className="dash-link"
          onClick={() => {
            setActive(null);
            setFood(!food);
          }}
          disabled={!model.programYear}
        >
          {food ? 'Сцены' : 'Фудкорт'}
          <ArrowRight size={14} />
        </button>
      </div>
      {total > 0 ? (
        <>
          <div className="ring">
            <svg viewBox="0 0 120 120" aria-hidden>
              {values.map((v, i) => {
                const start = (100 * values.slice(0, i).reduce((sum, row) => sum + row.count, 0)) / total;
                const share = (100 * v.count) / total;
                return (
                  <circle
                    key={v.label}
                    cx="60"
                    cy="60"
                    r="52"
                    fill="none"
                    stroke={colors[i % colors.length]}
                    strokeWidth={active === i ? 17 : 14}
                    pathLength={100}
                    strokeDasharray={share + ' ' + (100 - share)}
                    strokeDashoffset={-start}
                    transform="rotate(-90 60 60)"
                    opacity={hit && i !== active ? 0.33 : 1}
                    onMouseEnter={() => setActive(i)}
                    onMouseLeave={() => setActive(null)}
                  />
                );
              })}
            </svg>
            <div>
              <span>{hit ? hit.label : 'Всего'}</span>
              <strong>{hit ? hit.count : total}</strong>
            </div>
          </div>
          <div className="ring-list">
            {values.map((v, i) => (
              <Link
                href={v.href}
                key={v.label}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
                onBlur={() => setActive(null)}
              >
                <i style={{ background: colors[i % colors.length] }} />
                <span>{v.label}</span>
                <b>
                  {percent(v.count)}% <small>({v.count})</small>
                </b>
                <div>
                  <div
                    style={{
                      width: (100 * v.count) / total + '%',
                      background: colors[i % colors.length],
                    }}
                  />
                </div>
              </Link>
            ))}
          </div>
        </>
      ) : (
        <p className="empty-state">Пока нет записей.</p>
      )}
    </section>
  );
}

export function OverviewDashboard({ model }: { model: OverviewModel }) {
  const { festival, metrics: m, history, tasks } = model;
  const [limit, setLimit] = useState(0);
  const rows = limit === 0 ? history : history.slice(-limit);
  const add = useRef<HTMLDialogElement>(null);
  const year = String(festival.year);
  const start = new Date(festival.startDate),
    end = new Date(festival.endDate);
  const period =
    start <= end
      ? new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' }).formatRange(
          start,
          end,
        )
      : 'Даты уточняются ·';
  const today = useSyncExternalStore(subscribeDate, () => festivalDate.format(new Date()), () => '');
  const days = today ? Math.round((Date.parse(festival.startDate) - Date.parse(today)) / 86400000) : 0;
  const cards = [
    {
      name: 'Артисты ' + year,
      value: m.artists,
      small: 'В каталоге · ' + num(m.catalog),
      badge: 'Впервые · ' + m.first,
      icon: MicVocal,
      link: 'Состав',
      href: adminHref('headliners', { year }),
      tone: 'indigo',
    },
    {
      name: 'Выступления',
      value: m.shows,
      small: 'В программе ' + year,
      badge: 'Сцен · ' + m.stages,
      icon: CalendarDays,
      link: 'Расписание',
      href: adminHref('schedule', { year }),
      tone: 'green',
    },
    {
      name: 'Фудкорт',
      value: m.food,
      small: 'Точки питания',
      badge: 'С меню · ' + m.withMenu,
      icon: Utensils,
      link: 'Меню',
      href: adminHref('foodcourt'),
      tone: 'violet',
    },
    {
      name: 'Объекты карты',
      value: m.points,
      small: 'Дорожек · ' + m.paths,
      badge: m.enabled ? 'Включена' : 'Выключена',
      icon: MapPinned,
      link: 'Карта',
      href: adminHref('map'),
      tone: 'amber',
    },
  ];
  const attention = tasks.filter((t) => !t.done).length;
  return (
    <div className="dash">
      <section className="panel dash-intro">
        <div>
          <div className="dash-caption">
            <span>
              <Radio size={14} />
              Сезон {year}
            </span>
            {attention > 0 && (
              <a className="dash-status" href="#tasks" title="Перейти к задачам подготовки">
                <Clock3 size={13} />
                Задачи · {attention}
              </a>
            )}
            {today && start <= end && (
              <small>
                {days > 0
                  ? 'До начала · ' + days + ' дн.'
                  : today <= festival.endDate
                    ? 'Фестиваль идёт'
                    : 'Сезон завершён'}
              </small>
            )}
          </div>
          <h1>Обзор фестиваля</h1>
          <p>
            {period} {year} · {festival.locationShort}
          </p>
        </div>
        <div className="dash-actions">
          <div className="segmented" aria-label="Период истории участников">
            {[5, 10, 0].map((n, i) => (
              <button key={n} aria-pressed={limit === n} onClick={() => setLimit(n)}>
                {['5 лет', '10 лет', 'Все годы'][i]}
              </button>
            ))}
          </div>
          <button
            className="btn-secondary"
            disabled={!rows.length}
            onClick={() => exportCsv(rows)}
            title="Выгрузить данные графика по годам"
          >
            <Download size={15} />
            Экспорт CSV
          </button>
          <button className="btn-primary" onClick={() => add.current?.showModal()}>
            <Plus size={16} />
            Добавить
            <ChevronDown size={13} />
          </button>
        </div>
        <dialog
          className="suite-dialog"
          ref={add}
          aria-label="Добавить"
          onClick={(e) => {
            if (e.target === e.currentTarget) add.current?.close();
          }}
        >
          <div>
            <div className="dash-card-head">
              <h2>Добавить</h2>
              <button className="suite-tool" onClick={() => add.current?.close()} aria-label="Закрыть">
                <X size={19} />
              </button>
            </div>
            {shortcuts.map((s) => (
              <Link href={adminHref(s.tab, { edit: 'new' })} key={s.tab}>
                <s.icon size={18} />
                {s.text}
                <ChevronRight size={15} />
              </Link>
            ))}
          </div>
        </dialog>
      </section>
      <div className="dash-kpis">
        {cards.map((c) => (
          <Link className={'panel dash-kpi ' + c.tone} key={c.name} href={c.href}>
            <div>
              <span>{c.name}</span>
              <i>
                <c.icon size={20} />
              </i>
            </div>
            <div>
              <strong>{num(c.value)}</strong>
              <b>{c.badge}</b>
            </div>
            <div>
              <small>{c.small}</small>
              <span>
                {c.link} <ArrowRight size={13} />
              </span>
            </div>
          </Link>
        ))}
      </div>
      <div className="dash-grid">
        <Trend rows={rows} />
        <Distribution model={model} />
      </div>
      <div className="dash-grid">
        <section className="panel dash-tasks" id="tasks">
          <div className="dash-card-head">
            <div>
              <h2>Подготовка к фестивалю</h2>
              <p>Программа и площадка · {year}</p>
            </div>
            <span className="dash-status">
              <Check size={13} />
              Готово · {tasks.length - attention} из {tasks.length}
            </span>
          </div>
          {tasks.map((t) => (
            <Link key={t.name} href={t.href}>
              <i className={t.done ? 'done' : ''}>
                {t.done ? <Check size={17} /> : <CircleDashed size={17} />}
              </i>
              <strong>{t.name}</strong>
              <span>{t.detail}</span>
              <ArrowUpRight size={16} />
            </Link>
          ))}
        </section>
        <section className="panel dash-shortcuts">
          <h2>Быстрые действия</h2>
          {shortcuts.map((s) => (
            <Link href={adminHref(s.tab, { edit: 'new' })} key={s.tab}>
              <s.icon size={17} />
              Добавить {s.text.toLowerCase()}
              <ChevronRight size={15} />
            </Link>
          ))}
          <Link href={adminHref('push')}>
            <Send size={17} />
            Подготовить рассылку
            <ChevronRight size={15} />
          </Link>
          <Link href={adminHref('festival')}>
            <Settings2 size={17} />
            Настроить фестиваль
            <ChevronRight size={15} />
          </Link>
        </section>
      </div>
    </div>
  );
}
