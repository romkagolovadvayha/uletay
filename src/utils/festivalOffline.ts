import { getFestivalDayDate } from './festivalTime';
import type { AppData } from '../types';

export function festivalDataSummary(data: AppData) {
  const thisSeason = (event: {date:string;startTime:string}) => {
    const day = getFestivalDayDate(event.date,event.startTime);
    return day>=data.festival.startDate && day<=data.festival.endDate;
  };
  const published = data.schedule.some(thisSeason);
  const parts = [
    published ? 'расписание' : '',
    data.autographs.some(thisSeason) ? 'автограф-сессии' : '',
    data.headliners.length ? 'артисты' : '',
    data.mapPois?.features.length || data.mapZones?.features.length ? 'объекты на карте' : '',
    data.rules.some(tab => tab.blocks.length) ? 'правила' : '',
    data.foodcourt.length ? 'еда и напитки' : '',
  ].filter(Boolean);
  const schedule = published ? '' : ' Расписание ещё не опубликовано.';
  return (parts.length ? 'Улетай ' + data.festival.year + ' — ' + parts.join(', ') + '.' : '') + schedule;
}

export function formatVerificationTime(timestamp: number | null) {
  if (!timestamp) return 'Время последней проверки неизвестно';
  const date = new Date(timestamp);
  return 'Проверено ' + date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) +
    ' в ' + date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

export function offlineWarning(offline: boolean, failed: boolean, timestamp: number | null, now: number) {
  if (offline) return 'Нет сети';
  if (failed) return 'Не удалось обновить данные';
  if (timestamp !== null && (!timestamp || now - timestamp >= 5 * 60_000)) return 'Данные могли устареть';
  return '';
}

// Local previews deliberately disable the service worker. A catalog saved in
// storage alone does not mean the browser will reopen the app without a network.
export async function isBrowserShellSaved() {
  try {
    const controller = navigator.serviceWorker?.controller;
    if (!controller) return false;
    return await new Promise<boolean>((resolve) => {
      const { port1, port2 } = new MessageChannel();
      const finish = (saved: boolean) => {
        clearTimeout(timeout);
        port1.close();
        resolve(saved);
      };
      // Older workers do not know how to verify the current map and chunks.
      const timeout = setTimeout(() => finish(false), 3000);
      port1.onmessage = event => finish(event.data === true);
      controller.postMessage({ type: 'CHECK_OFFLINE_SHELL' }, [port2]);
    });
  } catch {
    return false;
  }
}
