import type { AppData } from '@/types';
import { buildOverview } from '@/lib/admin-overview';
import { OverviewDashboard } from './OverviewDashboard';

export function AdminOverview({ data }: { data: AppData }) {
  return <OverviewDashboard model={buildOverview(data)} />;
}
