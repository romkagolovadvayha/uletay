'use client';

import { useId, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { BellRing, Check } from 'lucide-react';

export function ArtistFestivalButton({
  year,
  participating,
  preview,
}: {
  year: number;
  participating: boolean;
  preview?: boolean;
}) {
  const { pending, data } = useFormStatus();
  const [name, setName] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const title = useId();
  const announcing = pending && data?.get('_intent') === 'announce-artist';
  if (participating)
    return (
      <span className="program-pill is-green">
        <Check size={15} /> В составе {year}
      </span>
    );
  return (
    <>
      <button
        type="button"
        className="btn-secondary artist-festival-button"
        disabled={pending}
        aria-busy={announcing}
        aria-haspopup="dialog"
        onClick={(event) => {
          const form = event.currentTarget.form;
          if (!form?.reportValidity()) return;
          setName(String(new FormData(form).get('name') ?? '').trim());
          dialog.current?.showModal();
        }}
      >
        <BellRing size={16} />
        {announcing
          ? 'Отправляем…'
          : preview
            ? 'В состав ' + year
            : 'В состав ' + year + ' и отправить push'}
      </button>
      <button
        hidden
        type="submit"
        ref={trigger}
        name="_intent"
        value="announce-artist"
        disabled={pending}
      />
      <dialog className="program-order-dialog program-announce" ref={dialog} aria-labelledby={title}>
        <BellRing size={22} />
        <h2 id={title}>{preview ? 'Добавить в состав?' : 'Объявить артиста?'}</h2>
        <p>
          Карточка «{name}» сохранится, артист появится в составе {year} года.
        </p>
        <p>
          {preview
            ? 'В локальной версии рассылка отключена.'
            : 'Уведомление получат все подписчики. Отменить рассылку будет нельзя.'}
        </p>
        <div>
          <button type="button" className="btn-secondary" onClick={() => dialog.current?.close()}>
            Отмена
          </button>
          <button
            className="btn-primary"
            type="button"
            disabled={pending}
            onClick={() => {
              dialog.current?.close();
              if (trigger.current && !pending) trigger.current.form?.requestSubmit(trigger.current);
            }}
          >
            {preview ? 'Сохранить и добавить' : 'Сохранить и отправить'}
          </button>
        </div>
      </dialog>
    </>
  );
}
