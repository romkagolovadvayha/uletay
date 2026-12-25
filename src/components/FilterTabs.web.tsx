import React, { useLayoutEffect, useRef } from 'react';
import { dateTab, pillTab } from '../theme/pillTab';
import type { FilterTabsProps } from './FilterTabs';

const CSS = `
.filter-tabs{box-sizing:border-box;min-width:0;max-width:100%;width:100%}
.filter-tabs__scroll{overflow-x:auto;scrollbar-width:none;overscroll-behavior-x:contain;padding-block:4px}
.filter-tabs__scroll::-webkit-scrollbar{display:none}
.filter-tabs__track{display:flex;gap:${pillTab.gap}px;width:max-content}
.filter-tabs__choice{flex:none;white-space:nowrap}
.filter-tabs[data-layout="dates"] .filter-tabs__track{
  width:100%;max-width:${dateTab.maxRowWidth}px;gap:${dateTab.gap}px;
}
.filter-tabs[data-layout="dates"] .filter-tabs__choice{
  flex:1 1 0;min-width:0;min-height:${dateTab.minHeight}px;padding:${dateTab.paddingY}px 2px;
  flex-direction:column;border-radius:${dateTab.radius}px;
}
.filter-tabs__day{
  font-size:${dateTab.daySize}px;line-height:${dateTab.dayLineHeight}px;font-weight:700;font-variant-numeric:tabular-nums;
}
.filter-tabs__weekday{letter-spacing:.4px}
.filter-tabs__choice[data-active="false"] .filter-tabs__weekday{opacity:.72}
.filter-tabs[data-surface="true"] .filter-tabs__choice[data-active="false"]{
  background:rgba(28,18,26,.74);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);
}
@media(hover:hover) and (pointer:fine){
  .filter-tabs[data-surface="true"] .filter-tabs__choice[data-active="false"]:hover{background:rgba(48,32,44,.9)}
}
@media(prefers-reduced-transparency:reduce),(prefers-contrast:more){
  .filter-tabs[data-surface="true"] .filter-tabs__choice[data-active="false"]{
    background:#231821;-webkit-backdrop-filter:none;backdrop-filter:none;
  }
}
@media(forced-colors:active){
  .filter-tabs .filter-tabs__choice[data-active="true"]{outline:2px solid Highlight;outline-offset:-3px}
}
`;

export function FilterTabs<T extends string>({
  items, value, onChange, label, layout = 'row', role = 'tablist', inset = 0, surface = false,
}: FilterTabsProps<T>) {
  const scroll = useRef<HTMLDivElement>(null);
  const buttons = useRef(new Map<T, HTMLButtonElement>());
  const focusId = items.some(item => item.id === value) ? value : items[0]?.id;

  useLayoutEffect(() => {
    const selected = buttons.current.get(value);
    const viewport = scroll.current;
    if (!selected || !viewport) return;
    const reveal = () => {
      const bounds = selected.getBoundingClientRect();
      const frame = viewport.getBoundingClientRect();
      if (bounds.left >= frame.left && bounds.right <= frame.right) return;
      viewport.scrollTo({
        left: viewport.scrollLeft + bounds.left - frame.left - (viewport.clientWidth - bounds.width) / 2,
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      });
    };
    reveal();
    if (typeof ResizeObserver === 'undefined') return;
    const resize = new ResizeObserver(reveal);
    resize.observe(viewport);
    resize.observe(selected);
    return () => resize.disconnect();
  }, [value, items]);

  const keyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    let next = index;
    const radio = role === 'radiogroup';
    if (event.key === 'ArrowRight' || (radio && event.key === 'ArrowDown')) next = (index + 1) % items.length;
    else if (event.key === 'ArrowLeft' || (radio && event.key === 'ArrowUp')) next = (index - 1 + items.length) % items.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = items.length - 1;
    else return;
    event.preventDefault();
    buttons.current.get(items[next].id)?.focus({ preventScroll: true });
    onChange(items[next].id);
  };

  return (
    <div className="filter-tabs" data-layout={layout} data-surface={surface} style={{ paddingInline: inset }}>
      <style>{CSS}</style>
      <div className="filter-tabs__scroll" ref={scroll}>
        <div className="filter-tabs__track" role={role} aria-label={label} aria-orientation="horizontal">
          {items.map((item, index) => (
            <button key={item.id} type="button" ref={button => {
              if (button) buttons.current.set(item.id, button);
              else buttons.current.delete(item.id);
            }} className="filter-tabs__choice fest-section-tab" data-active={item.id === value}
              role={role === 'radiogroup' ? 'radio' : 'tab'} aria-label={item.accessibilityLabel}
              aria-selected={role === 'tablist' ? item.id === value : undefined}
              aria-checked={role === 'radiogroup' ? item.id === value : undefined}
              tabIndex={item.id === focusId ? 0 : -1}
              onKeyDown={event => keyDown(event, index)} onClick={() => onChange(item.id)}>
              {layout === 'dates' ? (
                <>
                  <span className="filter-tabs__day">{item.label}</span>
                  {item.caption && <span>{item.caption}</span>}
                  {item.detail && <span className="filter-tabs__weekday">{item.detail}</span>}
                </>
              ) : [item.label, item.caption, item.detail].filter(Boolean).join(' ')}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
