import { parseAppFeedback } from '../../../../../shared/app-engagement';
import { jsonResponse, optionsResponse } from '@/lib/api-response';
import { saveAppFeedback } from '@/lib/app-feedback';
import { consumeRateLimit, RateLimitError, requestSource } from '@/lib/rate-limit';
import { readRequestJson, RequestJsonError } from '@/lib/request-json';

export async function OPTIONS() { return optionsResponse(); }

export async function POST(request: Request) {
  try {
    const source = requestSource(request.headers);
    consumeRateLimit('app-feedback', source, 12, 60_000);
    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return jsonResponse({ error: 'Нужен JSON.' }, 415);
    }
    const input = parseAppFeedback(await readRequestJson(request, 16 * 1024));
    if (!input) return jsonResponse({ error: 'Проверьте оценку и текст отзыва.' }, 400);
    await saveAppFeedback(input);
    return jsonResponse({ ok: true });
  } catch (error) {
    if (error instanceof RateLimitError) {
      const response = jsonResponse({ error: error.message }, 429);
      response.headers.set('Retry-After', String(error.retryAfter));
      return response;
    }
    if (error instanceof RequestJsonError) return jsonResponse({ error: 'Некорректный запрос.' }, error.status);
    // Database exceptions can include the submitted text. Never log a private message.
    console.error('[app-feedback] Failed to save feedback');
    return jsonResponse({ error: 'Не удалось отправить отзыв. Попробуйте позже.' }, 503);
  }
}
