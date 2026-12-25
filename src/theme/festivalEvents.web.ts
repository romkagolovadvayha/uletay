export const FESTIVAL_EVENTS_CSS = `
.fest-event {
  position: relative; display: flex; align-items: center; width: 100%; min-width: 0;
  container: event / inline-size; text-align: left; border-radius: 12px;
  color: var(--fest-text); background: linear-gradient(135deg,#332935,#251b26);
}
.fest-event[data-status=live] { background: linear-gradient(135deg,#49232d,#311b23) }
.fest-event[data-status=past] { opacity: .64 }
.fest-event .fest-event-open {
  box-sizing: border-box; flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px;
  color: inherit; text-decoration: none; text-align: left; padding: 10px 4px 10px 10px;
  border-radius: inherit; border: 0; background: none; font: inherit;
}
.fest-event-art { flex: none; width: 60px; height: 64px; overflow: hidden; border-radius: 7px }
.fest-event-copy { flex: 1; min-width: 0; display: grid; grid-template-columns: minmax(0,1fr); gap: 4px }
.fest-event .fest-event-copy h3 {
  margin: 0; font: italic 900 21px/1.07 FestivalDisplay, sans-serif; letter-spacing: -.015em;
  text-transform: uppercase; overflow-wrap: anywhere; color: inherit;
}
.fest-event-meta, .fest-event-state { display: flex; align-items: center; font-variant-numeric: tabular-nums }
.fest-event-meta { flex-wrap: wrap; gap: 2px 9px; font-size: 12px; line-height: 16px }
.fest-event-range { white-space: nowrap; font-weight: 600 }
.fest-event-place { font-size: 11px; font-weight: 500; color: #cebfcc; overflow-wrap: anywhere }
.fest-event-state { min-height: 15px; gap: 8px; font-size: 11px; line-height: 14px; font-weight: 500; color: #ecdce5 }
.fest-event-state strong { font-size: 10px; color: #cebfcc; letter-spacing: .045em; text-transform: uppercase }
.fest-event-state strong[data-highlight=true] { color: var(--fest-yellow) }
.fest-event[data-status=live] .fest-event-state strong { color: #ff7970 }
.fest-event-track { flex: 1; height: 4px; background: #764349 }
.fest-event-track span { display: block; background: #ff574e; height: 100% }
.fest-event .fest-favorite { width: 44px; height: 44px; flex: 0 0 44px; border: 0; background: none; margin-right: 3px }
.fest-event[data-home=true] .fest-event-open { padding: 9px 3px 9px 9px; gap: 10px }
.fest-event[data-home=true] .fest-event-art { width: 52px; height: 56px }
.fest-event[data-home=true] .fest-event-copy h3 { font-size: 19px }
@media (hover:hover) { .fest-event:has(.fest-event-open:hover) { filter: brightness(1.12) } }
@container event (max-width:335px) {
  .fest-event .fest-event-open { gap: 9px; padding-left: 8px }
  .fest-event .fest-event-art { width: 46px; height: 56px }
  .fest-event .fest-event-copy h3 { font-size: 18px }
  .fest-event .fest-event-meta { font-size: 11px; column-gap: 6px }
  .fest-event .fest-event-place { font-size: 10.5px }
  .fest-event .fest-event-state { gap: 6px }
  .fest-event .fest-favorite { margin-right: 0 }
}
@container event (min-width:570px) {
  .fest-event .fest-event-open { padding: 14px 10px 14px 14px; gap: 16px }
  .fest-event .fest-event-copy { grid-template-columns: minmax(0,1fr) minmax(175px,30%); column-gap: 20px }
  .fest-event .fest-event-copy h3 { font-size: 25px }
  .fest-event-meta { grid-column: 1; font-size: 14px }
  .fest-event-place { font-size: 13px }
  .fest-event-state { grid-column: 2; grid-row: 1 / 3; justify-content: flex-end; font-size: 12px }
  .fest-event-state strong { font-size: 11px }
  .fest-event .fest-favorite { margin-right: 10px }
}
`;
