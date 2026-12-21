import Link from 'next/link';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { APP_STORE_IDS, isAppStore, UPDATE_MESSAGE_MAX_LENGTH } from '../../../../../shared/app-engagement';
import { adminHref, canOpenAdminTab } from '@/lib/admin-navigation';
import { getUpdatePolicy, parsePolicyForm, saveUpdatePolicy, storeNames } from '@/lib/app-updates';
import { getCurrentAdmin } from '@/lib/session';
import { EditorForm, SubmitButton } from './EditorForm';
import { UpdateMinimum } from './UpdateMinimum';

async function changePolicy(form: FormData) {
  'use server';
  const admin = await getCurrentAdmin();
  if (!admin || !canOpenAdminTab('app-updates', admin.role)) redirect('/admin');
  const store = form.get('store');
  const change = parsePolicyForm(form);
  if (typeof change === 'string') {
    redirect(adminHref('app-updates', { store: isAppStore(store) ? store : undefined, error: change }));
  }
  const saved = await saveUpdatePolicy(change);
  revalidatePath('/admin');
  redirect(adminHref('app-updates', {
    store: change.store,
    ...(saved ? { ok: '1' } : { error: 'Настройки уже изменились. Проверьте актуальные версии перед сохранением.' }),
  }));
}

export async function AppUpdates({ store }: { store?: string }) {
  const policies = await Promise.all(APP_STORE_IDS.map(getUpdatePolicy));
  const selected = policies.find((entry) => entry.store === store) ?? policies[0];
  const { latestVersion, minimumVersion, latestBuild, message } = selected.policy;
  const identity = (
    <>
      <input type="hidden" name="store" value={selected.store} />
      <input type="hidden" name="revision" value={selected.revision} />
    </>
  );
  return (
    <div className="admin-form">
      <nav className="app-update-stores" aria-label="Магазин приложения">
        {policies.map(({ store: id, policy }) => (
          <Link key={id} aria-current={id === selected.store ? 'page' : undefined} href={adminHref('app-updates', { store: id })}>
            <strong>{storeNames[id]}</strong>
            <span>{policy.latestVersion || 'Подсказки выключены'}{policy.latestBuild && ` · сборка ${policy.latestBuild}`}</span>
            {policy.minimumVersion && <span className="app-new">Минимум {policy.minimumVersion}</span>}
          </Link>
        ))}
      </nav>
      <section className="panel" key={selected.store + '-' + selected.revision}>
        <div className="panel-heading">
          <div>
            <h2>{storeNames[selected.store]}</h2>
            <p>Включайте напоминание только после завершения проверки и поэтапной публикации в этом магазине.</p>
          </div>
          {latestVersion && (
            <form action={changePolicy}>
              {identity}
              <input type="hidden" name="disable" value="1" />
              <SubmitButton className="btn-secondary">Отключить напоминание и блокировку</SubmitButton>
            </form>
          )}
        </div>
        <EditorForm action={changePolicy} className="panel-body app-update-form">
          {identity}
          <div className="grid">
            <label>Опубликованная версия
              <input name="latestVersion" required maxLength={20} defaultValue={latestVersion ?? ''} placeholder="1.2.3" />
            </label>
            <label>Номер сборки
              <input name="latestBuild" type="number" min={1} max={2100000000} step={1} defaultValue={latestBuild ?? ''} />
              <small>Укажите для сравнения сборок с одинаковой версией.</small>
            </label>
          </div>
          <label>Сообщение пользователям
            <textarea name="message" defaultValue={message} rows={3} maxLength={UPDATE_MESSAGE_MAX_LENGTH}
              placeholder="Что изменилось в этой версии?" />
            <small>До {UPDATE_MESSAGE_MAX_LENGTH} символов. Пустое поле оставит стандартный текст.</small>
          </label>
          <UpdateMinimum initial={minimumVersion} />
          <label className="app-update-confirm">
            <input name="published" type="checkbox" value="yes" required />
            Обновление доступно всем пользователям {storeNames[selected.store]}.
          </label>
          <div>
            <SubmitButton>Сохранить для {storeNames[selected.store]}</SubmitButton>
          </div>
        </EditorForm>
      </section>
    </div>
  );
}
