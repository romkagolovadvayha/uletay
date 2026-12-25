import React, { useLayoutEffect, useRef } from 'react';
import { SheetHeader } from '../SheetHeader.web';

type Props = {
  visible: boolean;
  children: React.ReactNode;
  onClose?: () => void;
  title: string;
  onHeightChange?: (height: number) => void;
};

/** A nonmodal sheet: map gestures stay available around it. */
export function MapPoiPopup({ visible, children, onClose, title, onHeightChange }: Props) {
  const panel = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);
  const onHeightRef = useRef(onHeightChange);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
    onHeightRef.current = onHeightChange;
  }, [onClose, onHeightChange]);

  useLayoutEffect(() => {
    const element = panel.current;
    if (!element || !visible) return;
    const previous = document.activeElement;
    element.focus({ preventScroll: true });
    const measure = () => onHeightRef.current?.(element.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
        event.preventDefault();
        onCloseRef.current?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      observer.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      if (element.contains(document.activeElement) && previous instanceof HTMLElement && previous.isConnected && !(previous instanceof HTMLInputElement)) previous.focus({ preventScroll: true });
    };
  }, [visible]);

  return (
    <section id="festival-map-popup" ref={panel} className="liquid-sheet liquid-map-sheet" data-visible={visible}
      role="dialog" aria-labelledby="map-sheet-title" aria-modal="false" aria-hidden={!visible} inert={!visible} tabIndex={-1}>
      <SheetHeader title={title} titleId="map-sheet-title" onClose={onClose} />
      <div className="liquid-dialog__body" key={title}>{children}</div>
    </section>
  );
}
