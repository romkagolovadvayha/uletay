import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { useAppData } from '../context/DataContext';
import { getFestivalDayDate } from '../utils/festivalTime';
import { appendNotificationInbox } from '../utils/notificationInbox';

type Section = 'schedule' | 'autographs';
const sections: Section[] = ['schedule', 'autographs'];
const noticeKey = (year: number, section: Section) => '@uletay_publication_' + year + '_' + section;

// This preference belongs to the local inbox. It never registers push tokens
// or changes the user's settings for messages from the festival.
export function useProgramPublicationInbox() {
  const { data, dataSource } = useAppData();
  const { year, startDate, endDate } = data.festival;
  const { schedule, autographs } = data;
  useEffect(() => {
    if (dataSource !== 'remote' && dataSource !== 'cache') return;
    let cancelled = false;
    async function deliver(section: Section) {
      const events = section === 'autographs' ? autographs : schedule;
      const hasEvents = events.some((item) => {
        const day = getFestivalDayDate(item.date, item.startTime);
        return day >= startDate && day <= endDate;
      });
      if (!hasEvents) return;
      const key = noticeKey(year, section);
      if ((await AsyncStorage.getItem(key)) !== 'waiting' || cancelled) return;
      const meetings = section === 'autographs';
      await appendNotificationInbox({
        id: 'release-' + year + '-' + section,
        title: meetings ? 'Появились автограф-сессии' : 'Расписание Улетай ' + year + ' опубликовано',
        body: meetings
          ? 'Узнай время и место встреч с артистами и добавь их в свой план.'
          : 'Открой программу и сохрани выступления, которые хочешь увидеть.',
        url: meetings ? '/autographs' : '/schedule',
      });
      await AsyncStorage.removeItem(key);
    }
    for (const section of sections)
      void deliver(section).catch(() => {
        // Keep the opt-in for the next successful synchronization.
      });
    return () => {
      cancelled = true;
    };
  }, [schedule, autographs, dataSource, startDate, endDate, year]);
}

export function useProgramNotice(year: number, section: Section, open: boolean, close: () => void) {
  const key = noticeKey(year, section);
  const meetings = section === 'autographs';
  const [status, setStatus] = useState<{ key: string; active: boolean }>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let stale = false;
    AsyncStorage.getItem(key)
      .then((value) => {
        if (!stale) setStatus({ key, active: value === 'waiting' });
      })
      .catch(() => {
        if (!stale) setStatus({ key, active: false });
      });
    return () => {
      stale = true;
    };
  }, [key]);
  const active = status?.key === key && status.active;
  const onClose = () => {
    setError('');
    close();
  };
  async function toggle() {
    if (busy || status?.key !== key) return;
    setBusy(true);
    try {
      if (active) await AsyncStorage.removeItem(key);
      else await AsyncStorage.setItem(key, 'waiting');
      setStatus({ key, active: !active });
      onClose();
    } catch {
      setError('Не удалось сохранить настройку. Проверь доступ к хранилищу на устройстве.');
    } finally {
      setBusy(false);
    }
  }
  return {
    active,
    newsLabel: active
      ? 'Напоминание включено'
      : meetings
        ? 'Сообщить о встречах'
        : 'Сообщить о расписании',
    newsDialog: {
      open,
      onClose,
      title: meetings ? 'Автограф-сессии ' + year : 'Расписание ' + year,
      description:
        error ||
        (meetings ? 'Когда появятся первые встречи' : 'Когда появятся первые выступления') +
          ', при следующем обновлении данных придёт сообщение в раздел «Уведомления» на этом устройстве. Подписка на другие новости не нужна.',
      actions: [
        { label: 'Закрыть', onPress: onClose },
        {
          label: active ? 'Отключить' : 'Напомнить',
          tone: active ? ('destructive' as const) : ('primary' as const),
          disabled: busy || status?.key !== key,
          onPress: toggle,
        },
      ],
    },
  };
}
