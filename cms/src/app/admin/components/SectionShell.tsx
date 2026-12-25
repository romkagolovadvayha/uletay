import { cache, type ReactNode } from 'react';
import { redirect } from 'next/navigation';
import type { RowDataPacket } from 'mysql2';
import { getPool } from '@/lib/db';
import type { AppData } from '@/types';
import { getCurrentAdmin } from '@/lib/session';
import { visibleMessage } from '@/lib/chat-visibility';
import type { AdminUser } from '@/lib/admin-access';
import { buildAdminSearch, type SectionKey, canOpenAdminTab } from '@/lib/admin-navigation';
import { loadAdminData } from '../actions';
import { logoutAction } from '../auth-actions';
import { AdminShell } from './AdminShell';

const moderationCounts = cache(async () => {
  const [rows] = await getPool().query<RowDataPacket[]>(`SELECT
    (SELECT COUNT(*) FROM app_feedback WHERE handled_at IS NULL) AS feedback,
    (SELECT COUNT(DISTINCT m.id) FROM chat_reports r JOIN chat_messages m ON r.message_id=m.id
      JOIN chat_users u ON u.id=m.user_id WHERE m.deleted_at IS NULL AND ${visibleMessage}) AS chat,
    (SELECT COUNT(DISTINCT f.id) FROM foodcourt_review_reports p JOIN foodcourt_reviews f ON p.review_id=f.id
      JOIN chat_users a ON a.id=f.user_id WHERE f.deleted_at IS NULL AND a.is_active=TRUE) AS food`);
  return {
    'app-feedback': Number(rows[0].feedback),
    chat: Number(rows[0].chat),
    'food-reviews': Number(rows[0].food),
  };
});

export async function SectionShell({
  activeTab,
  children,
  admin: knownAdmin,
  data: knownData,
  edit,
}: {
  activeTab: SectionKey;
  children: ReactNode;
  admin?: AdminUser;
  data?: AppData;
  edit?: string;
}) {
  const admin = knownAdmin ?? (await getCurrentAdmin());
  if (!admin) redirect('/admin/login');
  if (!canOpenAdminTab(activeTab, admin.role)) redirect('/admin');
  const [data, queues] = await Promise.all([
    knownData ?? loadAdminData(),
    moderationCounts().catch((error) => {
      console.error(
        'Admin moderation counters unavailable',
        error instanceof Error ? error.name : 'error',
      );
      return null;
    }),
  ]);
  return (
    <AdminShell
      activeTab={activeTab}
      admin={{ displayName: admin.displayName, role: admin.role }}
      searchItems={buildAdminSearch(data, admin.role)}
      logoutAction={logoutAction}
      festival={data.festival}
      queues={queues}
      edit={edit}
      preview={process.env.ADMIN_PREVIEW === '1'}
    >
      {children}
    </AdminShell>
  );
}
