import { redirect } from 'next/navigation';
import { buildFoodcourtId } from '@/lib/admin-ids';
import { getAppData } from '@/lib/app-data';
import type { FoodCourtCategory, FoodCourtVendor } from '@/types';
import { parseFoodcourtMenu } from '@/lib/foodcourt-menu-input';
import { adminSaveRedirect } from '@/lib/admin-navigation';
import { optionalImageUrl, uploadErrorMessage, saveAdminSnapshot } from './snapshot';

export async function upsertFoodcourt(formData: FormData) {
  const data = await getAppData();
  const isNew = formData.get('isNew') === '1';
  const existingId = String(formData.get('id') ?? '').trim();
  const existing = data.foodcourt.find((item) => item.id === existingId);

  const name = String(formData.get('name') ?? '').trim();
  const category = String(formData.get('category') ?? 'hot') as FoodCourtCategory;
  const description = String(formData.get('description') ?? '').trim();
  const location = String(formData.get('location') ?? '').trim();
  const hours = String(formData.get('hours') ?? '').trim();
  const priceFrom = String(formData.get('priceFrom') ?? '').trim();
  const priceRange = String(formData.get('priceRange') ?? '').trim();
  const distance = String(formData.get('distance') ?? '').trim();
  const imageTint = String(formData.get('imageTint') ?? '#5C3D2E').trim();

  if (!name || !description || !location || !hours || !priceFrom || !distance) {
    redirect('/admin?tab=foodcourt&error=' + encodeURIComponent('Заполните все обязательные поля'));
  }

  const id = isNew ? buildFoodcourtId() : existingId;

  let menu = existing?.menu;
  try {
    if (formData.has('menuJson')) menu = parseFoodcourtMenu(String(formData.get('menuJson')));
  } catch (error) {
    redirect('/admin?tab=foodcourt&error=' + encodeURIComponent(error instanceof Error ? error.message : 'Проверьте меню'));
  }
  const optionalText = (key: 'legalName' | 'contacts' | 'notes', maxLength: number) => formData.has(key)
    ? String(formData.get(key) ?? '').trim().slice(0, maxLength)
    : existing?.[key];
  const legalName = optionalText('legalName', 300);
  const contacts = optionalText('contacts', 500);
  const notes = optionalText('notes', 2000);

  let imageUrl: string | undefined;
  try {
    imageUrl = await optionalImageUrl(formData, existing?.imageUrl, 'thumb');
  } catch (error) {
    redirect('/admin?tab=foodcourt&error=' + encodeURIComponent(uploadErrorMessage(error)));
  }

  const item: FoodCourtVendor = {
    id,
    name,
    category,
    description,
    location,
    hours,
    priceFrom,
    distance,
    imageTint,
    ...(priceRange ? { priceRange } : {}),
    ...(imageUrl ? { imageUrl } : {}),
    ...(legalName ? { legalName } : {}),
    ...(contacts ? { contacts } : {}),
    ...(notes ? { notes } : {}),
    ...(menu?.length ? { menu } : {}),
    ...(existing?.menuImageUrls?.length ? { menuImageUrls: existing.menuImageUrls } : {}),
  };

  if (isNew) {
    data.foodcourt.push(item);
  } else {
    const index = data.foodcourt.findIndex((row) => row.id === existingId);
    if (index === -1) {
      redirect('/admin?tab=foodcourt&error=' + encodeURIComponent('Запись не найдена'));
    }
    data.foodcourt[index] = item;
  }

  await saveAdminSnapshot(data, formData);
  redirect(adminSaveRedirect('foodcourt', String(formData.get('_returnTo') ?? '')));
}

export async function deleteFoodcourt(formData: FormData) {
  const data = await getAppData();
  const id = String(formData.get('id') ?? '').trim();
  data.foodcourt = data.foodcourt.filter((item) => item.id !== id);
  await saveAdminSnapshot(data, formData);
  redirect(adminSaveRedirect('foodcourt', String(formData.get('_returnTo') ?? '')));
}
