import React, { useRef, useState } from 'react';
import { LiquidDialog } from './LiquidDialog';
import type { PackingShareProps } from './PackingShare';
export function PackingShare({ open, onClose, text, remaining, onRemainingChange }: PackingShareProps) {
  const field = useRef<HTMLTextAreaElement>(null), [status, setStatus] = useState('');
  const canShare = typeof navigator.share === 'function' && window.isSecureContext;
  const copy = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(text);
      else { field.current?.focus(); field.current?.select(); if (!document.execCommand('copy')) throw Error('select'); }
      setStatus('Список скопирован');
    } catch { field.current?.focus(); field.current?.select(); setStatus('Текст выделен — можно скопировать'); }
  };
  return <LiquidDialog open={open} onClose={onClose} title="Поделиться списком" variant="sheet" actions={[{ label: canShare ? 'Поделиться' : 'Скопировать список', tone: 'primary', onPress: () => {
    if (!canShare) { void copy(); return; }
    void navigator.share({ title: 'Собраться на Улетай', text }).catch(error => { if (error.name !== 'AbortError') void copy(); });
  } }]}>
    <div className="fest-packing-share-options" role="group" aria-label="Что отправить">{[[false, 'Весь список'], [true, 'Осталось']].map(([value, label]) => <button key={String(value)} type="button" className="fest-section-tab" aria-pressed={remaining === value} data-active={remaining === value} onClick={() => { setStatus(''); onRemainingChange(value as boolean); }}>{label}</button>)}</div>
    <textarea className="fest-packing-share-text" aria-label="Список для отправки" ref={field} readOnly value={text} />
    {status ? <p className="fest-muted" role="status">{status}</p> : null}
  </LiquidDialog>;
}
