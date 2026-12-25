'use client';

import { useState } from 'react';
import { ChevronDown, CirclePlus, Pencil, TriangleAlert } from 'lucide-react';
import type { FestivalRulesBlock, FestivalRulesTab } from '@/types';

function RuleBlock({ prefix, block = {} }: { prefix: string; block?: FestivalRulesBlock }) {
  const [title, setTitle] = useState(block.title ?? '');
  const [paragraphs, setParagraphs] = useState(block.paragraphs?.join('\n') ?? '');
  const [items, setItems] = useState(block.items?.join('\n') ?? '');
  const [label, setLabel] = useState(block.link?.label ?? '');
  const [url, setUrl] = useState(block.link?.url ?? '');
  const [important, setImportant] = useState(block.important ?? false);
  const headline =
    title.trim() || paragraphs.trim().split('\n')[0] || items.trim().split('\n')[0] || label.trim();
  return (
    <details className="cm-rule-section">
      <summary>
        {headline ? <Pencil size={15} /> : <CirclePlus size={17} />}
        <strong>{headline || 'Добавить блок'}</strong>
        {important && (
          <span className="cm-badge" data-tone="amber">
            <TriangleAlert size={13} /> Важно
          </span>
        )}
        <ChevronDown size={16} />
      </summary>
      <div className="cm-rule-editor cm-stack">
        <label>
          Заголовок
          <input name={prefix + '.title'} value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="cm-check">
          <input
            type="checkbox"
            name={prefix + '.important'}
            checked={important}
            onChange={(e) => setImportant(e.target.checked)}
          />
          Выделить как важное
        </label>
        <label>
          Абзацы
          <textarea
            name={prefix + '.paragraphs'}
            rows={Math.min(10, Math.max(3, Math.ceil(paragraphs.length / 90)))}
            value={paragraphs}
            onChange={(e) => setParagraphs(e.target.value)}
          />
        </label>
        <label>
          Пункты списка
          <textarea
            name={prefix + '.items'}
            rows={Math.min(9, Math.max(2, items.split('\n').length))}
            value={items}
            onChange={(e) => setItems(e.target.value)}
          />
        </label>
        <div className="cm-fields">
          <label>
            Подпись ссылки
            <input
              name={prefix + '.label'}
              value={label}
              required={!!url.trim()}
              onChange={(e) => setLabel(e.target.value)}
            />
          </label>
          <label>
            Адрес ссылки
            <input
              type="url"
              name={prefix + '.url'}
              placeholder="https://"
              pattern="https://.+"
              title="Укажите ссылку https"
              required={!!label.trim()}
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </label>
        </div>
      </div>
    </details>
  );
}

export function RulesSections({ tabs }: { tabs: FestivalRulesTab[] }) {
  const [current, setCurrent] = useState(0);
  const [labels, setLabels] = useState(tabs.map((tab) => tab.label));
  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Содержание правил</h2>
          <p>
            Выберите раздел и раскройте нужный блок. Начинайте каждый абзац и пункт с новой строки.
            Пустые блоки не публикуются.
          </p>
        </div>
      </div>
      <div className="panel-body cm-stack">
        <div className="cm-tabs" role="group" aria-label="Разделы правил">
          {tabs.map((tab, i) => (
            <button
              type="button"
              key={tab.id}
              aria-pressed={i === current}
              onClick={() => setCurrent(i)}
            >
              {labels[i].trim() || tab.label}
            </button>
          ))}
        </div>
        {tabs.map((tab, i) => (
          <div
            key={tab.id}
            hidden={current !== i}
            onInvalidCapture={(e) => {
              (e.target as HTMLElement).closest('details')?.setAttribute('open', '');
              setCurrent(i);
            }}
          >
            <label>
              Название раздела
              <input
                name={'label' + i}
                value={labels[i]}
                onChange={(e) =>
                  setLabels(labels.map((label, idx) => (idx === i ? e.target.value : label)))
                }
                required
              />
            </label>
            <div className="cm-rule-list">
              {tab.blocks.map((block, j) => (
                <RuleBlock key={j} prefix={i + '.' + j} block={block} />
              ))}
              <RuleBlock prefix={i + '.' + tab.blocks.length} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
