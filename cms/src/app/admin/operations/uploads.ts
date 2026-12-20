import { redirect } from 'next/navigation';
import { getAppData } from '@/lib/app-data';
import type { ImagePreset } from '@/lib/image-presets';
import { saveUploadedImage } from '@/lib/upload';
import type { AdminTab } from '@/types';
import { uploadErrorMessage, saveAdminSnapshot } from './snapshot';

function presetForUploadTarget(target: string): ImagePreset {
  if (target === 'festival_hero') {
    return 'hero';
  }
  if (target === 'festival_logo') {
    return 'logo';
  }
  if (target === 'foodcourt') {
    return 'thumb';
  }
  if (target === 'headliner') {
    return 'artist';
  }
  if (target === 'autograph') {
    return 'hero';
  }
  return 'artist';
}

export async function uploadImage(formData: FormData) {
  const data = await getAppData();
  const target = String(formData.get('target') ?? '');
  const id = String(formData.get('id') ?? '');
  const file = formData.get('file');
  const tab: AdminTab =
    target === 'festival_hero' || target === 'festival_logo'
      ? 'festival'
      : target === 'schedule'
        ? 'schedule'
        : target === 'autograph'
          ? 'autographs'
          : target === 'headliner'
            ? 'headliners'
            : 'foodcourt';

  if (!(file instanceof File)) {
    redirect('/admin?tab=' + tab + '&error=' + encodeURIComponent('Файл не выбран'));
  }

  let url: string;
  try {
    url = await saveUploadedImage(file, 'images', presetForUploadTarget(target));
  } catch (error) {
    redirect('/admin?tab=' + tab + '&error=' + encodeURIComponent(uploadErrorMessage(error)));
  }

  if (target === 'festival_hero') {
    data.festival.heroImageUrl = url;
  } else if (target === 'festival_logo') {
    data.festival.logoImageUrl = url;
  } else if (target === 'schedule' && id) {
    data.schedule = data.schedule.map((item) =>
      item.id === id ? { ...item, imageUrl: url } : item,
    );
  } else if (target === 'autograph' && id) {
    data.autographs = data.autographs.map((item) =>
      item.id === id ? { ...item, imageUrl: url } : item,
    );
  } else if (target === 'foodcourt' && id) {
    data.foodcourt = data.foodcourt.map((item) =>
      item.id === id ? { ...item, imageUrl: url } : item,
    );
  } else if (target === 'headliner' && id) {
    data.headliners = data.headliners.map((item) =>
      item.id === id ? { ...item, imageUrl: url } : item,
    );
  }

  await saveAdminSnapshot(data, formData);
  redirect(`/admin?tab=${tab}&ok=1`);
}
