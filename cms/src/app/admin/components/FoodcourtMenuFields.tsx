'use client';

import { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Images, Plus, Trash2 } from 'lucide-react';
import type { FoodCourtMenuItem, FoodCourtMenuSection } from '@/types';
import { useEditorChange } from './EditorForm';

const fields = [
  { key: 'name', label: 'Блюдо', placeholder: 'Лимонад', max: 200 },
  { key: 'price', label: 'Цена', placeholder: '200 ₽', max: 80 },
  { key: 'portion', label: 'Порция', placeholder: '300 мл', max: 120 },
  { key: 'description', label: 'Описание', placeholder: 'Состав и особенности', max: 500 },
] as const;

function move<T>(entries: T[], index: number, step: number) {
  const next = entries.slice();
  const [item] = next.splice(index, 1);
  next.splice(index + step, 0, item);
  return next;
}

function MenuActions({
  name,
  index,
  length,
  onMove,
  onDelete,
}: {
  name: string;
  index: number;
  length: number;
  onMove: (step: number) => void;
  onDelete?: () => void;
}) {
  return (
    <div className="program-menu-actions">
      <button
        type="button"
        disabled={index === 0}
        title="Выше"
        aria-label={'Поднять ' + name}
        onClick={() => onMove(-1)}
      >
        <ArrowUp size={15} />
      </button>
      <button
        type="button"
        disabled={index === length - 1}
        title="Ниже"
        aria-label={'Опустить ' + name}
        onClick={() => onMove(1)}
      >
        <ArrowDown size={15} />
      </button>
      <button
        type="button"
        disabled={!onDelete}
        title={onDelete ? 'Удалить' : 'В разделе нужно хотя бы одно блюдо'}
        aria-label={'Удалить ' + name}
        onClick={onDelete}
      >
        <Trash2 size={15} />
      </button>
    </div>
  );
}

export function FoodcourtMenuFields({
  initialMenu = [],
  photos = [],
}: {
  initialMenu?: FoodCourtMenuSection[];
  photos?: string[];
}) {
  const [sections, setSections] = useState(() => initialMenu.map((section, id) => ({ ...section, id })));
  const sequence = useRef(initialMenu.length);
  const menu = useRef<HTMLDivElement>(null);
  const markDirty = useEditorChange();
  const localPhotos = photos.filter((url) => /^\/api\/(fest-assets|uploads)\/images\//.test(url));
  const total = sections.reduce((sum, section) => sum + section.items.length, 0);
  const raw = JSON.stringify(sections.map(({ title, items }) => ({ title, items })));

  function update(next: typeof sections) {
    setSections(next);
    markDirty();
  }

  function updateItems(sectionIndex: number, items: FoodCourtMenuItem[]) {
    update(sections.map((entry, index) => (index === sectionIndex ? { ...entry, items } : entry)));
  }

  function focusNew(selector: string) {
    requestAnimationFrame(() => {
      const input = menu.current?.querySelector<HTMLInputElement>(selector);
      input?.focus({ preventScroll: true });
      input?.scrollIntoView({ block: 'center' });
    });
  }

  return (
    <div className="program-menu" id="menu" ref={menu}>
      <input type="hidden" name="menuJson" value={raw} />
      <div className="panel-heading">
        <div>
          <h2>Меню и цены</h2>
          <p>
            {sections.length
              ? 'Разделы · ' + sections.length + '   /   Блюда · ' + total
              : 'Создайте раздел, чтобы добавить блюда и цены.'}
          </p>
        </div>
        <button
          type="button"
          className="btn-secondary btn-sm"
          disabled={sections.length >= 30}
          onClick={() => {
            const id = sequence.current++;
            update([...sections, { id, title: '', items: [{ name: '', price: '' }] }]);
            focusNew('[data-section="' + id + '"] input');
          }}
        >
          <Plus size={15} /> Добавить раздел
        </button>
      </div>
      {!!localPhotos.length && (
        <details className="program-menu-group">
          <summary>
            <Images size={16} />
            Фото меню<span className="count-badge">{localPhotos.length}</span>
          </summary>
          <div className="program-menu-photos">
            {localPhotos.map((url, index) => (
              <a href={url} key={url} target="_blank" rel="noopener">
                <img
                  loading="lazy"
                  src={url}
                  alt={'Меню, фото ' + (index + 1)}
                  width={130}
                  height={100}
                />
              </a>
            ))}
          </div>
        </details>
      )}
      {sections.map((section, sectionIndex) => (
        <details
          className="program-menu-group"
          key={section.id}
          data-section={section.id}
          open={section.id >= initialMenu.length || section.id === 0}
        >
          <summary>
            <ChevronDown size={16} />
            <strong>{section.title || 'Новый раздел'}</strong>
            <span className="count-badge">{section.items.length}</span>
          </summary>
          <div className="program-menu-name">
            <label>
              Название раздела
              <input
                value={section.title}
                required
                pattern=".*\S.*"
                maxLength={120}
                placeholder="Напитки"
                onChange={(event) =>
                  update(
                    sections.map((item, i) =>
                      i === sectionIndex ? { ...item, title: event.target.value } : item,
                    ),
                  )
                }
              />
            </label>
            <MenuActions
              name={'раздел ' + (section.title || sectionIndex + 1)}
              index={sectionIndex}
              length={sections.length}
              onMove={(step) => update(move(sections, sectionIndex, step))}
              onDelete={() => {
                if (
                  confirm(
                    'Удалить раздел «' + (section.title || sectionIndex + 1) + '» и все его блюда?',
                  )
                ) {
                  update(sections.filter((_, i) => i !== sectionIndex));
                }
              }}
            />
          </div>
          <div className="program-dishes">
            {section.items.map((item, itemIndex) => (
              <div key={itemIndex} className="program-dish">
                {fields.map((field) => {
                  const required = field.key === 'name' || field.key === 'price';
                  return (
                    <label key={field.key}>
                      {field.label}
                      <input
                        value={item[field.key] ?? ''}
                        required={required}
                        pattern={required ? '.*\\S.*' : undefined}
                        maxLength={field.max}
                        placeholder={field.placeholder}
                        onChange={(event) =>
                          updateItems(
                            sectionIndex,
                            section.items.map((entry, i) =>
                              i === itemIndex ? { ...entry, [field.key]: event.target.value } : entry,
                            ),
                          )
                        }
                      />
                    </label>
                  );
                })}
                <MenuActions
                  name={'блюдо ' + (item.name || itemIndex + 1)}
                  index={itemIndex}
                  length={section.items.length}
                  onMove={(step) => updateItems(sectionIndex, move(section.items, itemIndex, step))}
                  onDelete={
                    section.items.length <= 1
                      ? undefined
                      : () => {
                          if (!item.name || confirm('Удалить блюдо «' + item.name + '»?')) {
                            updateItems(
                              sectionIndex,
                              section.items.filter((_, i) => i !== itemIndex),
                            );
                          }
                        }
                  }
                />
              </div>
            ))}
          </div>
          <button
            type="button"
            className="btn-secondary btn-sm"
            disabled={section.items.length >= 100}
            onClick={() => {
              updateItems(sectionIndex, [...section.items, { name: '', price: '' }]);
              focusNew('[data-section="' + section.id + '"] .program-dish:last-child input');
            }}
          >
            <Plus size={15} /> Добавить блюдо
          </button>
        </details>
      ))}
      {raw.length > 100_000 && (
        <p className="program-warning" role="alert">
          Меню превышает лимит на {raw.length - 100_000} символов. Сократите описания перед сохранением.
        </p>
      )}
    </div>
  );
}
