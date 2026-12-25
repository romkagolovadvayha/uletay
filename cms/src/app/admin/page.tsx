import { AdminOverview } from './components/AdminOverview';
import { FestivalEditor, StagesEditor } from './components/FestivalEditors';
import { SectionShell } from './components/SectionShell';
import { canOpenAdminTab } from '@/lib/admin-navigation';
import { AppFeedback } from './components/AppFeedback';
import { AppUpdates } from './components/AppUpdates';
import { redirect } from 'next/navigation';
import { AdminNotice } from './components/AdminNotice';
import { AutographsEditor } from './components/AutographsEditor';
import { FoodcourtEditor } from './components/FoodcourtEditor';
import { HeadlinersEditor } from './components/HeadlinersEditor';
import { MapEditor } from './components/MapEditor';
import { ScheduleEditor } from './components/ScheduleEditor';
import { PushEditor } from './components/PushEditor';
import { loadAdminData, saveFestivalAction, saveStagesAction } from './actions';
import { getCurrentAdmin } from '@/lib/session';
import { AccessEditor } from './components/AccessEditor';
import type { AdminTab } from '@/types';
import { config } from '@/lib/config';
import { getPushBroadcastHistory, getPushStats } from '@/lib/push';
import { ContentRevisionProvider } from './components/ContentRevision';

const TABS: Record<AdminTab, string> = {
  overview: 'Обзор',
  festival: 'Фестиваль',
  stages: 'Сцены',
  schedule: 'Расписание',
  autographs: 'Автографы',
  headliners: 'Хэдлайнеры',
  foodcourt: 'Фудкорт',
  map: 'Карта',
  push: 'Push',
  'app-feedback': 'Отзывы о приложении',
  'app-updates': 'Обновления приложения',
  access: 'Доступы',
};

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string;
    store?: string;
    page?: string;
    status?: string;
    rating?: string;
    q?: string;
    year?: string;
    ok?: string;
    error?: string;
    edit?: string;
    stage?: string;
    date?: string;
    category?: string;
    pushResult?: string;
    announcement?: string;
    announcementWarning?: string;
  }>;
}) {
  const params = await searchParams;
  const tab = (typeof params.tab === 'string' ? params.tab : 'overview') as AdminTab;
  const activeTab = Object.hasOwn(TABS, tab) ? tab : 'overview';

  const admin = await getCurrentAdmin();
  if (!admin) redirect('/admin/login');
  if (!canOpenAdminTab(activeTab, admin.role)) redirect('/admin');
  const data = await loadAdminData();

  return (
    <ContentRevisionProvider key={data.revision} value={data.revision}>
      <SectionShell activeTab={activeTab} data={data} admin={admin} edit={params.edit}>
        {params.ok ? <AdminNotice tone="success">Изменения сохранены</AdminNotice> : null}
        {params.error ? <AdminNotice tone="error">{params.error}</AdminNotice> : null}
        {params.announcement ? (
          <AdminNotice tone={params.announcementWarning ? 'error' : 'success'}>
            {params.announcement}
          </AdminNotice>
        ) : null}
        {activeTab === 'overview' && <AdminOverview data={data} />}
        {activeTab === 'access' && <AccessEditor />}
        {activeTab === 'app-feedback' && <AppFeedback params={params} />}
        {activeTab === 'app-updates' && <AppUpdates store={params.store} />}

        {activeTab === 'festival' && <FestivalEditor data={data} action={saveFestivalAction} />}
        {activeTab === 'stages' && <StagesEditor data={data} action={saveStagesAction} />}

        {activeTab === 'schedule' ? (
          <ScheduleEditor
            items={data.schedule}
            stages={data.stages}
            festivalYear={data.festival.year}
            headliners={data.headliners}
            editId={params.edit}
            query={params.q}
            status={params.status}
            yearFilter={params.year}
            stageFilter={params.stage}
            dateFilter={params.date}
          />
        ) : null}

        {activeTab === 'autographs' ? (
          <AutographsEditor
            items={data.autographs}
            stages={data.stages}
            festivalYear={data.festival.year}
            headliners={data.headliners}
            editId={params.edit}
            query={params.q}
            status={params.status}
            yearFilter={params.year}
            stageFilter={params.stage}
            dateFilter={params.date}
          />
        ) : null}

        {activeTab === 'headliners' ? (
          <HeadlinersEditor
            festivalYear={data.festival.year}
            yearFilter={params.year && /^\d{4}$/.test(params.year) ? params.year : undefined}
            items={data.headliners}
            schedule={data.schedule}
            autographs={data.autographs}
            page={params.page}
            editId={params.edit}
            query={params.q}
            status={params.status}
          />
        ) : null}

        {activeTab === 'foodcourt' ? (
          <FoodcourtEditor
            items={data.foodcourt}
            page={params.page}
            editId={params.edit}
            query={params.q}
            status={params.status}
            categoryFilter={params.category}
          />
        ) : null}

        {activeTab === 'map' ? <MapEditor data={data} /> : null}

        {activeTab === 'push' ? (
          <PushEditor
            preview={process.env.ADMIN_PREVIEW === '1'}
            data={data}
            stats={await getPushStats()}
            history={await getPushBroadcastHistory()}
            resultMessage={params.pushResult}
            rustoreConfigured={Boolean(config.rustorePushProjectId && config.rustorePushServiceToken)}
            webPushConfigured={Boolean(config.vapidPublicKey && config.vapidPrivateKey)}
          />
        ) : null}
      </SectionShell>
    </ContentRevisionProvider>
  );
}
