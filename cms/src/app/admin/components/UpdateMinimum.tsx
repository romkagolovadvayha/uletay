'use client';

import { useState } from 'react';

export function UpdateMinimum({ initial }: { initial: string | null }) {
  const [minimum, setMinimum] = useState(initial ?? '');
  return (
    <div className="app-update-minimum">
      <label>Минимальная версия
        <input name="minimumVersion" maxLength={20} value={minimum} placeholder="Без обязательного обновления"
          onChange={(event) => setMinimum(event.target.value)} />
        <small>Оставьте поле пустым, чтобы пользователи могли отложить обновление.</small>
      </label>
      {minimum.trim() && (
        <label key={minimum} className="app-update-confirm app-new">
          <input name="confirmMinimum" type="checkbox" value="yes" required />
          Подтверждаю блокировку. В версиях ниже {minimum.trim()}, которые поддерживают эту проверку,
          пользователи смогут продолжить работу только после обновления.
        </label>
      )}
    </div>
  );
}
