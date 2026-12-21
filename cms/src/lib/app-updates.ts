import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import {
  isAppStore,
  parseUpdatePolicy,
  type AppStore,
  type UpdatePolicy,
} from '../../../shared/app-engagement';
import { getPool } from './db';

export const storeNames: Record<AppStore, string> = {
  play: 'Google Play',
  rustore: 'RuStore',
  ios: 'App Store',
};

const disabled: UpdatePolicy = { latestVersion: null, latestBuild: null, minimumVersion: null, message: '' };

export async function getUpdatePolicy(store: AppStore) {
  const [rows] = await getPool().execute<RowDataPacket[]>(
    `SELECT latest_version AS latestVersion, latest_build AS latestBuild,
       minimum_version AS minimumVersion, message, revision
     FROM app_update_policies WHERE store=?`,
    [store],
  );
  const row = rows[0];
  return {
    store,
    policy: parseUpdatePolicy(row) ?? disabled,
    revision: row?.revision ?? 0,
  };
}

type Change = { store: AppStore; policy: UpdatePolicy; revision: number };

export function parsePolicyForm(form: FormData): Change | string {
  const store = form.get('store');
  const revision = form.get('revision');
  if (!isAppStore(store) || typeof revision !== 'string' || !/^(0|[1-9]\d{0,9})$/.test(revision)) {
    return 'Обновите страницу и попробуйте снова.';
  }
  const target = { store, revision: Number(revision) };
  if (form.get('disable') === '1') return { ...target, policy: disabled };
  const latest = form.get('latestVersion');
  const build = form.get('latestBuild') ?? '';
  const minimum = form.get('minimumVersion');
  if (typeof latest !== 'string' || !latest.trim() || typeof minimum !== 'string' || typeof build !== 'string') {
    return 'Укажите опубликованную версию приложения.';
  }
  if (build && (!/^[1-9]\d{0,9}$/.test(build) || Number(build) > 2100000000)) {
    return 'Номер сборки должен быть целым числом от 1 до 2 100 000 000.';
  }
  const policy = parseUpdatePolicy({
    latestVersion: latest.trim(),
    latestBuild: build ? Number(build) : null,
    minimumVersion: minimum.trim() || null,
    message: form.get('message'),
  });
  if (!policy) {
    return 'Проверьте текст и версии. Указывайте версии в формате 1.2.3. Минимальная версия не может быть выше опубликованной.';
  }
  if (form.get('published') !== 'yes') return 'Подтвердите, что обновление доступно всем в выбранном магазине.';
  if (policy.minimumVersion && form.get('confirmMinimum') !== 'yes') {
    return 'Подтвердите блокировку старых версий или очистите поле минимальной версии.';
  }
  return { ...target, policy };
}

// A stale tab must not re-enable an update that another owner has withdrawn.
export async function saveUpdatePolicy({ store, revision, policy }: Change): Promise<boolean> {
  const args = [policy.latestVersion, policy.latestBuild ?? null, policy.minimumVersion, policy.message, store];
  if (revision === 0) {
    try {
      await getPool().execute(
        `INSERT INTO app_update_policies (latest_version, latest_build, minimum_version, message, store)
         VALUES (?, ?, ?, ?, ?)`,
        args,
      );
      return true;
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ER_DUP_ENTRY') return false;
      throw error;
    }
  }
  const [result] = await getPool().execute<ResultSetHeader>(
    `UPDATE app_update_policies
     SET latest_version=?, latest_build=?, minimum_version=?, message=?, revision=revision+1
     WHERE store=? AND revision=?`,
    [...args, revision],
  );
  return result.affectedRows === 1;
}
