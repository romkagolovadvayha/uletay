// Run with Playwright and its Chromium runtime available on NODE_PATH.
import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const { chromium } = createRequire(import.meta.url)('playwright');
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `
    import React from 'react';
    import { createRoot } from 'react-dom/client';
    import { ChatBubble } from './src/components/ChatBubble.web';
    import { FESTIVAL_WEB_CSS } from './src/theme/festival.web';
    document.head.appendChild(document.createElement('style')).textContent = FESTIVAL_WEB_CSS;
    window.actions = 0;
    const messages = ['Привет', 'Раз\\nДва\\nТри', 'Раз\\nДва\\nТри\\nЧетыре', 'Вот сообщение '.repeat(12)];
    createRoot(document.getElementById('root')).render(messages.map((text, id) =>
      <article key={id} className="fest-message">
        <ChatBubble id={id} name="Гость" text={text} menuOpen={false} onOpen={()=>window.actions++}>
          <div>Гость</div>
        </ChatBubble>
      </article>));
  ` },
  bundle: true, write: false, define: { 'process.env.NODE_ENV': '"production"' },
});
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 320, height: 840 } });
  page.setDefaultTimeout(4000);
  await page.setContent('<div id="root" style="font:16px sans-serif"></div>');
  await page.addScriptTag({ content: outputFiles[0].text });
  const toggle = page.locator('button[aria-controls="chat-message-text-2"]');
  await toggle.waitFor();
  const message = page.locator('#chat-message-text-2');
  const height = () => message.evaluate(node => node.clientHeight / parseFloat(getComputedStyle(node).lineHeight));
  assert.equal(await height(), 3);
  assert.equal(await page.locator('button').count(), 2);
  assert.equal(await toggle.textContent(), 'Показать полностью');
  await toggle.press('Enter');
  assert.equal(await height(), 4);
  assert.equal(await toggle.textContent(), 'Свернуть');
  assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
  await toggle.click();
  assert.equal(await height(), 3);
  assert.equal(await message.textContent(), 'Раз\nДва\nТри\nЧетыре');
  assert.equal(await page.evaluate(() => window.actions), 0);
  await message.click();
  assert.equal(await page.evaluate(() => window.actions), 1);
  const wrapped = page.locator('button[aria-controls="chat-message-text-3"]');
  await page.setViewportSize({ width: 1100, height: 840 });
  await wrapped.waitFor({ state: 'detached' });
  await page.setViewportSize({ width: 320, height: 840 });
  await wrapped.waitFor();
  console.log('Chat disclosure: line breaks, wrapping, resize, keyboard, actions and full text passed');
} finally {
  await browser.close();
}
