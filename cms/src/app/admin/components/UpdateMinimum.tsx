'use client';

import { useState } from 'react';
import { CircleAlert, Info, Save, ShieldAlert, Smartphone } from 'lucide-react';
import {
  compareAppVersions,
  isAppVersion,
  UPDATE_MESSAGE_MAX_LENGTH,
  type UpdatePolicy,
} from '../../../../../shared/app-engagement';
import { SubmitButton } from './EditorForm';

export function UpdatePolicyFields({ policy, storeName }: { policy: UpdatePolicy; storeName: string }) {
  const [latest, setLatest] = useState(policy.latestVersion ?? '');
  const [minimum, setMinimum] = useState(policy.minimumVersion ?? '');
  const [message, setMessage] = useState(policy.message);
  const version = latest.trim();
  const limit = minimum.trim();
  const format = '(0|[1-9][0-9]{0,5})([.](0|[1-9][0-9]{0,5})){2}';
  const conflict =
    isAppVersion(version) && isAppVersion(limit) && compareAppVersions(limit, version) > 0;
  return (
    <>
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Обновление в {storeName}</h2>
            <p>Включайте напоминание, когда новая версия доступна всем пользователям магазина.</p>
          </div>
        </div>
        <div className="panel-body cm-stack">
          <div className="cm-fields">
            <label>
              Опубликованная версия
              <input
                name="latestVersion"
                required
                pattern={format}
                title="Например, 1.2.3"
                maxLength={20}
                value={latest}
                onChange={(e) => setLatest(e.target.value)}
                placeholder="1.2.3"
              />
            </label>
            <label>
              Номер сборки
              <input
                name="latestBuild"
                type="number"
                min={1}
                max={2100000000}
                step={1}
                defaultValue={policy.latestBuild ?? ''}
                placeholder="Необязательно"
              />
              <span className="cm-note">Для сравнения сборок одной версии.</span>
            </label>
          </div>
          <label>
            <span className="cm-between">
              Сообщение пользователям{' '}
              <span className="cm-counter">
                {message.length} / {UPDATE_MESSAGE_MAX_LENGTH}
              </span>
            </span>
            <textarea
              name="message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={3}
              maxLength={UPDATE_MESSAGE_MAX_LENGTH}
              placeholder="Что изменилось в этой версии?"
            />
            <span className="cm-note">Без сообщения пользователи увидят стандартный текст.</span>
          </label>
          <div className="cm-divider">
            <label>
              Минимальная версия
              <input
                name="minimumVersion"
                pattern={format}
                title="Например, 1.2.3"
                maxLength={20}
                value={minimum}
                placeholder="Без обязательного обновления"
                onChange={(e) => setMinimum(e.target.value)}
              />
              <span className="cm-note">
                Оставьте поле пустым, чтобы пользователи могли отложить обновление.
              </span>
            </label>
            {conflict && (
              <p className="cm-warning" role="alert">
                <CircleAlert size={16} /> Минимальная версия выше опубликованной.
              </p>
            )}
            {limit && !conflict && (
              <label key={limit} className="cm-check cm-lock">
                <input name="confirmMinimum" type="checkbox" value="yes" required />
                Подтверждаю блокировку. Пользователи версий ниже {limit}, поддерживающих проверку, смогут
                продолжить работу только после обновления.
              </label>
            )}
            <label className="cm-check" key={version}>
              <input name="published" type="checkbox" value="yes" required />
              Обновление доступно всем пользователям {storeName}.
            </label>
          </div>
          <div className="cm-actions">
            {conflict ? (
              <button type="submit" disabled className="btn-primary">
                Сохранить для {storeName}
              </button>
            ) : (
              <SubmitButton>
                <Save size={16} /> Сохранить для {storeName}
              </SubmitButton>
            )}
          </div>
        </div>
      </section>
      <aside className="panel">
        <div className="panel-heading">
          <h2>Предпросмотр</h2>
        </div>
        <div className="panel-body cm-stack">
          <div className="cm-device">
            <div className="cm-device-label">
              <Smartphone size={15} /> {storeName}
            </div>
            <div className="cm-message">
              <strong>{limit ? 'Требуется обновление' : 'Доступно обновление'}</strong>
              <p>
                Версия {version || '…'} доступна в {storeName}.
              </p>
              {limit && <p>Обнови приложение, чтобы продолжить.</p>}
              {message.trim() && <p>{message.trim()}</p>}
              <div className="cm-device-actions">
                <b>Обновить</b>
                {limit ? 'Проверить снова' : 'Позже'}
              </div>
            </div>
          </div>
          {limit ? (
            <p className="cm-warning">
              <ShieldAlert size={17} /> Обязательное обновление для версий ниже {limit}.
            </p>
          ) : (
            <div className="cm-info">
              <Info size={17} /> Обновление можно отложить. Напоминание появится снова через сутки.
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
