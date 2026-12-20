import { redirect } from 'next/navigation';
import { AppDataConflictError, AppDataValidationError, saveAppData } from '@/lib/app-data';
import type { ImagePreset } from '@/lib/image-presets';
import { ImageUploadError, saveUploadedImage } from '@/lib/upload';
import type { AppData } from '@/types';

export async function optionalImageUrl(
  formData: FormData,
  current?: string,
  preset: ImagePreset = 'artist',
  fileField = 'file',
  valueField = 'imageUrl',
  removeField = 'removeImage',
): Promise<string | undefined> {
  const storedValue = String(formData.get(valueField) ?? '').trim();
  const file = formData.get(fileField);
  if (file instanceof File && file.size > 0) {
    return saveUploadedImage(file, 'images', preset);
  }
  if (formData.get(removeField) === '1') {
    return undefined;
  }
  return storedValue || current || undefined;
}

export function uploadErrorMessage(error: unknown): string {
  if (error instanceof ImageUploadError) {
    return error.message;
  }
  return 'Не удалось загрузить файл';
}

export async function saveAdminSnapshot(data: AppData, formData: FormData): Promise<void> {
  data.revision = String(formData.get('_revision') ?? '');
  try {
    await saveAppData(data);
  } catch (error) {
    if (error instanceof AppDataConflictError || error instanceof AppDataValidationError) {
      redirect('/admin?error=' + encodeURIComponent(error.message));
    }
    console.error('Admin content save failed', error);
    redirect('/admin?error=' + encodeURIComponent('Не удалось сохранить изменения. Попробуйте ещё раз.'));
  }
}
