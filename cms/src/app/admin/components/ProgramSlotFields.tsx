'use client';

import { CalendarDays, Clock3, MapPin, Music2, PenLine, TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useId, useState } from 'react';
import type { AutographSession, SchedulePerformance, Stage } from '@/types';
import { capPerformanceEndTime } from '@/lib/schedule-time';
import { getFestivalDayDate } from '../../../../../shared/festival-time';
import { HeadlinerSearchSelect, type HeadlinerSearchOption } from './HeadlinerSearchSelect';
import { ProgramImage, slotBounds, slotDate, slotsOverlap } from './ProgramList';

type Entry = AutographSession & SchedulePerformance;

export function ProgramSlotFields({
  rows,
  stages,
  artists,
  editing,
  stageFilter,
  dateFilter,
  shows,
}: {
  rows: Entry[];
  stages: Stage[];
  artists: HeadlinerSearchOption[];
  editing?: Entry;
  stageFilter?: string;
  dateFilter?: string;
  shows: boolean;
}) {
  const locationsId = useId();
  const locations = [...new Set(rows.map((item) => item.location).filter(Boolean))];
  const [headlinerId, setArtist] = useState(editing?.headlinerId ?? '');
  const [stageId, setStage] = useState<string>(
    editing?.stageId ?? stages.find((stage) => stage.id === stageFilter)?.id ?? '',
  );
  const [date, setDate] = useState(editing?.date ?? dateFilter ?? '');
  const [startTime, setStart] = useState(editing?.startTime ?? '');
  const [endTime, setEnd] = useState(editing?.endTime ?? '');
  const [location, setLocation] = useState(editing?.location ?? '');
  const [competition, setCompetition] = useState(editing?.isCompetition ?? false);
  const artist = artists.find((item) => item.id === headlinerId);
  const stage = stages.find((item) => item.id === stageId);
  const complete = date && startTime && endTime;
  const actualEnd = shows && complete ? capPerformanceEndTime(startTime, endTime) : endTime;
  const draft = { headlinerId, stageId, date, startTime, endTime: actualEnd };
  const festivalDate =
    date && startTime && Number.isFinite(Date.parse(date)) ? getFestivalDayDate(date, startTime) : date;
  const conflicts =
    complete && (stageId || headlinerId)
      ? rows.filter((row) => row.id !== editing?.id && slotsOverlap(draft, row))
      : [];
  return (
    <div className="panel-body program-edit-grid">
      <div className="grid program-fields">
        <div className="span-2 program-artist-field">
          <div>
            <strong>Артист</strong>
            <Link target="_blank" rel="noopener" href="/admin?tab=headliners&edit=new">
              Добавить артиста ↗
            </Link>
          </div>
          <HeadlinerSearchSelect
            name="headlinerId"
            headliners={artists}
            defaultValue={headlinerId}
            onSelect={setArtist}
            required
          />
        </div>
        <label>
          Сцена
          <select
            name="stageId"
            required
            value={stageId}
            onChange={(event) => setStage(event.target.value)}
          >
            <option value="" disabled>
              Выберите сцену
            </option>
            {stages.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Дата
          <input
            name="date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            required
          />
        </label>
        <label>
          Начало
          <input
            name="startTime"
            type="time"
            value={startTime}
            onChange={(event) => setStart(event.target.value)}
            required
          />
        </label>
        <label>
          Окончание
          <input
            name="endTime"
            type="time"
            value={endTime}
            onChange={(event) => setEnd(event.target.value)}
            required
          />
        </label>
        {shows ? (
          <label className="checkbox-label span-2">
            <input
              name="isCompetition"
              type="checkbox"
              value="1"
              checked={competition}
              onChange={(event) => setCompetition(event.target.checked)}
            />
            Конкурсное выступление
          </label>
        ) : (
          <label className="span-2">
            Место встречи
            <input
              name="location"
              list={locationsId}
              value={location}
              placeholder="Например, палаточный городок"
              onChange={(event) => setLocation(event.target.value)}
            />
            <datalist id={locationsId}>
              {locations.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </label>
        )}
        {festivalDate !== date && (
          <p className="hint span-2" role="status">
            Выбрано время до 04:00. В приложении событие появится за предыдущий фестивальный день,{' '}
            {slotDate(festivalDate)}.
          </p>
        )}
        {actualEnd !== endTime && (
          <p className="program-warning span-2" role="status">
            <TriangleAlert size={16} />{' '}
            <span>
              Выступление ограничено часом. При сохранении время окончания изменится на {actualEnd}.
            </span>
          </p>
        )}
        {!shows && complete && startTime === endTime && (
          <p className="program-warning span-2" role="status">
            <TriangleAlert size={16} /> Время начала и окончания совпадает.
          </p>
        )}
        {conflicts.length > 0 && (
          <div className="program-warning span-2" role="status">
            <TriangleAlert size={16} />
            <div>
              <strong>Время пересекается с другими событиями</strong>
              {conflicts.map((row) => (
                <div key={row.id}>
                  {row.artist} · {row.startTime}–{row.endTime} ·{' '}
                  {stages.find((item) => item.id === row.stageId)?.shortName || row.stageId}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      <aside className="program-preview" aria-label="Предпросмотр события">
        <div>
          {shows ? <Music2 size={17} /> : <PenLine size={17} />}
          {shows ? (competition ? 'Конкурс' : 'Выступление') : 'Автограф-сессия'}
        </div>
        <section>
          <ProgramImage src={artist?.previewSrc} />
          <strong>{artist?.name || 'Имя артиста'}</strong>
        </section>
        <div>
          <CalendarDays size={16} /> {date ? slotDate(date, true) : 'Дата не выбрана'}
        </div>
        <div>
          <Clock3 size={16} /> {startTime || '—'}–{actualEnd || '—'}{' '}
          {complete &&
            (actualEnd < startTime ? ' · следующий день' : ' · ' + slotBounds(draft).duration + ' мин')}
        </div>
        <div>
          <MapPin size={16} />{' '}
          {[stage?.shortName, location].filter(Boolean).join(' · ') || 'Сцена не выбрана'}
        </div>
      </aside>
    </div>
  );
}
