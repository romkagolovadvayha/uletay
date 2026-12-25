import { headerButton } from './headerButton';

export const SCREEN_HEADER_CSS = `
.screen-header {
  box-sizing: border-box; display: flex; align-items: center; flex-shrink: 0; gap: 10px;
  width: 100%; min-height: 68px; margin: 0; padding: 12px 16px; color: var(--fest-text);
}
.screen-header[data-inset=true] { padding-inline: 0 }
.screen-header > h1 {
  color: inherit; flex: 1; min-width: 0; margin: 0; padding: 0; text-wrap: balance;
  font: italic 900 32px/1.1 FestivalDisplay, sans-serif; text-transform: uppercase;
  letter-spacing: -.02em; overflow-wrap: anywhere;
}
.screen-header__tools {
  display: flex; align-items: center; flex-shrink: 0; margin-left: auto; gap: 8px;
}
.screen-header[data-overlay=true] > h1 { text-shadow: 0 2px 8px rgba(0,0,0,.9) }
/* Keep contrast over bright images and the map without changing the button surface. */
.screen-header[data-overlay=true] { position: relative; isolation: isolate }
.screen-header[data-overlay=true]::before {
  content: ""; position: absolute; inset: 0 0 -52px; z-index: -1; pointer-events: none;
  background: linear-gradient(rgba(17,7,14,.72), rgba(17,7,14,.56) 48%, transparent);
}
:is(.screen-header, .fest-hero-tools) .fest-icon {
  box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center;
  width: ${headerButton.size}px; height: ${headerButton.size}px; flex: 0 0 ${headerButton.size}px;
  padding: 0; border: 0; border-radius: 50%; box-shadow: none;
  background: ${headerButton.background}; color: var(--fest-text);
}
:is(.screen-header, .fest-hero-tools) .fest-icon[aria-pressed=true] {
  background: ${headerButton.selected}; color: var(--fest-yellow);
}
:is(.screen-header, .fest-hero-tools) .fest-icon:focus-visible {
  outline: 2px solid var(--fest-yellow); outline-offset: 2px;
}
@media (prefers-reduced-transparency: no-preference) {
  :is(.screen-header, .fest-hero-tools) .fest-icon {
    -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
  }
}
@media (hover:hover) and (pointer:fine) {
  :is(.screen-header, .fest-hero-tools) .fest-icon:hover:not([aria-pressed=true]) {
    background: rgba(255,255,255,.17);
  }
}
@media (min-width:768px) {
  .fest-screen > .screen-header:not([data-overlay=true]) {
    margin-inline: auto; max-width: 1220px; padding-inline: 28px;
  }
  .fest-schedule-screen > .screen-header:not([data-overlay=true]) { max-width: 1400px; padding-inline: 20px }
}
@media (max-width:359px), (max-height:510px) { .screen-header > h1 { font-size: 28px } }
@media (max-height:510px) { .screen-header { min-height: 52px; padding-block: 4px } }
.screen-header[data-compact=true] { min-height: 52px; padding-block: 4px }
.screen-header[data-compact=true] > h1 { font-size: 28px }
@media (max-width:339px) { .screen-header:has(.screen-header__tools) > h1 { font-size: 25px } }
@media (forced-colors:active) { :is(.screen-header, .fest-hero-tools) .fest-icon { border: 1px solid ButtonText } }

`;
