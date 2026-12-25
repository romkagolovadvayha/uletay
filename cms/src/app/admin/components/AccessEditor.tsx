import { ChevronDown, KeyRound, ShieldCheck, ShieldOff, UserPlus, Users } from 'lucide-react';
import { grantVkAccessAction, revokeVkAccessAction } from '../auth-actions';
import { listAdmins, type AdminUser } from '@/lib/admin-access';
import { vkAuthConfigured } from '@/lib/vk-auth';
import { ConfirmSubmit } from './ConfirmSubmit';

function Member({ user }: { user: AdminUser }) {
  return (
    <li className="cm-entry">
      <span className="cm-avatar" aria-hidden>
        {user.displayName.slice(0, 1).toUpperCase()}
      </span>
      <div className="cm-entry-copy">
        <div className="cm-meta">
          <strong>{user.displayName}</strong>
          {user.role === 'owner' ? (
            <span className="cm-badge">
              <ShieldCheck size={13} /> Владелец
            </span>
          ) : (
            <span className="cm-badge" data-tone={user.active ? 'green' : 'red'}>
              {user.active ? 'Администратор' : 'Доступ отозван'}
            </span>
          )}
        </div>
        <span className="cm-note">{user.vkId ? 'VK ID ' + user.vkId : 'Логин ' + user.username}</span>
      </div>
      {user.role === 'admin' && user.vkId && (
        <div className="cm-actions">
          {user.active ? (
            <form action={revokeVkAccessAction}>
              <input type="hidden" name="userId" value={user.id} />
              <ConfirmSubmit
                title="Отозвать доступ?"
                confirm="Отозвать доступ"
                detail={
                  'Участник «' +
                  user.displayName +
                  '» потеряет доступ к админке. Все его сеансы завершатся сразу.'
                }
              >
                <ShieldOff size={15} /> Отозвать доступ
              </ConfirmSubmit>
            </form>
          ) : (
            <form action={grantVkAccessAction}>
              <input type="hidden" name="displayName" value={user.displayName} />
              <input type="hidden" name="vkId" value={user.vkId} />
              <ConfirmSubmit
                variant="primary"
                title="Вернуть доступ?"
                confirm="Вернуть доступ"
                detail={
                  'Участник «' +
                  user.displayName +
                  '» снова сможет редактировать данные и отправлять уведомления.'
                }
              >
                <KeyRound size={15} /> Вернуть доступ
              </ConfirmSubmit>
            </form>
          )}
        </div>
      )}
    </li>
  );
}

export async function AccessEditor() {
  const users = await listAdmins();
  const active = users.filter((user) => user.active);
  const revoked = users.filter((user) => !user.active);
  const configured = vkAuthConfigured();
  return (
    <div className="cm-space">
      <div className="cm-split">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Команда</h2>
              <p>Управлять составом команды может только владелец.</p>
            </div>
            <span className="cm-badge">
              <Users size={14} /> Активных · {active.length}
            </span>
          </div>
          <ul className="cm-members">
            {active.map((user) => (
              <Member key={user.id} user={user} />
            ))}
          </ul>
          {revoked.length > 0 && (
            <details className="cm-history">
              <summary>
                <span>Доступ отозван · {revoked.length}</span>
                <ChevronDown size={16} />
              </summary>
              <ul className="cm-members">
                {revoked.map((user) => (
                  <Member key={user.id} user={user} />
                ))}
              </ul>
            </details>
          )}
        </section>
        <section className="panel">
          <div className="panel-heading">
            <h2>Добавить участника</h2>
            <span className="cm-badge" data-tone={configured ? 'green' : 'amber'}>
              VK ID · {configured ? 'Подключён' : 'Не настроен'}
            </span>
          </div>
          <form action={grantVkAccessAction} className="panel-body cm-stack">
            {!configured && (
              <p className="cm-warning">
                Для входа через VK нужны VK_APP_ID и VK_REDIRECT_URI в настройках сервера.
              </p>
            )}
            <label>
              VK ID
              <input
                name="vkId"
                inputMode="numeric"
                pattern="[1-9][0-9]{0,19}"
                maxLength={20}
                placeholder="123456789"
                required
                autoComplete="off"
              />
              <span className="cm-note">Только цифры из адреса vk.com/id123456789.</span>
            </label>
            <label>
              Имя в команде
              <input name="displayName" maxLength={120} placeholder="Имя и фамилия" autoComplete="off" />
            </label>
            <div className="cm-info">
              <ShieldCheck size={17} /> Администратор сможет менять программу, модерировать публикации и
              отправлять уведомления.
            </div>
            <ConfirmSubmit
              showMember
              variant="primary"
              title="Предоставить доступ?"
              confirm="Добавить администратора"
              detail="Проверьте VK ID участника. После входа он получит права администратора. У существующего участника обновится имя."
            >
              <UserPlus size={16} /> Предоставить доступ
            </ConfirmSubmit>
          </form>
        </section>
      </div>
    </div>
  );
}
