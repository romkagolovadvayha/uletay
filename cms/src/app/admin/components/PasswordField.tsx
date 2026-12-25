'use client';
import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
export function PasswordField() {
  const [show, setShow] = useState(false);
  return (
    <span className="pass-field">
      <input
        aria-label="Пароль"
        name="password"
        type={show ? 'text' : 'password'}
        required
        autoComplete="current-password"
      />
      <button
        type="button"
        className="suite-tool"
        aria-label={show ? 'Скрыть пароль' : 'Показать пароль'}
        onClick={() => setShow(!show)}
      >
        {show ? <EyeOff size={17} /> : <Eye size={17} />}
      </button>
    </span>
  );
}
