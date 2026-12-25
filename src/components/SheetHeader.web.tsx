import React, { useRef } from 'react';
import { FestivalIcon } from './FestivalIcon.web';

type Props = {
  title: string;
  titleId: string;
  onBack?: () => void;
  onClose?: () => void;
};

export function SheetHeader({ title, titleId, onBack, onClose }: Props) {
  const drag = useRef<{
    panel: HTMLElement; id: number; y: number; lastY: number; time: number; speed: number;
  } | null>(null);

  function finish(event: React.PointerEvent<HTMLElement>, cancelled = false) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    drag.current = null;
    const distance = Math.max(0, event.clientY - start.y);
    const fast = start.speed > 0.65 && event.timeStamp - start.time < 100;
    const dismiss = !cancelled && (distance > 100 || (distance > 25 && fast));
    const panel = start.panel;
    panel.style.translate = '';
    if (dismiss) onClose?.();
    if (!cancelled && distance && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      panel.animate(
        [{ translate: '0 ' + distance + 'px' }, { translate: '0 0' }],
        { duration: dismiss ? 160 : 220, easing: 'ease-out' },
      );
    }
  }

  return (
    <header className="liquid-sheet__header"
      onPointerDown={event => {
        const panel = event.currentTarget.parentElement;
        if (!onClose || !panel || !event.isPrimary || event.button !== 0 || (event.target as Element).closest('button')) return;
        drag.current = { panel, id: event.pointerId, y: event.clientY, lastY: event.clientY, time: event.timeStamp, speed: 0 };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        const start = drag.current;
        if (!start || start.id !== event.pointerId) return;
        start.speed = (event.clientY - start.lastY) / Math.max(1, event.timeStamp - start.time);
        start.lastY = event.clientY;
        start.time = event.timeStamp;
        start.panel.style.translate = '0 ' + Math.max(0, event.clientY - start.y) + 'px';
      }}
      onPointerUp={event => finish(event)}
      onPointerCancel={event => finish(event, true)}
      onLostPointerCapture={event => finish(event, true)}
    >
      {onBack ? <button type="button" className="liquid-dialog__close" aria-label="Назад" onClick={onBack}>
        <FestivalIcon name="back" />
      </button> : null}
      <h2 className="liquid-dialog__title" id={titleId}>{title}</h2>
      {onClose ? <button type="button" className="liquid-dialog__close" aria-label="Закрыть окно" onClick={onClose}>
        <FestivalIcon name="close" />
      </button> : null}
    </header>
  );
}
