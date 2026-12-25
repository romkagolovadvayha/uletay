import React, { useRef } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { FestivalEventCard } from '../components/FestivalEventCard';
import { DateTabBar } from '../components/DateTabBar';
import { FestivalCarousel, FestivalSearch } from '../components/FestivalControls.web';
import { FestivalCheckmark } from '../components/FestivalCheckmark';
import { FestivalIcon } from '../components/FestivalIcon.web';
import { LiquidDialog } from '../components/LiquidDialog';
import { RouteLink } from '../components/RouteLink.web';
import { ScreenHeader } from '../components/ScreenHeader';
import { PlanToolbar } from '../components/PlanToolbar';
import { ScheduleNowLine } from '../components/ScheduleNowLine';
import { ScheduleStageGrid } from '../components/ScheduleStageGrid';
import { defaultFilters, programTabs, programView } from '../components/programEvents';
import { useFestivalProgram, type FestivalProgram } from '../hooks/useFestivalProgram';
import type { ScheduleStackParamList } from '../navigation/types';
import { encodeSeoRouteId } from '../seo/seoRouteUtils';

const tabs = [...programTabs];
const tabHref = (id: string) =>
  id === 'schedule' ? '/schedule' : id === 'autographs' ? '/autographs' : '/schedule?view=' + id;

function ProgramEmpty({ program }: { program: FestivalProgram }) {
  const { preview, empty, active, festival, newsLabel, openNews } = program;
  if (!preview)
    return (
      <div className="fest-empty" role="status">
        <h2>{empty.title}</h2>
        {empty.description ? <p className="fest-muted">{empty.description}</p> : null}
        {empty.action ? (
          <button className="fest-button" type="button" data-primary="true" onClick={empty.action.run}>
            {empty.action.label}
          </button>
        ) : null}
      </div>
    );
  return (
    <article className="program-preview">
      <h2>{empty.title}</h2>
      <p className="fest-muted">{empty.description}</p>
      <div className="program-actions">
        <button
          className="fest-button"
          type="button"
          data-primary={!active}
          aria-haspopup="dialog"
          aria-expanded={program.newsDialog.open}
          onClick={openNews}
        >
          <FestivalIcon name={active ? 'check' : 'bell'} size={20} />
          {newsLabel}
        </button>
        {empty.action ? (
          <RouteLink
            className="fest-button"
            data-primary={active}
            href={'/headliners/' + festival.year}
            navigate={empty.action.run}
          >
            <FestivalIcon name="music" size={20} />
            {empty.action.label}
          </RouteLink>
        ) : null}
      </div>
    </article>
  );
}

function ProgramEvents({ program }: { program: FestivalProgram }) {
  return (
    <>
      {program.view === 'now' ? (
        <div className="fest-eyebrow">{program.clock} · Время Удмуртии</div>
      ) : null}
      {program.sections.map((section) => (
        <section className="program-section" key={section.title}>
          <div className="program-day-heading">
            <h2>{section.title}</h2>
            {section.past && (
              <label className="program-check program-past">
                <input
                  type="checkbox"
                  aria-label={section.past.label}
                  checked={section.past.checked}
                  onChange={section.past.toggle}
                />
                <FestivalCheckmark checked={section.past.checked} />
                Прошедшие
              </label>
            )}
          </div>
          {section.items.map((event) => {
            if (event.kind === 'now') return <ScheduleNowLine key={event.key} clock={program.clock} />;
            const { key, ...card } = event;
            const path = event.kind === 'performance' ? '/schedule/live/' : '/autographs/';
            return (
              <FestivalEventCard
                key={key}
                {...card}
                href={path + encodeURIComponent(encodeSeoRouteId(event.id))}
                onPress={() => program.open(event)}
                onToggleFavorite={() => program.toggle(event)}
              />
            );
          })}
        </section>
      ))}
    </>
  );
}

export function ScheduleMainScreen({
  navigation,
  route,
}: NativeStackScreenProps<ScheduleStackParamList, 'ScheduleMain'>) {
  const program = useFestivalProgram({
    navigation,
    view: route.params?.view,
    onChangeView: (view) => navigation.setParams({ view: view === 'schedule' ? undefined : view }),
  });
  const { view, search, showTools, draft, setDraft, count } = program;
  const bottomInset = useBottomTabBarHeight();
  const trigger = useRef<HTMLButtonElement>(null);
  const closeSearch = () => {
    program.closeSearch();
    trigger.current?.focus({ preventScroll: true });
  };
  return (
    <section
      className="fest-screen fest-schedule-screen program-screen"
      aria-label="Программа фестиваля"
    >
      <style>{programCss}</style>
      <ScreenHeader title="Программа">
        {showTools ? (
          <>
            <button
              type="button"
              className="fest-icon"
              aria-label="Фильтры расписания"
              aria-haspopup="dialog"
              aria-expanded={program.filterDialog.open}
              aria-pressed={program.filtered}
              onClick={program.openFilters}
            >
              <FestivalIcon name="filter" />
            </button>
            <button
              ref={trigger}
              type="button"
              className="fest-icon"
              aria-label={search ? 'Закрыть поиск' : 'Поиск в расписании'}
              aria-expanded={search}
              onClick={() => (search ? closeSearch() : program.setSearch(true))}
            >
              <FestivalIcon name={search ? 'close' : 'search'} />
            </button>
          </>
        ) : null}
      </ScreenHeader>
      <div className="fest-schedule-controls">
        <div className="section-tabs section-tabs--program">
          <FestivalCarousel
            items={tabs}
            value={view}
            label="Разделы программы"
            href={tabHref}
            onChange={(value) => program.changeView(programView(value))}
          />
        </div>
        <FestivalSearch
          open={search && showTools}
          value={program.query}
          onChange={program.setQuery}
          onClose={closeSearch}
          placeholder={program.searchLabel}
        />
        {program.showDates ? (
          <DateTabBar dates={program.dates} selectedDate={program.date} onSelect={program.setDate} />
        ) : null}
        {showTools && program.hasFilters ? (
          <div className="fest-schedule-summary">
            <span role="status">{program.summary}</span>
            <button type="button" className="fest-text-button" onClick={program.reset}>
              Сбросить фильтры
            </button>
          </div>
        ) : null}
      </div>
      {count > 0 && view === 'schedule' ? (
        <div className="fest-schedule-grid">
          <ScheduleStageGrid {...program.grid} bottomInset={bottomInset} />
        </div>
      ) : (
        <div className="program-scroll" key={view + program.date}>
          <div
            className="program-content"
            data-preview={program.preview}
            style={{ paddingBottom: bottomInset + 32 }}
          >
            {view === 'plan' && <PlanToolbar visibleCount={program.hasFilters ? undefined : count} />}
            {!count && <ProgramEmpty program={program} />}
            {program.sections.length > 0 && <ProgramEvents program={program} />}
          </div>
        </div>
      )}
      <LiquidDialog variant="sheet" {...program.filterDialog}>
        <div className="fest-filter-section">
          <h3>Сцена</h3>
          <div className="fest-scroll-pills">
            {[{ id: defaultFilters.stage, shortName: 'Все сцены' }, ...program.stages].map((stage) => (
              <button
                className="fest-section-tab"
                type="button"
                key={stage.id}
                aria-pressed={draft.stage === stage.id}
                onClick={() => setDraft({ ...draft, stage: stage.id })}
              >
                {stage.shortName}
              </button>
            ))}
          </div>
        </div>
        {view !== 'plan' ? (
          <label className="program-check">
            <input
              type="checkbox"
              checked={draft.saved}
              onChange={(event) => setDraft({ ...draft, saved: event.target.checked })}
            />
            <FestivalCheckmark checked={draft.saved} />
            Только мой план
          </label>
        ) : null}
      </LiquidDialog>
      <LiquidDialog variant="sheet" {...program.newsDialog} />
    </section>
  );
}

const programCss = `
.program-scroll { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; scrollbar-width: thin }
.program-content { box-sizing: border-box; width: 100%; max-width: 1400px; margin: 0 auto; padding: 4px 20px 0 }
.program-content[data-preview=true] { min-height: 100%; display: flex; flex-direction: column; justify-content: center }
.program-preview { width: 100%; max-width: 540px; margin-inline: auto; text-align: center }
.program-preview h2 { font-size: clamp(26px,8vw,44px); text-wrap: balance }
.program-preview .fest-muted { max-width: 460px; margin: 12px auto 0; text-wrap: balance }
.program-actions { display: flex; justify-content: center; flex-wrap: wrap; gap: 10px; margin-top: 24px }
.program-actions .fest-button { font-size: 14px; line-height: 20px; white-space: normal; text-align: center }
.program-section { display: grid; grid-template-columns: minmax(0,1fr); gap: 8px; margin: 12px 0 24px }
.program-day-heading { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap }
.program-section h2 { font-size: clamp(28px,3vw,36px); margin-bottom: 4px }
.program-check {
  position: relative; display: flex; align-items: center; gap: 10px; min-height: 48px;
  color: var(--fest-text); cursor: pointer; user-select: none;
}
.program-past { min-height: 44px; gap: 8px; font-size: 13px; font-weight: 600 }
.program-check input { position: absolute; left: 0; width: 23px; height: 23px; margin: 0; opacity: 0; cursor: pointer }
.program-check svg { flex: none; pointer-events: none; border-radius: 8px }
.program-check input:focus-visible + svg { outline: 2px solid var(--fest-yellow); outline-offset: 3px }
.program-check:has(input:checked) { color: var(--fest-yellow) }
@media (forced-colors:active) {
  .program-check input { opacity: 1 }
  .program-check svg { visibility: hidden }
}
@media (max-width: 800px) {
  .program-preview .fest-muted { font-size: 14px }
  .program-actions .fest-button { min-height: 46px }
  .program-content { padding-inline: 16px }
}
@media (max-width: 530px) {
  .program-actions .fest-button { width: 100%; max-width: 320px }
}
@media (max-height: 510px) {
  .program-screen { overflow-y: auto }
  .program-screen .program-scroll, .program-screen .fest-schedule-grid { min-height: 75vh }
}
`;
