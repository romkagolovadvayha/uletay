'use client';

import { ContentRevision } from './ContentRevision';
import { Trash2 } from 'lucide-react';
import { ConfirmSubmit } from './ConfirmSubmit';

type DeleteButtonProps = {
  action: (formData: FormData) => void | Promise<void>;
  id: string;
  label?: string;
  recordName?: string;
  returnTo?: string;
};

export function DeleteButton({
  action,
  id,
  label = 'Удалить',
  recordName,
  returnTo,
}: DeleteButtonProps) {
  return (
    <form className="collection-delete" action={action}>
      <input type="hidden" name="id" value={id} />
      <ConfirmSubmit
        title="Удалить запись?"
        triggerTitle={recordName ? label + ' «' + recordName + '»' : label}
        detail={
          <>
            {recordName && (
              <p>
                <strong>{recordName}</strong>
              </p>
            )}
            Это действие нельзя отменить.
          </>
        }
        confirm={label}
      >
        <Trash2 aria-hidden size={16} />
      </ConfirmSubmit>
      {returnTo && <input type="hidden" name="_returnTo" value={returnTo} />}
      <ContentRevision />
    </form>
  );
}
