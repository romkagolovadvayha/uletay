import type {
  AppData,
  FoodCourtVendor,
  Stage,
} from '../src/types';
import { getCanonicalUrl, resolveSeoMeta, type NavState, type SeoMeta } from '../src/seo/routeSeo';
import { DEFAULT_SOCIAL_IMAGE_URL } from '../src/seo/site';
import { buildWebStructuredData, socialImage } from '../src/seo/structuredData';
import { encodeSeoRouteId, isDateWithinFestival } from '../src/seo/seoRouteUtils';
import { getSelectableHeadlinerYears } from '../src/utils/headlinerYears';
import { aiDiscoveryFiles } from './ai-discovery';
import { formatFestivalDateRange } from '../src/utils/festivalContent';
import { HOME_GUIDE_LINKS } from '../src/constants/homeGuide';
import { getHomeHeroEyebrow } from '../src/theme/homeHero';
import { APP_STORES } from '../src/constants/appDownload';
import { FESTIVAL_WEB_CSS } from '../src/theme/festival.web';
import { LEGAL_SECTIONS } from '../src/constants/legalContent';
import { PRIVACY_POLICY_URL } from '../src/constants/legal';
import { OFFLINE_INSTRUCTIONS } from '../src/constants/help';
import { resolveArtistProfile, uniqueArtistProfiles } from '../shared/artist-identity';
import { publicArtists, publicFestival, publicRules, FIELD, VENUE, MENU_NOTICE } from '../shared/public-facts';
type RouteSpec = {
  path: string;
  routeName: string;
  params?: Record<string, string>;
  heading?: string;
  details?: string[];
  foodMenu?: FoodCourtVendor['menu'];
  links?: { href: string; label: string }[];
};

type GeneratedRoute = RouteSpec & {
  meta: SeoMeta;
  canonical: string;
  modified?: string;
};

function htmlEscape(value: unknown): string {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function xmlEscape(value: string): string {
  return htmlEscape(value);
}

function plainText(value: unknown): string {
  return String(value ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function truncate(value: string, maxLength = 160): string {
  if (value.length <= maxLength) {
    return value;
  }
  return `${value.slice(0, maxLength - 1).replace(/\s+\S*$/, '')}…`;
}

export function encodedPathname(routePath: string): string {
  const normalized = routePath.startsWith('/') ? routePath : `/${routePath}`;
  return normalized
    .split('/')
    .map((segment) => {
      try {
        return encodeURIComponent(decodeURIComponent(segment));
      } catch {
        return encodeURIComponent(segment);
      }
    })
    .join('/');
}

function navState(routeName: string, params?: Record<string, string>): NavState {
  return {
    routes: [{ name: routeName, ...(params ? { params } : {}) }],
    index: 0,
  };
}

function stageName(stages: Stage[], stageId: string): string {
  return stages.find((stage) => stage.id === stageId)?.name ?? 'Сцена фестиваля';
}

function makeRouteSpecs(data: AppData): RouteSpec[] {
  const uniqueArtists = uniqueArtistProfiles(data.headliners);
  const currentHeadlinersPath = `/headliners/${data.festival.year}`;
  const festivalDates = formatFestivalDateRange(data.festival);
  const festivalPlace = VENUE;
  const hasCurrentSchedule = data.schedule.some((item) => isDateWithinFestival(item.date, data.festival));
  const hasCurrentAutographs = data.autographs.some((item) => isDateWithinFestival(item.date, data.festival));
  const common: RouteSpec[] = [
    {
      path: '/', routeName: 'HomeTab', heading: `Увидимся на Улетай ${data.festival.year}`,
      details: [
        getHomeHeroEyebrow(data.festival),
        `Объявлено артистов — ${uniqueArtists.filter(a => a.years.includes(data.festival.year)).length}. ${hasCurrentSchedule ? 'Смотрите программу по дням и сценам.' : 'Расписание концертов ещё не опубликовано.'}`,
      ],
    },
    { path: '/map', routeName: 'MapTab', details: [
      `${festivalPlace}. Координаты поля — ${FIELD.latitude}, ${FIELD.longitude}. Входы и парковки обозначены отдельно на карте.`,
      'Откройте карту в приложении, чтобы изучить точки и проложить маршрут по территории.',
    ], links: [
      { href: `https://yandex.ru/maps/?pt=${FIELD.longitude},${FIELD.latitude}&z=15`, label: 'Посмотреть поле на Яндекс Картах' },
      { href: 'https://uletayfest.ru/', label: 'Уточнить маршрут у организатора' },
    ] },
    { path: '/schedule', routeName: 'ScheduleMain', heading: `Расписание УЛЕТАЙ ${data.festival.year}`, details: [
      `Даты фестиваля: ${festivalDates}. Место: ${festivalPlace}.`,
      hasCurrentSchedule
        ? 'Выступления представлены по дням и сценам. Время и участники могут измениться.'
        : `Расписание концертов УЛЕТАЙ ${data.festival.year} ещё не опубликовано. Проверяйте эту страницу по мере объявления программы.`,
    ], links: [{ href: currentHeadlinersPath, label: `Объявленные артисты ${data.festival.year}` }] },
    { path: '/schedule/full', routeName: 'FullSchedule' },
    { path: '/autographs', routeName: 'AutographsMain', heading: `Автограф-сессии УЛЕТАЙ ${data.festival.year}`, details: [
      hasCurrentAutographs
        ? 'Опубликованные встречи с артистами показаны по дням, с местом и временем проведения.'
        : `Расписание автограф-сессий УЛЕТАЙ ${data.festival.year} ещё не опубликовано. Следите за обновлениями.`,
    ] },
    { path: '/favorites', routeName: 'FavoritesTab' },
    { path: '/chat', routeName: 'ChatTab' },
    { path: '/quiz', routeName: 'UletayQuiz', heading: 'Знаток Улетай' },
    { path: '/packing', routeName: 'PackingList', heading: 'Собраться' },
    { path: '/wishes', routeName: 'ArtistWishes', heading: 'Кого ждёте?', details: [
      'Пожелания гостей фестиваля и голосование за артистов. Наличие артиста в этом разделе не означает участие в объявленном лайн-апе.',
    ], links: [...uniqueArtists].sort((a,b) => a.name.localeCompare(b.name, 'ru')).map((artist) => ({
      href: `/headliners/${encodeSeoRouteId(artist.id)}`, label: `${artist.name} · ${artist.years.includes(data.festival.year) ? 'в составе ' + data.festival.year : artist.years.length ? 'архив' : 'пожелание'}`,
    })) },
    { path: '/foodcourt', routeName: 'FoodCourtMain', details: [MENU_NOTICE] },
    { path: '/rules', routeName: 'FestivalRules', details: data.rules.flatMap(category => [category.label, ...category.blocks.flatMap(block => [block.title ?? '', ...(block.paragraphs ?? []), ...(block.items ?? [])])]).filter(Boolean),
      links: data.rules.flatMap(tab => tab.blocks.flatMap(block => block.link && /^https:\/\//i.test(block.link.url)
        ? [{ href: block.link.url, label: block.link.label }] : [])) },
    { path: '/settings', routeName: 'Settings' },
    { path: '/help', routeName: 'HelpTab', details: OFFLINE_INSTRUCTIONS.flatMap(({title, body}) => [title, body]) },
  ];

  const performanceRoutes: RouteSpec[] = data.schedule
    .map((performance) => ({
      path: `/schedule/live/${encodeSeoRouteId(performance.id)}`,
      routeName: 'LiveDetail',
      params: { performanceId: performance.id },
      heading: isDateWithinFestival(performance.date, data.festival) ? performance.artist : `Архив ${performance.date.slice(0,4)} · ${performance.artist}`,
      details: [
        `${performance.date}, ${performance.startTime}–${performance.endTime}`,
        stageName(data.stages, performance.stageId),
      ],
    }));

  const autographRoutes: RouteSpec[] = data.autographs
    .map((session) => ({
      path: `/autographs/${encodeSeoRouteId(session.id)}`,
      routeName: 'AutographDetail',
      params: { sessionId: session.id },
      heading: isDateWithinFestival(session.date, data.festival) ? session.artist : `Архив ${session.date.slice(0,4)} · ${session.artist}`,
      details: [
        `${session.date}, ${session.startTime}–${session.endTime}`,
        session.location,
      ],
    }));

  const foodcourtRoutes: RouteSpec[] = data.foodcourt.map((vendor) => ({
    path: `/foodcourt/${encodeSeoRouteId(vendor.id)}`,
    routeName: 'FoodCourtDetail',
    params: { vendorId: vendor.id },
    heading: vendor.name,
    details: [vendor.description, MENU_NOTICE].filter(Boolean),
    foodMenu: vendor.menu,
  }));

  const headlinerRoutes: RouteSpec[] = data.headliners.map((record) => {const headliner=resolveArtistProfile(data.headliners,record.id)!;return ({
    path: `/headliners/${encodeSeoRouteId(record.id)}`,
    routeName: 'HeadlinerDetail',
    params: { headlinerId: record.id },
    heading: headliner.name,
    details: [
      plainText(headliner.description).toLocaleLowerCase('ru-RU') === headliner.name.toLocaleLowerCase('ru-RU')
        ? headliner.years.length ? `${headliner.name} — участник фестиваля УЛЕТАЙ.` : `${headliner.name} — в пожеланиях гостей фестиваля УЛЕТАЙ.`
        : headliner.description,
      headliner.years?.length
        ? `Участие в фестивале: ${[...headliner.years].sort((a, b) => b - a).join(', ')}`
        : '',
      headliner.genres?.length ? `Жанры — ${headliner.genres.join(', ')}` : '',
      headliner.alternateNames?.length ? `Другие названия — ${headliner.alternateNames.join(', ')}` : '',
      !headliner.years.length ? `Чтобы поддержать ${headliner.name}, откройте голосование. Участие в программе ${data.festival.year} года объявляет организатор.` : '',
      ...data.schedule.filter((item) => item.headlinerId === headliner.id && isDateWithinFestival(item.date, data.festival)).slice(0, 3)
        .map((item) => `Выступление ${item.date}: ${item.startTime}–${item.endTime}, ${stageName(data.stages, item.stageId)}.`),
    ].filter(Boolean),
    links: headliner.years.length ? headliner.years.map((year) => ({ href: `/headliners/${year}`, label: `Артисты УЛЕТАЙ ${year}` })) : [{href:'/wishes',label:'Кого ждёте на фестивале'}],
  });});

  const headlinerYears = getSelectableHeadlinerYears(data.headliners, data.festival.year);
  const headlinerYearRoutes: RouteSpec[] = headlinerYears.map((year) => ({
    path: `/headliners/${year}`,
    routeName: 'HeadlinersMain',
    params: { year: String(year) },
    heading: `Хедлайнеры ${year}`,
    details: [
      year === data.festival.year ? `Кто будет на Улетай ${year}?` : `Кто был на Улетай ${year}?`,
      year === data.festival.year
        ? `Список участников обновляется по мере официальных объявлений. Фестиваль пройдёт ${festivalDates} в ${festivalPlace}.`
        : `Архив артистов фестиваля УЛЕТАЙ ${year}. Выберите имя, чтобы посмотреть годы участия и доступные сведения о выступлениях.`,
    ],
    links: [
      ...headlinerYears.filter((item) => item !== year).map((item) => ({
        href: `/headliners/${item}`,
        label: `Хедлайнеры ${item}`,
      })),
      ...uniqueArtists.filter((headliner) => headliner.years.includes(year)).map((headliner) => ({
        href: `/headliners/${encodeSeoRouteId(headliner.id)}`,
        label: headliner.name,
      })),
      ...(year === data.festival.year ? [{ href: '/schedule', label: `Расписание УЛЕТАЙ ${year}` }] : []),
    ],
  }));

  const scheduleLinks = performanceRoutes.filter((_, index) => isDateWithinFestival(data.schedule[index].date, data.festival)).map((route) => ({
    href: route.path,
    label: `${route.heading} — ${route.details?.[0] ?? ''}`,
  }));
  const autographLinks = autographRoutes.filter((_, index) => isDateWithinFestival(data.autographs[index].date, data.festival)).map((route) => ({
    href: route.path,
    label: `${route.heading} — ${route.details?.[0] ?? ''}`,
  }));
  const foodcourtLinks = foodcourtRoutes.map((route) => ({
    href: route.path,
    label: route.heading ?? route.path,
  }));
  const enrichedCommon = common.map((route) => {
    switch (route.path) {
      case '/schedule':
        return { ...route, links: [...(route.links ?? []), ...scheduleLinks] };
      case '/autographs':
        return { ...route, links: autographLinks };
      case '/foodcourt':
        return { ...route, links: foodcourtLinks };
      default:
        return route;
    }
  });

  return [
    ...enrichedCommon,
    ...performanceRoutes,
    ...autographRoutes,
    ...foodcourtRoutes,
    ...headlinerYearRoutes,
    ...headlinerRoutes,
  ];
}

function setTitle(html: string, title: string): string {
  const tag = `<title>${htmlEscape(title)}</title>`;
  return /<title>[\s\S]*?<\/title>/i.test(html)
    ? html.replace(/<title>[\s\S]*?<\/title>/i, () => tag)
    : html.replace('</head>', () => `  ${tag}\n</head>`);
}

function setMeta(
  html: string,
  attribute: 'name' | 'property',
  key: string,
  content: string,
): string {
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const expression = new RegExp(
    `<meta\\s+[^>]*${attribute}=["']${escapedKey}["'][^>]*>`,
    'i',
  );
  const tag = `<meta ${attribute}="${htmlEscape(key)}" content="${htmlEscape(content)}" />`;
  return expression.test(html)
    ? html.replace(expression, () => tag)
    : html.replace('</head>', () => `  ${tag}\n</head>`);
}

function setLink(html: string, rel: string, href: string, hreflang?: string, type?: string): string {
  const hreflangSelector = hreflang
    ? `(?=[^>]*hreflang=["']${hreflang.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'])`
    : '';
  const expression = new RegExp(
    `<link\\s+${hreflangSelector}[^>]*rel=["']${rel}["'][^>]*>`,
    'i',
  );
  const tag = `<link rel="${htmlEscape(rel)}"${hreflang ? ` hreflang="${htmlEscape(hreflang)}"` : ''}${type ? ` type="${htmlEscape(type)}"` : ''} href="${htmlEscape(href)}" />`;
  return expression.test(html)
    ? html.replace(expression, () => tag)
    : html.replace('</head>', () => `  ${tag}\n</head>`);
}

const primaryNavigation = (festivalYear: number) => [
  { href: '/', label: 'Главная' },
  { href: '/schedule', label: 'Расписание' },
  { href: `/headliners/${festivalYear}`, label: 'Хэдлайнеры' },
  { href: '/map', label: 'Карта' },
  { href: '/autographs', label: 'Автографы' },
  { href: '/foodcourt', label: 'Фудкорт' },
  { href: '/wishes', label: 'Кого ждёте?' },
  { href: '/rules', label: 'Правила и быт' },
  { href: '/help', label: 'Помощь' },
];

function fallbackMarkup(route: GeneratedRoute, festival: AppData['festival']): string {
  const festivalYear = festival.year;
  if (route.path === '/') {
    const buttons = APP_STORES.map((store) => {
      const content = `<img src="${store.image}" alt="" width="32" height="32"><span><small>Доступно в</small><strong>${htmlEscape(store.name)}</strong></span>`;
      return `<a class="fest-button fest-store-button" data-store="${htmlEscape(store.name)}" href="${htmlEscape(store.href)}" aria-label="Скачать Улетай в ${htmlEscape(store.name)}">${content}</a>`;
    }).join('');
    return `<section id="seo-fallback" class="fest-screen" tabindex="0"><div class="fest-hero"><img class="fest-hero-media" src="/hero-video-poster.webp" alt="Рок-фестиваль Улетай: сцена и зрители"><div class="fest-hero-copy"><div class="fest-eyebrow">${htmlEscape(route.details?.[0])}</div><h1>Увидимся на<br>Улетай ${festivalYear}</h1><div class="fest-hero-actions"><a class="fest-button" data-primary="true" href="/headliners/${festivalYear}">Кто приедет?</a></div></div></div><div class="fest-inner"><section><div class="fest-heading"><h2>Хедлайнеры</h2><a class="fest-pill" href="/headliners/${festivalYear}">Все артисты</a></div><p>${htmlEscape(route.details?.[1])}</p><a href="/autographs">Автографы</a></section>
      <section class="fest-home-guide" aria-labelledby="festival-location">
        <div class="fest-home-place"><h2 id="festival-location">${htmlEscape(formatFestivalDateRange(festival))}</h2><p class="fest-muted">${htmlEscape(VENUE)}</p></div>
        <nav aria-label="Гид по фестивалю">${HOME_GUIDE_LINKS.map(item => `<a class="fest-pill" href="${item.href}">${item.label}</a>`).join('')}</nav>
        <a class="fest-organizer" href="https://uletayfest.ru/" rel="noopener noreferrer" target="_blank">Сайт организатора ↗</a>
      </section><section class="fest-downloads"><h2>Скачать приложение</h2><div class="fest-download-buttons">${buttons}</div></section></div></section>`;
  }

  const details = route.details?.filter(Boolean) ?? [];
  const links = route.links ?? [];
  const heading = plainText(
    route.heading || route.meta.title.replace(` — ${route.meta.siteName}`, ''),
  );
  const nav = primaryNavigation(festivalYear)
    .map((item) => `<a href="${htmlEscape(encodedPathname(item.href))}">${htmlEscape(item.label)}</a>`)
    .join(' · ');
  const detailMarkup = details.length
    ? `<ul>${details.map((item) => `<li>${htmlEscape(plainText(item))}</li>`).join('')}</ul>`
    : '';
  const linksMarkup = links.length
    ? `<section><h2>Страницы раздела</h2><ul>${links
        .map(
          (item) =>
            `<li><a href="${htmlEscape(/^https:\/\//.test(item.href) ? item.href : encodedPathname(item.href))}">${htmlEscape(item.label)}</a></li>`,
        )
        .join('')}</ul></section>`
    : '';
  const menuMarkup = (route.foodMenu ?? []).map((section) => `<section><h2>${htmlEscape(plainText(section.title))}</h2><ul>${section.items.map((item) => `<li>${[item.name, item.description, item.portion, item.price].filter(Boolean).map((value) => htmlEscape(plainText(value!))).join(' · ')}</li>`).join('')}</ul></section>`).join('');

  return `<section id="seo-fallback" tabindex="0" aria-label="Содержание страницы">
      <article>
        <h1>${htmlEscape(heading)}</h1>
        <p>${htmlEscape(route.meta.description)}</p>
        ${detailMarkup}
        ${menuMarkup}
        ${linksMarkup}
        <nav aria-label="Основные разделы">${nav}</nav>
      </article>
    </section>`;
}

function structuredData(route: GeneratedRoute, data: AppData): Record<string, unknown> {
  return buildWebStructuredData(route.meta, data);
}

function renderRouteHtml(template: string, route: GeneratedRoute, data: AppData): string {
  let html = template
    .replace(/\s*<script\b[^>]*\bid=["']seo-jsonld["'][^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/\s*<style\b[^>]*\bid=["']seo-fallback-style["'][^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<html(?:\s+lang=["'][^"']*["'])?>/i, '<html lang="ru">');
  html = html.replace(/<link\b[^>]*rel=["']preload["'][^>]*href=["']\/hero-video-poster.webp["'][^>]*>/gi, '')
    .replace(/<meta\s+charset=[^>]+>/gi, '').replace(/<head([^>]*)>/i, '<head$1>\n  <meta charset="utf-8">')
    .replace(/You need to enable JavaScript to run this app\.?/gi, 'Интерактивные функции доступны с JavaScript.');
  if (route.path === '/') {
    html = html.replace('</head>', '<link rel="preload" as="image" href="/hero-video-poster.webp" fetchpriority="high">\n</head>');
  }
  if (route.path === '/map') {
    // Download alongside the application and catalog on direct visits.
    html = html.replace('</head>', '<link rel="preload" href="/venue-scene.html" as="fetch" crossorigin="anonymous">\n</head>');
  }
  if (data.revision) html = setMeta(html, 'name', 'uletay-revision', data.revision);
  html = setTitle(html, route.meta.title);
  html = setMeta(html, 'name', 'description', truncate(plainText(route.meta.description), 160));
  html = setMeta(html, 'name', 'robots', route.meta.noIndex ? 'noindex, nofollow' : 'index, follow');
  html = setMeta(html, 'property', 'og:type', 'website');
  html = setMeta(html, 'property', 'og:site_name', route.meta.siteName);
  html = setMeta(html, 'property', 'og:title', route.meta.title);
  html = setMeta(html, 'property', 'og:description', truncate(plainText(route.meta.description), 200));
  html = setMeta(html, 'property', 'og:url', route.canonical);
  html = setMeta(html, 'property', 'og:locale', 'ru_RU');
  const image = socialImage(route.meta, data);
  html = setMeta(html, 'property', 'og:image', image.url);
  if (image.url === DEFAULT_SOCIAL_IMAGE_URL) {
    html = setMeta(html, 'property', 'og:image:width', '1024');
    html = setMeta(html, 'property', 'og:image:height', '576');
  } else {
    html = html.replace(/<meta\s+[^>]*property=["']og:image:(?:width|height)["'][^>]*>/gi, '');
  }
  html = setMeta(html, 'property', 'og:image:alt', image.alt);
  html = setMeta(html, 'name', 'twitter:card', 'summary_large_image');
  html = setMeta(html, 'name', 'twitter:title', route.meta.title);
  html = setMeta(html, 'name', 'twitter:description', truncate(plainText(route.meta.description), 200));
  html = setMeta(html, 'name', 'twitter:image', image.url);
  html = setLink(html, 'canonical', route.canonical);
  html = setLink(html, 'alternate', route.canonical, 'ru');
  html = setLink(html, 'alternate', route.canonical, 'x-default');
  html = setLink(html, 'describedby', new URL('/llms.txt', route.canonical).href, undefined, 'text/plain');
  html = setLink(html, 'ai-catalog', new URL('/.well-known/ai-catalog.json', route.canonical).href, undefined, 'application/ai-catalog+json');

  if (['HomeTab', 'HeadlinersMain', 'HeadlinerDetail'].includes(route.routeName)) {
    const detail = route.routeName === 'HeadlinerDetail';
    const year = detail ? null : Number(route.params?.year ?? data.festival.year);
    const artists = detail
      ? [resolveArtistProfile(data.headliners, route.params!.headlinerId)!]
      : uniqueArtistProfiles(data.headliners).filter(artist => artist.years.includes(year!));
    const headliners = artists.map(({ id, name, years, imageUrl, imageTint, genres, description, alternateNames, linkedHeadlinerIds, lastfm }) => ({
      id, name, years, imageUrl, imageTint, genres, description, alternateNames, linkedHeadlinerIds,
      lastfm: lastfm && { name: lastfm.name, updatedAt: lastfm.updatedAt, listeners: lastfm.listeners, playcount: lastfm.playcount },
    }));
    const payload = JSON.stringify({ festival: data.festival, year, headliners }).replaceAll('<', '\\u003c');
    html = html.replace('</head>', () => `<script id="festival-lineup-data" type="application/json">${payload}</script>\n</head>`);
  }
  const jsonLd = JSON.stringify(structuredData(route, data)).replaceAll('<', '\\u003c');
  // Render useful no-JS content. React replaces this section when the app mounts.
  const bootStyle = [
    'html,body{overflow:hidden;overflow:clip}body{position:fixed;inset:0;width:100%}',
    'html,body,#root{background:#000;color:#f5f5f7;margin:0;min-height:100%}',
    '#seo-fallback{box-sizing:border-box;max-height:100vh;max-height:100dvh;overflow-y:auto;overflow-wrap:anywhere;max-width:960px;margin:0 auto;padding:32px 20px;font:16px/1.6 system-ui,sans-serif}',
    '#seo-fallback a{color:#ffc107}#seo-fallback h1,#seo-fallback h2{line-height:1.2}',
    route.path === '/' ? FESTIVAL_WEB_CSS + '#root{height:100dvh;display:flex}#seo-fallback{max-width:none;width:100%;margin:0;padding:0}#seo-fallback .fest-hero-copy{flex:1;text-align:center}#seo-fallback a[data-primary=true]{color:#191400} @media(display-mode:standalone),(display-mode:fullscreen),(display-mode:minimal-ui){#seo-fallback .fest-downloads{display:none}}' : '',
  ].join('');
  html = html.replace(
    '</head>',
    () => `  <script id="seo-jsonld" type="application/ld+json">${jsonLd}</script>\n  <style id="seo-fallback-style">${bootStyle}</style>\n</head>`,
  );
  html = html.replace(
    /<(div|main)\s+id=["']root["']\s*><\/\1>/i,
    (_match, tag: string) => `<${tag} id="root">${fallbackMarkup(route, data.festival)}</${tag}>`,
  );
  return html;
}

function sitemapXml(routes: GeneratedRoute[]): string {
  const entries = routes
    .filter((route) => !route.meta.noIndex && getCanonicalUrl(route.path) === route.canonical)
    .map((route) => `  <url>\n    <loc>${xmlEscape(route.canonical)}</loc>${route.modified ? `\n    <lastmod>${xmlEscape(route.modified)}</lastmod>` : ''}\n  </url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

// Store reviewers must be able to read the policy without starting the app.
// Keep it independent of the retired /legal section and the SPA router.
function privacyPolicy() {
  const policy = LEGAL_SECTIONS.find((section) => section.id === 'privacy');
  if (!policy) throw new Error('Privacy policy content is missing');
  const paragraphs = (values: string[]) => values.map((text) => `<p>${htmlEscape(text)}</p>`).join('\n');
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, follow">
  <meta name="color-scheme" content="dark">
  <title>Политика конфиденциальности — УЛЕТАЙ</title>
  <link rel="canonical" href="${htmlEscape(PRIVACY_POLICY_URL)}">
  <style>
    *{box-sizing:border-box}html{background:#101114;color:#f5f5f7;font:17px/1.7 system-ui,sans-serif}
    body{margin:0}main{max-width:820px;margin:auto;padding:48px 24px 64px}
    h1{font-size:clamp(28px,6vw,40px);line-height:1.15;margin:32px 0;overflow-wrap:anywhere}
    p,li{overflow-wrap:anywhere}li{margin:0 0 18px}ul{padding-left:24px}
    a{color:#ffd34e;text-underline-offset:4px}a:focus-visible{outline:2px solid currentColor;outline-offset:6px}
    @media(max-width:480px){main{padding:24px 20px 48px}}
  </style>
</head>
<body><main>
  <a href="/">На главную</a>
  <h1>${htmlEscape(policy.title)}</h1>
  ${paragraphs(policy.paragraphs)}
  <ul>${(policy.bullets ?? []).map((text) => `<li>${htmlEscape(text)}</li>`).join('\n')}</ul>
  ${paragraphs(policy.afterBullets ?? [])}
</main></body>
</html>`;
  return html;
}

type DocumentDate = (path: string, contentKey: string) => string | undefined;

export function createDocumentCatalog(snapshot: AppData, template: string, pageModified?: DocumentDate) {
  const data = {
    ...snapshot,
    festival: publicFestival(snapshot.festival),
    rules: publicRules(snapshot.rules, snapshot.festival.year),
    headliners: publicArtists(snapshot.headliners),
  };
  const specs = makeRouteSpecs(data);
  const byPath = new Map<string, GeneratedRoute>();

  for (const spec of specs) {
    const meta = resolveSeoMeta(navState(spec.routeName, spec.params), data);
    const canonical = getCanonicalUrl(meta.path);
    byPath.set(encodedPathname(spec.path), {
      ...spec,
      meta: {
        ...meta,
        path: meta.path,
        description: truncate(plainText(meta.description), 160),
      },
      canonical,
      modified: pageModified?.(spec.path, JSON.stringify([spec, meta])),
    });
  }

  const routes = [...byPath.values()];

  const files = new Map(Object.entries(aiDiscoveryFiles(data)).map(([name, content]) => ['/' + name, content]));
  files.set('/festival-year.txt', String(data.festival.year) + '\n');
  files.set('/privacy', privacyPolicy());
  files.set('/sitemap.xml', sitemapXml(routes));

  const render = (pathname: string): string | null => {
    const path = encodedPathname(pathname);
    const file = files.get(path);
    if (file != null) return file;
    const route = byPath.get(path);
    if (route) return renderRouteHtml(template, route, data);
    if (path.startsWith('/map/') || path.startsWith('/schedule/full/')) {
      const map = path.startsWith('/map/');
      const id = map
        ? data.mapPois?.features.find(p => encodedPathname('/map/' + encodeSeoRouteId(p.properties.id)) === path)?.properties.id
        : data.stages.find(s => encodedPathname('/schedule/full/' + encodeSeoRouteId(s.id)) === path)?.id;
      if (!id) return null;
      const routeName = map ? 'MapTab' : 'FullSchedule';
      const meta = resolveSeoMeta(navState(routeName, map ? { poiId: id } : { stageId: id }), data);
      return renderRouteHtml(template, { routeName, path, meta, canonical: getCanonicalUrl(meta.path) }, data);
    }
    return null;
  };
  return { render, paths: [...byPath.keys(), ...files.keys()] };
}

// Construct once per published revision. Rendering a URL never reads disk or the network.
export function createDocumentRenderer(data: AppData, template: string, _modified?: string) {
  return createDocumentCatalog(data, template).render;
}
