'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight, CalendarDays, MapPin, AudioLines, ChevronRight } from 'lucide-react';
import type { FestivalInfo, Stage } from '@/types';
import { FAMILY_LABEL } from '../../../../../shared/public-facts';
import { adminHref } from '@/lib/admin-navigation';

export function FestivalFields({
  festival,
  hero,
  logo,
}: {
  festival: FestivalInfo;
  hero: string;
  logo: string;
}) {
  const [f, set] = useState(festival);
  const date = (v: string) =>
    v
      ? new Date(v).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' })
      : '…';
  return (
    <section className="panel festival-primary">
      <div className="panel-heading">
        <h2>Основная информация</h2>
        <Link className="dash-link" href="/admin/rules">
          Правила посещения <ArrowUpRight size={15} />
        </Link>
      </div>
      <div className="fest-layout">
        <div className="grid">
          <label>
            Название
            <input
              name="name"
              required
              value={f.name}
              onChange={(e) => set({ ...f, name: e.target.value })}
            />
          </label>
          <label>
            Сезон
            <input
              name="year"
              type="number"
              min="2020"
              max="2100"
              required
              value={f.year || ''}
              onChange={(e) => set({ ...f, year: Number(e.target.value) })}
            />
          </label>
          <label>
            Начало
            <input
              name="startDate"
              type="date"
              required
              value={f.startDate}
              onChange={(e) => set({ ...f, startDate: e.target.value })}
            />
          </label>
          <label>
            Окончание
            <input
              name="endDate"
              type="date"
              required
              min={f.startDate}
              value={f.endDate}
              onChange={(e) => set({ ...f, endDate: e.target.value })}
            />
            {f.startDate > f.endDate && f.endDate && (
              <small role="alert" className="error">
                Выберите дату не раньше начала фестиваля.
              </small>
            )}
          </label>
          <label className="span-2">
            Место проведения
            <input
              name="location"
              required
              value={f.location}
              onChange={(e) => set({ ...f, location: e.target.value })}
            />
          </label>
          <label>
            Подпись для карточек
            <input
              name="locationShort"
              required
              value={f.locationShort}
              onChange={(e) => set({ ...f, locationShort: e.target.value })}
            />
          </label>
          <label>
            Условия посещения
            <select
              name="ageRating"
              value={f.year === 2027 ? FAMILY_LABEL : f.ageRating}
              onChange={(e) => set({ ...f, ageRating: e.target.value })}
            >
              {(f.year === 2027 ? [FAMILY_LABEL] : [FAMILY_LABEL, '0+', '6+', '12+', '16+', '18+']).map(
                (a) => (
                  <option key={a}>{a}</option>
                ),
              )}
            </select>
            {f.year === 2027 && <small className="hint">18+ только на отдельных выступлениях.</small>}
          </label>
        </div>
        <div
          className="fest-preview"
          style={{ backgroundImage: `linear-gradient(0deg,#080d22 0%,#080d2270 75%),url("${hero}")` }}
        >
          <span>Подписи на обложке</span>
          <img src={logo} alt="" />
          <div>
            <strong>
              {f.name} {f.year || ''}
            </strong>
            <p>
              <CalendarDays size={16} />
              {date(f.startDate)} — {date(f.endDate)}
            </p>
            <p>
              <MapPin size={16} />
              {f.locationShort}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function StageFields({ stages }: { stages: (Stage & { shows: number; meetings: number })[] }) {
  const [rows, setRows] = useState(stages);
  const update = (index: number, changes: Partial<Stage>) =>
    setRows(rows.map((r, i) => (i === index ? { ...r, ...changes } : r)));
  return (
    <div className="stage-grid">
      {rows.map((row, i) => (
        <section key={row.id} className="panel stage-tile">
          <input type="hidden" name="stage_id" value={row.id} />
          <div className="stage-sample">
            <span style={{ background: row.color || '#fff' }} />
            <AudioLines size={21} style={{ color: row.color || '#fff' }} />
            <strong>{row.shortName || row.name}</strong>
          </div>
          <div className="stage-fields">
            <label>
              Название сцены
              <input
                name="stage_name"
                required
                value={row.name}
                onChange={(e) => update(i, { name: e.target.value })}
              />
            </label>
            <label>
              Короткое название
              <input
                name="stage_short"
                required
                value={row.shortName}
                onChange={(e) => update(i, { shortName: e.target.value })}
              />
            </label>
            <label>
              Цвет на карте и в расписании
              <span className="color-field">
                <input
                  type="color"
                  name="stage_color"
                  value={row.color || '#ffffff'}
                  onChange={(e) => update(i, { color: e.target.value })}
                />
                <code>{row.color?.toUpperCase() || '#FFFFFF'}</code>
              </span>
            </label>
            <div className="stage-links">
              <span>Все сезоны</span>
              <Link href={adminHref('schedule', { stage: row.id })}>
                Выступления <b>{row.shows}</b>
                <ChevronRight size={15} />
              </Link>
              <Link href={adminHref('autographs', { stage: row.id })}>
                Автограф-сессии <b>{row.meetings}</b>
                <ChevronRight size={15} />
              </Link>
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}
