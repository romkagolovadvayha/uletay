import { homeHero } from './homeHero';

export const FESTIVAL_HOME_CSS = `
.fest-notification-row[data-plan=true] .fest-notification-symbol{color:#ffda00;background:rgba(255,218,0,.1)}
.fest-notification-row[data-plan=true] strong{color:#ffdc51}
.fest-hero-copy:has(.fest-home-program) h1{font-size:clamp(42px,12vw,72px)}
.fest-hero-copy:has(.fest-home-program) .fest-home-links{margin-top:14px}
.fest-home-layout .fest-hero-tools a.fest-icon{color:inherit;text-decoration:none}
.fest-home-program{width:100%;max-width:460px;display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin-top:16px}
.fest-home-links{display:flex;flex-wrap:wrap;gap:10px}
.fest-home-links .fest-button{padding-inline:18px}
@media(max-width:359px){
  .fest-home-layout .fest-hero-top{padding-inline:12px}
  .fest-home-layout .fest-hero-tools{gap:6px}
  .fest-home-layout .fest-weather{gap:4px}
  .fest-home-layout .fest-weather-value strong{font-size:${homeHero.temperature.small}px}
  .fest-hero-actions.fest-home-links .fest-button{padding-inline:14px;font-size:14px}
}
`;
