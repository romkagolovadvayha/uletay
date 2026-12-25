import { pillTab as tab } from './pillTab';

export const PILL_TAB_CSS = `
.fest-scroll-pills, .fest-packing-share-options, .fest-settings-modes { gap: ${tab.gap}px }
.fest-section-tab {
  appearance: none; display: inline-flex; align-items: center; justify-content: center;
  box-sizing: border-box; flex: none; min-width: ${tab.minWidth}px; min-height: ${tab.height}px;
  padding: ${tab.paddingY}px ${tab.paddingX}px; border-radius: ${tab.radius}px;
  border: 0; box-shadow: none; background: ${tab.background}; color: ${tab.text};
  font: ${tab.weight} ${tab.fontSize}px/${tab.lineHeight}px FestivalSans,system-ui,sans-serif;
  white-space: nowrap; text-align: center; text-decoration: none; cursor: pointer;
  transition: background-color 150ms, color 150ms, transform 120ms;
}
.fest-section-tab:is([aria-current=page],[aria-pressed=true],[data-active=true]) {
  color: ${tab.activeText}; background: ${tab.active};
}
.fest-section-tab:focus-visible { outline-offset: -2px !important; outline-color: currentColor !important }
.fest-section-tab:active:not(:disabled) { transform: scale(.97) }
.fest-favorites-tabs { flex-wrap: wrap }
.fest-settings-modes .fest-section-tab { flex: 1 1 120px; white-space: normal }
@media (hover:hover) and (pointer:fine) {
  .fest-section-tab:where(:hover:not(:disabled)) { background: rgba(255,255,255,.15) }
}
@media (max-width:410px) {
  .section-tabs--program .fest-section-tab { padding-inline: clamp(8px,calc((100vw - 294px) / 8),${tab.paddingX}px) }
}
@media (max-width:379px) {
  .section-tabs--program .fest-scroll-pills { display: grid; grid-template-columns: repeat(2,1fr) }
  .section-tabs--program .fest-section-tab { padding-inline: ${tab.paddingX}px; white-space: normal }
}
@media (prefers-reduced-motion:reduce) {
  .fest-section-tab, .fest-section-tab:active:not(:disabled) { transition: none; transform: none }
}
@media (forced-colors:active) {
  .fest-section-tab { border: 1px solid ButtonText }
  .fest-section-tab:is([aria-current=page],[aria-pressed=true],[data-active=true]) { outline: 2px solid Highlight; outline-offset: -2px }
}
`;
