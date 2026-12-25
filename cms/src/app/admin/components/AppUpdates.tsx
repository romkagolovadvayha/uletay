import Link from 'next/link';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { BellOff, Play, Smartphone, Store } from 'lucide-react';
import { APP_STORE_IDS, isAppStore } from '../../../../../shared/app-engagement';
import { adminHref, canOpenAdminTab } from '@/lib/admin-navigation';
import { getUpdatePolicy, parsePolicyForm, saveUpdatePolicy, storeNames } from '@/lib/app-updates';
import { getCurrentAdmin } from '@/lib/session';
import { EditorForm } from './EditorForm';
import { UpdatePolicyFields } from './UpdateMinimum';
import { ConfirmSubmit } from './ConfirmSubmit';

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
  redirect(
    adminHref('app-updates', {
      store: change.store,
      ...(saved
        ? { ok: '1' }
        : { error: 'Настройки уже изменились. Проверьте актуальные версии перед сохранением.' }),
    }),
  );
}

const icons = { play: Play, rustore: Store, ios: Smartphone };

export async function AppUpdates({ store }: { store?: string }) {
  const policies = await Promise.all(APP_STORE_IDS.map(getUpdatePolicy));
  const selected = policies.find((entry) => entry.store === store) ?? policies[0];
  const identity = (
    <>
      <input type="hidden" name="store" value={selected.store} />
      <input type="hidden" name="revision" value={selected.revision} />
    </>
  );
  const name = storeNames[selected.store];
  return (
    <div className="cm-space">
      <nav className="cm-stores" aria-label="Магазин приложения">
        {policies.map(({ store: id, policy }) => {
          const Icon = icons[id];
          return (
            <Link
              key={id}
              aria-current={id === selected.store ? 'page' : undefined}
              href={adminHref('app-updates', { store: id })}
            >
              <span className="cm-icon">
                <Icon size={20} />
              </span>
              <span>
                <strong>{storeNames[id]}</strong>
                <span className="cm-note">
                  {policy.latestVersion || 'Напоминание выключено'}
                  {policy.latestBuild && ' · сборка ' + policy.latestBuild}
                </span>
                {policy.minimumVersion && (
                  <span className="cm-badge" data-tone="amber">
                    Минимум {policy.minimumVersion}
                  </span>
                )}
              </span>
            </Link>
          );
        })}
      </nav>
      <EditorForm
        action={changePolicy}
        className="cm-split"
        key={selected.store + '-' + selected.revision}
      >
        {identity}
        <UpdatePolicyFields storeName={name} policy={selected.policy} />
      </EditorForm>
      {selected.policy.latestVersion && (
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Отключить напоминание</h2>
              <p>В {name} также снимется ограничение для старых версий.</p>
            </div>
            <form action={changePolicy}>
              {identity}
              <input type="hidden" name="disable" value="1" />
              <ConfirmSubmit
                variant="secondary"
                title={'Сбросить настройки ' + name + '?'}
                confirm="Отключить"
                detail="Сохранённые версии и сообщение будут очищены, а блокировка старых версий снята. Изменения в форме выше не сохранятся."
              >
                <BellOff size={16} /> Отключить
              </ConfirmSubmit>
            </form>
          </div>
        </section>
      )}
    </div>
  );
}
