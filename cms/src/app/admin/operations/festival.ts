import { redirect } from 'next/navigation';
import { getAppData } from '@/lib/app-data';
import type { AppData } from '@/types';
import { optionalImageUrl, uploadErrorMessage, saveAdminSnapshot } from './snapshot';

export async function saveFestival(formData: FormData) {
  const data = await getAppData();

  let heroImageUrl: string | undefined;
  let logoImageUrl: string | undefined;
  try {
    [heroImageUrl, logoImageUrl] = await Promise.all([
      optionalImageUrl(
        formData,
        data.festival.heroImageUrl,
        'hero',
        'heroFile',
        'heroImageUrl',
        'removeHeroImage',
      ),
      optionalImageUrl(
        formData,
        data.festival.logoImageUrl,
        'logo',
        'logoFile',
        'logoImageUrl',
        'removeLogoImage',
      ),
    ]);
  } catch (error) {
    redirect('/admin?tab=festival&error=' + encodeURIComponent(uploadErrorMessage(error)));
  }

  data.festival = {
    ...data.festival,
    name: String(formData.get('name') ?? '').trim(),
    year: Number(formData.get('year') ?? 2026),
    startDate: String(formData.get('startDate') ?? '').trim(),
    endDate: String(formData.get('endDate') ?? '').trim(),
    location: String(formData.get('location') ?? '').trim(),
    locationShort: String(formData.get('locationShort') ?? '').trim(),
    ageRating: String(formData.get('ageRating') ?? '').trim(),
    ...(heroImageUrl ? { heroImageUrl } : { heroImageUrl: undefined }),
    ...(logoImageUrl ? { logoImageUrl } : { logoImageUrl: undefined }),
  };

  await saveAdminSnapshot(data, formData);
  redirect('/admin?tab=festival&ok=1');
}

export async function saveStages(formData: FormData) {
  const data = await getAppData();
  const ids = formData.getAll('stage_id').map(String);
  const names = formData.getAll('stage_name').map(String);
  const shorts = formData.getAll('stage_short').map(String);
  const colors = formData.getAll('stage_color').map(String);

  data.stages = ids.map((id, index) => ({
    id: id.trim() as AppData['stages'][number]['id'],
    name: (names[index] ?? '').trim(),
    shortName: (shorts[index] ?? '').trim(),
    color: (colors[index] ?? '#FFFFFF').trim(),
  }));

  await saveAdminSnapshot(data, formData);
  redirect('/admin?tab=stages&ok=1');
}
