import { redirect } from 'next/navigation';
import { sendPushBroadcast, type PushAudience } from '@/lib/push';

export async function broadcast(formData: FormData, adminUserId: number) {
  const title = String(formData.get('title') ?? '');
  const body = String(formData.get('body') ?? '');
  const audience = String(formData.get('audience') ?? 'all') as PushAudience;
  const presetPath = String(formData.get('targetPath') ?? '/');
  const customPath = String(formData.get('customPath') ?? '').trim();

  let result;
  try {
    result = await sendPushBroadcast(
      {
        title,
        body,
        audience,
        targetPath: customPath || presetPath,
      },
      adminUserId,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Не удалось отправить push';
    redirect('/admin?tab=push&error=' + encodeURIComponent(message));
  }
  const summary =
    `Приложения: ${result.nativeAccepted} принято, ${result.nativeFailed} ошибок. ` +
    `Веб: ${result.webSent} отправлено, ${result.webFailed} ошибок.`;
  const warning = result.errors.length ? ` ${result.errors.join('; ')}` : '';
  redirect('/admin?tab=push&pushResult=' + encodeURIComponent(summary + warning));
}
