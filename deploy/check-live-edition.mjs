import assert from 'node:assert/strict';

// Check the same public contracts as an ordinary browser, from outside the VPS.
const base = 'https://uletayapp.ru';
async function read(route, options = {}) {
  const response = await fetch(base + route, {
    signal: AbortSignal.timeout(15000), redirect: 'error', ...options,
  });
  assert.equal(response.status, 200, route);
  return response;
}

async function check() {
  const health = await (await read('/api/health')).json();
  assert(health.ok && health.release);
  const catalog = await read('/api/data');
  const data = await catalog.json();
  assert.match(data.revision,/^[a-f0-9]{64}$/);
  const year = data.festival.year;
  const lineup = '/headliners/' + year;
  const resources = ['/', lineup, '/rules', '/schedule', '/foodcourt', '/sitemap.xml', '/llms.txt', '/ai-catalog.json'];
  for (const path of resources) {
    const document = await read(path);
    assert.equal(document.headers.get('x-uletay-revision'), data.revision, path);
    const text = await document.text();
    if (path === '/sitemap.xml') assert(text.includes(base + lineup + '</loc>'));
    if (path === lineup) {
      const snapshot = JSON.parse(text.match(/<script id="festival-lineup-data" type="application\/json">([\s\S]*?)<\/script>/)?.[1] ?? 'null');
      assert.equal(snapshot?.year,year);
      const ids = rows => [...new Set(rows.map(row => row.id))].sort();
      assert.deepEqual(ids(snapshot.headliners), ids(data.headliners.filter(row => row.years.includes(year))));
    }
  }
  const revalidated = await fetch(base + '/api/data', {
    headers:{'If-None-Match':catalog.headers.get('etag')},signal:AbortSignal.timeout(10000),
  });
  assert.equal(revalidated.status,304);
  console.log('Public pages, lineup, API and discovery verified for release', health.release);
}

for(let attempt=0; ; attempt++) {
  try { await check(); break; }
  catch(error) {
    if(attempt===2) throw error;
    await new Promise(resolve=>setTimeout(resolve,5000));
  }
}
