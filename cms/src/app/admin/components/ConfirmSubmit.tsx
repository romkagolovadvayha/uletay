'use client';

import { useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import { CircleAlert, Send } from 'lucide-react';

const subscribe = () => () => {};

type Props = {
  children: ReactNode;
  title: string;
  detail: ReactNode;
  confirm: string;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  showMember?: boolean;
  triggerTitle?: string;
};

export function ConfirmSubmit({
  children,
  title,
  detail,
  confirm,
  variant = 'danger',
  disabled,
  showMember,
  triggerTitle,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const [member, setMember] = useState('');
  // Server actions stay disabled until the confirmation dialog can intercept a submit.
  const interactive = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const { pending } = useFormStatus();
  return (
    <>
      <button
        ref={trigger}
        title={triggerTitle}
        aria-label={triggerTitle}
        type="submit"
        className={'btn-' + variant}
        disabled={!interactive || disabled || pending}
        aria-busy={pending}
        aria-haspopup="dialog"
        onClick={(event) => {
          event.preventDefault();
          const form = event.currentTarget.form;
          if (!form?.reportValidity()) return;
          if (showMember) {
            const fields = new FormData(form);
            const displayName = String(fields.get('displayName') || '').trim();
            setMember([displayName, 'VK ID ' + fields.get('vkId')].filter(Boolean).join(' · '));
          }
          dialog.current?.showModal();
        }}
      >
        {pending ? 'Выполняется…' : children}
      </button>
      <dialog className="cm-confirm" ref={dialog} aria-labelledby={titleId}>
        <span className="cm-icon" data-tone={variant === 'danger' ? 'red' : undefined}>
          {variant === 'primary' ? <Send size={20} /> : <CircleAlert size={20} />}
        </span>
        <h2 id={titleId}>{title}</h2>
        <div className="cm-confirm-detail">
          {member && (
            <p>
              <strong>{member}</strong>
            </p>
          )}
          {detail}
        </div>
        <div className="cm-actions">
          <button type="button" className="btn-secondary" onClick={() => dialog.current?.close()}>
            Отмена
          </button>
          <button
            type="button"
            className={variant === 'secondary' ? 'btn-danger' : 'btn-' + variant}
            disabled={!interactive || disabled || pending}
            onClick={() => {
              dialog.current?.close();
              const button = trigger.current;
              if (button && !button.disabled) button.form?.requestSubmit(button);
            }}
          >
            {confirm}
          </button>
        </div>
      </dialog>
    </>
  );
}
