import React, { useEffect, useState } from 'react';
import { useFavorites } from '../context/FavoritesContext';
import { useNotificationSettings } from '../context/NotificationSettingsContext';
import { useInstalledAppMode } from '../hooks/useInstalledAppMode.web';
import { DownloadLinks } from './FavoriteNotificationsCard.web';
import { LiquidDialog } from './LiquidDialog';

const DISMISSED_KEY = 'uletay:app-download-banner-dismissed';
const VISITED_KEY = 'uletay:app-download-visited';

// Count a page load only once, even if the host remounts.
let returningVisitor: boolean | undefined;
function isReturnVisit() {
  if (returningVisitor !== undefined) return returningVisitor;
  try {
    returningVisitor = localStorage.getItem(VISITED_KEY) === '1';
    localStorage.setItem(VISITED_KEY, '1');
    return returningVisitor;
  } catch {
    return false;
  }
}

export function AppDownloadBanner() {
  const installed = useInstalledAppMode();
  const { enabled, ready } = useNotificationSettings();
  const { isReady, lastAddedFavorite, addedToastVisible, planWarning } = useFavorites();
  const [open, setOpen] = useState(false);
  const eligible = !installed && ready && isReady && !enabled;

  useEffect(() => {
    if (!eligible || open) return;
    const returning = isReturnVisit();
    if ((!returning && !lastAddedFavorite) || addedToastVisible || planWarning) return;

    const timer = setTimeout(() => {
      if (document.hidden || document.querySelector('dialog[open], [aria-modal="true"]')) return;
      try {
        if (localStorage.getItem(DISMISSED_KEY) === '1') return;
        localStorage.setItem(DISMISSED_KEY, '1');
      } catch {
        // If dismissal cannot be remembered, use only the manual store links.
        return;
      }
      setOpen(true);
    }, lastAddedFavorite ? 300 : 2500);
    return () => clearTimeout(timer);
  }, [eligible, open, lastAddedFavorite, addedToastVisible, planWarning]);

  if (!open || !eligible) return null;
  const close = () => setOpen(false);
  return <LiquidDialog open variant="sheet" onClose={close}
    title="Скачать приложение" actions={[{label:'Позже', onPress:close}]}>
    <DownloadLinks placement="banner" onSelect={close}/>
  </LiquidDialog>;
}
