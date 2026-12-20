import { redirect } from 'next/navigation';
import { buildAutographId, buildScheduleId, uniqueId } from '@/lib/admin-ids';
import { getAppData } from '@/lib/app-data';
import { capPerformanceEndTime } from '@/lib/schedule-time';
import type { AppData, AutographSession, SchedulePerformance, StageId } from '@/types';
import { adminSaveRedirect } from '@/lib/admin-navigation';
import { saveAdminSnapshot } from './snapshot';

function resolveHeadlinerArtist(data: AppData, headlinerId: string): string {
  const headliner = data.headliners.find((item) => item.id === headlinerId);
  if (!headliner) {
    throw new Error('Хэдлайнер не найден');
  }
  return headliner.name;
}

export async function upsertSchedule(formData: FormData) {
  const data = await getAppData();
  const isNew = formData.get('isNew') === '1';
  const existingId = String(formData.get('id') ?? '').trim();

  const stageId = String(formData.get('stageId') ?? '').trim() as StageId;
  const date = String(formData.get('date') ?? '').trim();
  const startTime = String(formData.get('startTime') ?? '').trim();
  const rawEndTime = String(formData.get('endTime') ?? '').trim();
  const headlinerId = String(formData.get('headlinerId') ?? '').trim();
  const isCompetition = formData.get('isCompetition') === '1';

  if (!stageId || !date || !startTime || !rawEndTime || !headlinerId) {
    redirect('/admin?tab=schedule&error=' + encodeURIComponent('Заполните все обязательные поля'));
  }

  let artist: string;
  try {
    artist = resolveHeadlinerArtist(data, headlinerId);
  } catch {
    redirect('/admin?tab=schedule&error=' + encodeURIComponent('Выберите артиста из списка хэдлайнеров'));
  }

  const endTime = capPerformanceEndTime(startTime, rawEndTime);

  const ids = new Set(data.schedule.map((item) => item.id));
  const id = isNew
    ? uniqueId(buildScheduleId(stageId, date, startTime, artist), ids)
    : existingId;

  const item: SchedulePerformance = {
    id,
    stageId,
    date,
    startTime,
    endTime,
    headlinerId,
    artist,
    ...(isCompetition ? { isCompetition: true } : {}),
  };

  if (isNew) {
    data.schedule.push(item);
  } else {
    const index = data.schedule.findIndex((row) => row.id === existingId);
    if (index === -1) {
      redirect('/admin?tab=schedule&error=' + encodeURIComponent('Запись не найдена'));
    }
    data.schedule[index] = item;
  }

  await saveAdminSnapshot(data, formData);
  redirect(adminSaveRedirect('schedule', String(formData.get('_returnTo') ?? '')));
}

export async function deleteSchedule(formData: FormData) {
  const data = await getAppData();
  const id = String(formData.get('id') ?? '').trim();
  data.schedule = data.schedule.filter((item) => item.id !== id);
  await saveAdminSnapshot(data, formData);
  redirect(adminSaveRedirect('schedule', String(formData.get('_returnTo') ?? '')));
}

export async function upsertAutograph(formData: FormData) {
  const data = await getAppData();
  const isNew = formData.get('isNew') === '1';
  const existingId = String(formData.get('id') ?? '').trim();

  const stageId = String(formData.get('stageId') ?? '').trim() as StageId;
  const date = String(formData.get('date') ?? '').trim();
  const startTime = String(formData.get('startTime') ?? '').trim();
  const endTime = String(formData.get('endTime') ?? '').trim();
  const headlinerId = String(formData.get('headlinerId') ?? '').trim();
  const location = String(formData.get('location') ?? '').trim();

  if (!stageId || !date || !startTime || !endTime || !headlinerId) {
    redirect('/admin?tab=autographs&error=' + encodeURIComponent('Заполните все обязательные поля'));
  }

  let artist: string;
  try {
    artist = resolveHeadlinerArtist(data, headlinerId);
  } catch {
    redirect('/admin?tab=autographs&error=' + encodeURIComponent('Выберите артиста из списка хэдлайнеров'));
  }

  const ids = new Set(data.autographs.map((item) => item.id));
  const id = isNew
    ? uniqueId(buildAutographId(stageId, date, startTime, artist), ids)
    : existingId;

  const item: AutographSession = {
    id,
    stageId,
    date,
    startTime,
    endTime,
    headlinerId,
    artist,
    ...(location ? { location } : {}),
  };

  if (isNew) {
    data.autographs.push(item);
  } else {
    const index = data.autographs.findIndex((row) => row.id === existingId);
    if (index === -1) {
      redirect('/admin?tab=autographs&error=' + encodeURIComponent('Запись не найдена'));
    }
    data.autographs[index] = item;
  }

  await saveAdminSnapshot(data, formData);
  redirect(adminSaveRedirect('autographs', String(formData.get('_returnTo') ?? '')));
}

export async function deleteAutograph(formData: FormData) {
  const data = await getAppData();
  const id = String(formData.get('id') ?? '').trim();
  data.autographs = data.autographs.filter((item) => item.id !== id);
  await saveAdminSnapshot(data, formData);
  redirect(adminSaveRedirect('autographs', String(formData.get('_returnTo') ?? '')));
}
