const fs = require('node:fs');
const path = require('node:path');

// The same self-contained document is served as an offline web asset and
// bundled by Metro for the native WebView. No runtime CDN or tile requests.
function prepareVenue() {
  const source = path.join(__dirname, '..', 'venue');
  const read = file => fs.readFileSync(path.join(source, file), 'utf8').replace(/\r/g, '');
  const data = file => fs.readFileSync(path.join(source, file)).toString('base64');
  const three = read('three.min.js').replace(/^console.warn\('Scripts .*?\),\n/, '');
  const script = ['height', 'placements', 'camps', 'model', 'sectors', 'camera', 'objects', 'selection', 'overlay', 'editor', 'controls']
    .map(name => read(name + '.js')).join('\n');
  const html = [
    '<!doctype html><html lang="ru"><head><meta charset="utf-8">',
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; font-src data:; base-uri \'none\'; form-action \'none\'">',
    '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">',
    '<title>Территория фестиваля</title><style>',
    '@font-face{font-family:Festival;src:url(data:font/woff2;base64,'+data('labels.woff2')+') format("woff2");font-weight:700 800;font-display:swap}',
    read('scene.css'), '</style></head><body>',
    '<canvas id="field" tabindex="0" aria-label="Карта фестиваля. Стрелки для перемещения, плюс и минус для масштаба."></canvas>',
    '<canvas id="paths" aria-hidden="true"></canvas><div id="labels"></div>',
    '<button id="north" aria-label="Повернуть на север" hidden><svg viewBox="0 0 32 32"><path d="M16 2L22 18L16 15L10 18Z" fill="#ffda00"/><path d="M16 30L22 18L16 21L10 18Z" fill="white"/></svg></button>',
    '<script>/*\n'+read('three.LICENSE')+'\n*/\n!'+three+'\n;(()=>{\n"use strict";',
    'const atlasUrl="data:image/webp;base64,'+data('ground.webp')+'";',
    'const bakedLayout='+read('layout.json').trim()+';',
    script,'})();</script></body></html>'
  ].join('\n');
  const target = path.join(__dirname, '..', 'public', 'venue-scene.html');
  if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== html) fs.writeFileSync(target, html);
  return target;
}
module.exports = { prepareVenue };
if (require.main === module) console.log(prepareVenue());
