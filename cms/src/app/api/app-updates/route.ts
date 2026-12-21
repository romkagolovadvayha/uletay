import { isAppStore } from '../../../../../shared/app-engagement';
import { jsonResponse, optionsResponse } from '@/lib/api-response';
import { getUpdatePolicy } from '@/lib/app-updates';

export const dynamic = 'force-dynamic';

export async function OPTIONS() { return optionsResponse(); }

export async function GET(request: Request) {
  const stores = new URL(request.url).searchParams.getAll('store');
  if (stores.length !== 1 || !isAppStore(stores[0])) {
    return jsonResponse({ error: 'Укажите магазин приложения.' }, 400);
  }
  try {
    const { policy } = await getUpdatePolicy(stores[0]);
    const response = jsonResponse(policy);
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch {
    return jsonResponse({ error: 'Не удалось проверить обновление.' }, 503);
  }
}
