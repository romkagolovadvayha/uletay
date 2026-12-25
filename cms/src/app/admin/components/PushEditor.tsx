'use client';

import { useState } from 'react';
import {
  Bell,
  ChevronDown,
  CircleCheck,
  CircleAlert,
  Globe2,
  History,
  Monitor,
  Send,
  Smartphone,
  TabletSmartphone,
  Users,
} from 'lucide-react';
import type { AppData } from '@/types';
import type { PushAudience, PushBroadcastHistoryItem, PushStats } from '@/lib/push';
import { sendPushBroadcastAction } from '../actions';
import { EditorForm } from './EditorForm';
import { EmptyInbox, Metrics } from './CommunityUi';
import { ConfirmSubmit } from './ConfirmSubmit';
import { AdminNotice } from './AdminNotice';
import { PushDestination } from './PushDestination';

type Props = {
  data: AppData;
  stats: PushStats;
  history: PushBroadcastHistoryItem[];
  resultMessage?: string;
  webPushConfigured: boolean;
  rustoreConfigured: boolean;
  preview: boolean;
};

const audiences = { all: 'Все подписчики', native: 'iOS и Android', web: 'Веб-версия' };
const formatDate = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Europe/Samara',
});

function Compose({ data, stats, webPushConfigured, rustoreConfigured, preview }: Props) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<PushAudience | ''>('');
  const [destination, setDestination] = useState('Главная');
  const native = stats.ios + stats.android;
  const counts = { all: native + stats.web, web: stats.web, native };
  const count = audience ? counts[audience] : 0;
  const missingWeb = counts.web > 0 && !webPushConfigured && audience !== 'native';
  const missingAndroid = stats.android > 0 && !rustoreConfigured && audience !== 'web';
  const warning = [
    missingWeb && 'Для веб-версии нет ключей Web Push.',
    missingAndroid && 'Для RuStore не указаны ID проекта или сервисный токен.',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <EditorForm action={sendPushBroadcastAction} className="cm-split">
      <section className="panel">
        <div className="panel-heading">
          <h2>Новая рассылка</h2>
          <span className="cm-badge">
            <Send size={13} /> {preview ? 'Предпросмотр' : 'После подтверждения'}
          </span>
        </div>
        <div className="panel-body cm-stack">
          <label>
            Получатели
            <select
              name="audience"
              value={audience}
              required
              onChange={(e) => setAudience(e.target.value as PushAudience | '')}
            >
              <option value="">Выберите аудиторию</option>
              {(['all', 'native', 'web'] as const).map((id) => (
                <option
                  key={id}
                  value={id}
                  disabled={!preview && (!counts[id] || (id === 'web' && !webPushConfigured))}
                >
                  {audiences[id]} · {counts[id].toLocaleString('ru-RU')}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="cm-between">
              Заголовок <span className="cm-counter">{title.length} / 120</span>
            </span>
            <input
              name="title"
              required
              maxLength={120}
              placeholder="Изменение в расписании"
              autoComplete="off"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label>
            <span className="cm-between">
              Текст уведомления <span className="cm-counter">{body.length} / 500</span>
            </span>
            <textarea
              name="body"
              required
              maxLength={500}
              rows={4}
              placeholder="Что изменилось и зачем открыть приложение?"
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </label>
          <PushDestination data={data} setDestination={setDestination} />
          {!preview && warning && (
            <p className="cm-warning">
              <CircleAlert size={17} /> {warning} Часть подписчиков может пропустить сообщение.
            </p>
          )}
          {!preview && !counts.all && (
            <p className="cm-note">Рассылку можно будет отправить, когда появятся активные подписки.</p>
          )}
          <div className="cm-actions">
            <ConfirmSubmit
              variant="primary"
              title="Отправить уведомление?"
              confirm="Отправить сейчас"
              disabled={
                preview ||
                !count ||
                !title.trim() ||
                !body.trim() ||
                !destination ||
                (!webPushConfigured && !native)
              }
              detail={
                <>
                  <strong>{title.trim()}</strong>
                  <p>{body.trim()}</p>
                  <p>
                    {audience && audiences[audience]} · подписок {count.toLocaleString('ru-RU')}
                  </p>
                  <p>Переход на экран «{destination}».</p>
                  {warning && <p className="cm-warning">{warning}</p>}
                  <b>После отправки отменить рассылку нельзя.</b>
                </>
              }
            >
              <Send size={16} /> Отправить уведомление
            </ConfirmSubmit>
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
              {audience === 'web' ? <Monitor size={16} /> : <Smartphone size={16} />}{' '}
              {audience === 'web' ? 'Браузер' : 'Смартфон'}
            </div>
            <div className="cm-message">
              <div className="cm-meta">
                <Bell size={15} /> Улетай <span>сейчас</span>
              </div>
              <strong>{title.trim() || 'Заголовок уведомления'}</strong>
              <p>{body.trim() || 'Здесь появится ваше сообщение'}</p>
            </div>
          </div>
          <dl className="cm-details">
            <div>
              <dt>Подписок</dt>
              <dd>{audience ? count.toLocaleString('ru-RU') : 'Не выбраны'}</dd>
            </div>
            <div>
              <dt>Переход</dt>
              <dd>{destination || 'Укажите экран'}</dd>
            </div>
          </dl>
          <div className="cm-divider">
            <h3>Настройки каналов</h3>
            <dl className="cm-details">
              {[
                ['RuStore', rustoreConfigured],
                ['Web Push', webPushConfigured],
              ].map(([name, configured]) => (
                <div key={String(name)}>
                  <dt>{name}</dt>
                  <dd>
                    <span className="cm-badge" data-tone={configured ? 'green' : 'amber'}>
                      {configured ? <CircleCheck size={13} /> : <CircleAlert size={13} />}
                      {configured ? 'Ключи указаны' : 'Нужна настройка'}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </aside>
    </EditorForm>
  );
}

function BroadcastHistory({ history }: Pick<Props, 'history'>) {
  const [failures, setFailures] = useState(false);
  const hasError = (row: PushBroadcastHistoryItem) =>
    row.nativeFailed + row.webFailed > 0 || row.errors.length > 0;
  const failed = history.filter(hasError);
  const items = failures ? failed : history;
  return (
    <section className="panel" id="push-history">
      <div className="panel-heading">
        <div>
          <h2>История рассылок</h2>
          <p>
            Последние 20 отправок по местному времени (UTC+4). Фактическая доставка на устройство не
            отслеживается.
          </p>
        </div>
        <div className="cm-segments">
          <button type="button" aria-pressed={!failures} onClick={() => setFailures(false)}>
            Все · {history.length}
          </button>
          <button type="button" aria-pressed={failures} onClick={() => setFailures(true)}>
            С ошибками · {failed.length}
          </button>
        </div>
      </div>
      {!items.length && <EmptyInbox title={failures ? 'Ошибок отправки нет' : 'Рассылок пока нет'} />}
      {items.map((item) => (
        <details className="cm-history" key={item.id}>
          <summary>
            <span>
              <strong>{item.title}</strong>
              <span className="cm-note">
                {formatDate.format(new Date(item.createdAt))} · {audiences[item.audience]}
              </span>
            </span>
            <span className="cm-badge" data-tone={hasError(item) ? 'amber' : 'green'}>
              {hasError(item) ? 'С ошибками' : 'Без ошибок'} · принято{' '}
              {item.nativeAccepted + item.webSent}
            </span>
            <ChevronDown size={17} />
          </summary>
          <div className="cm-history-body">
            <p className="cm-text">{item.body}</p>
            <code>{item.targetPath}</code>
            <div className="cm-meta">
              {item.audience !== 'web' && (
                <span>
                  Приложения · принято {item.nativeAccepted} · ошибок {item.nativeFailed}
                </span>
              )}
              {item.audience !== 'native' && (
                <span>
                  Веб · отправлено {item.webSent} · ошибок {item.webFailed}
                </span>
              )}
            </div>
            {!!item.errors.length && <p className="cm-warning">{item.errors.join(' · ')}</p>}
          </div>
        </details>
      ))}
    </section>
  );
}

export function PushEditor(props: Props) {
  const { stats, history, resultMessage } = props;
  const total = stats.ios + stats.android + stats.web;
  function part(n: number) {
    return {
      fraction: total ? n / total : 0,
      hint: total ? Math.round((100 * n) / total) + '% подписок' : 'Нет подписок',
    };
  }
  return (
    <div className="cm-space">
      {props.preview && (
        <div className="cm-info" role="status">
          <CircleAlert size={17} /> Режим предпросмотра. Отправка уведомлений подписчикам отключена.
        </div>
      )}
      {resultMessage && (
        <AdminNotice
          tone={
            history[0]?.errors.length || history[0]?.nativeFailed || history[0]?.webFailed
              ? 'error'
              : 'success'
          }
        >
          {resultMessage}
        </AdminNotice>
      )}
      <Metrics
        items={[
          {
            label: 'Активные подписки',
            value: total,
            Icon: Users,
            hint: (
              <a href="#push-history">
                <History size={13} /> История рассылок
              </a>
            ),
          },
          {
            label: 'Android',
            value: stats.android,
            Icon: Smartphone,
            tone: 'green',
            ...part(stats.android),
          },
          { label: 'iOS', value: stats.ios, Icon: TabletSmartphone, tone: 'violet', ...part(stats.ios) },
          { label: 'Веб-версия', value: stats.web, Icon: Globe2, tone: 'amber', ...part(stats.web) },
        ]}
      />
      <Compose {...props} key={history[0]?.id ?? 'new'} />
      <BroadcastHistory history={history} />
    </div>
  );
}
