import { normalizeManualArtistGenres } from '../../../../../shared/music-genres';
import { redirect } from 'next/navigation';
import { uniqueId } from '@/lib/admin-ids';
import { AppDataConflictError, AppDataValidationError, getAppData } from '@/lib/app-data';
import { buildHeadlinerId, collectHeadlinerYears } from '@/lib/headliners';
import { applyBidirectionalHeadlinerLinks, parseAlternateNamesInput, parseLinkedHeadlinerIds } from '@/lib/headliner-groups';
import type { Headliner } from '@/types';
import { adminSaveRedirect } from '@/lib/admin-navigation';
import { isVkMusicUrl } from '../../../../../shared/vk-headliners';
import { saveArtistAndAnnounce } from '@/lib/artist-announcement';
import { optionalImageUrl, uploadErrorMessage, saveAdminSnapshot } from './snapshot';

function parseYearsInput(raw: string): number[] {
  return [...new Set(
    raw
      .split(/[,;\s]+/)
      .map((part) => Number(part.trim()))
      .filter((year) => Number.isInteger(year) && year >= 2000 && year <= 2100),
  )].sort((a, b) => b - a);
}

export async function upsertHeadliner(formData: FormData, adminId: number) {
  const data = await getAppData();
  const isNew = formData.get('isNew') === '1';
  const existingId = String(formData.get('id') ?? '').trim();
  const existing = data.headliners.find((item) => item.id === existingId);

  const name = String(formData.get('name') ?? '').trim();
  const description = String(formData.get('description') ?? '').trim() || name;
  const imageTint = String(formData.get('imageTint') ?? '#4A1C1C').trim();
  const manualYears = parseYearsInput(String(formData.get('years') ?? ''));
  const alternateNames = parseAlternateNamesInput(String(formData.get('alternateNames') ?? ''));
  const linkedHeadlinerIds = parseLinkedHeadlinerIds(formData);
  const genres = formData.has('genresPresent') ? normalizeManualArtistGenres(formData.getAll('genres')) : normalizeManualArtistGenres(existing?.genres);
  const vkSubtitle = String(formData.get('vkSubtitle') ?? existing?.vkSubtitle ?? '').trim();
  const vkMusicUrl = String(formData.get('vkMusicUrl') ?? existing?.vkMusicUrl ?? '').trim();
  if (vkSubtitle.length > 70 || (vkMusicUrl && !isVkMusicUrl(vkMusicUrl))) {
    redirect('/admin?tab=headliners&error=' + encodeURIComponent('Подпись ВК: до 70 символов. Музыкальная ссылка: HTTPS-адрес артиста или плейлиста VK Музыки.'));
  }

  if (!name) {
    redirect('/admin?tab=headliners&error=' + encodeURIComponent('Укажите имя артиста'));
  }

  const ids = new Set(data.headliners.map((item) => item.id));
  const id = isNew ? uniqueId(buildHeadlinerId(name), ids) : existingId;

  let imageUrl: string | undefined;
  try {
    imageUrl = await optionalImageUrl(formData, existing?.imageUrl, 'artist');
  } catch (error) {
    redirect('/admin?tab=headliners&error=' + encodeURIComponent(uploadErrorMessage(error)));
  }

  const linkedYears = collectHeadlinerYears(id, data.schedule, data.autographs);
  const years = manualYears.length
    ? [...new Set([...manualYears, ...linkedYears])].sort((a, b) => b - a)
    : linkedYears;

  let item: Headliner = {
    id,
    name,
    description,
    imageTint,
    genres,
    years,
    ...(imageUrl ? { imageUrl } : {}),
    ...(alternateNames.length ? { alternateNames } : {}),
    ...(linkedHeadlinerIds.length ? { linkedHeadlinerIds } : {}),
    ...(vkSubtitle ? { vkSubtitle } : {}),
    ...(vkMusicUrl ? { vkMusicUrl } : {}),
  };

  if (isNew) {
    data.headliners.push(item);
  } else {
    const index = data.headliners.findIndex((row) => row.id === existingId);
    if (index === -1) {
      redirect('/admin?tab=headliners&error=' + encodeURIComponent('Запись не найдена'));
    }
    if (existing?.lastfm) {
      item = { ...item, lastfm: existing.lastfm };
    }
    if (existing?.musicStats) {
      item = { ...item, musicStats: existing.musicStats };
    }
    data.headliners[index] = item;
  }

  data.headliners = applyBidirectionalHeadlinerLinks(data.headliners, id, linkedHeadlinerIds);

  if (formData.get('_intent') === 'announce-artist') {
    data.revision = String(formData.get('_revision') ?? '');
    let announcement;
    try {
      announcement = await saveArtistAndAnnounce(data, id, adminId, existing?.years.includes(data.festival.year) ?? false);
    } catch (error) {
      const message = error instanceof AppDataConflictError || error instanceof AppDataValidationError
        ? error.message : 'Не удалось сохранить артиста. Уведомление не отправлено.';
      redirect('/admin?tab=headliners&error=' + encodeURIComponent(message));
    }
    const target = new URL(adminSaveRedirect('headliners', String(formData.get('_returnTo') ?? '')), 'https://admin.invalid');
    target.searchParams.delete('ok');
    target.searchParams.set('edit', id);
    target.searchParams.set('announcement', announcement.message);
    if (announcement.status === 'warning') target.searchParams.set('announcementWarning', '1');
    redirect(target.pathname + target.search);
  }

  await saveAdminSnapshot(data, formData);
  redirect(adminSaveRedirect('headliners', String(formData.get('_returnTo') ?? '')));
}

export async function deleteHeadliner(formData: FormData) {
  const data = await getAppData();
  const id = String(formData.get('id') ?? '').trim();

  const usedInSchedule = data.schedule.some((item) => item.headlinerId === id);
  const usedInAutographs = data.autographs.some((item) => item.headlinerId === id);
  if (usedInSchedule || usedInAutographs) {
    redirect(
      '/admin?tab=headliners&error=' +
        encodeURIComponent('Артист используется в расписании или автографах'),
    );
  }

  data.headliners = data.headliners.filter((item) => item.id !== id);
  await saveAdminSnapshot(data, formData);
  redirect(adminSaveRedirect('headliners', String(formData.get('_returnTo') ?? '')));
}
