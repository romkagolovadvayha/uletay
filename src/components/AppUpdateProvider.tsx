import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Keyboard } from 'react-native';
import { parseUpdatePolicy } from '../../shared/app-engagement';
import { apiFetchJson } from '../api/apiFetch';
import { AppUpdateContext } from '../context/AppUpdateContext';
import { useDemoMode } from '../context/DemoModeContext';
import { useMoreMenu } from '../context/MoreMenuContext';
import { navigationRef } from '../navigation/navigationRef';
import { getStoreLabel, openStorePage, readInstallation } from '../utils/appStore.native';
import { recordAppVisit } from '../utils/appReview.native';
import { findUpdate, nextCheckDelay, shouldShowUpdate, type CheckResult, type Update } from '../utils/appUpdates';
import { LiquidDialog } from './LiquidDialog';

const laterKey = '@uletay_update_later';
const reviewRoutes = new Set(['LiveDetail', 'FullSchedule', 'HeadlinerDetail', 'AutographDetail', 'FavoritesTab', 'ScheduleMain', 'MapTab']);

export function AppUpdateProvider({ children }: { children: React.ReactNode }) {
  const { visible: menu } = useMoreMenu();
  const { ready, mode } = useDemoMode();
  const [route, setRoute] = useState('');
  const [active, setActive] = useState(AppState.currentState === 'active');
  const [typing, setTyping] = useState(false);
  const [checking, setChecking] = useState(true);
  const [prompt, setPrompt] = useState<(Update & { manual: boolean }) | null>(null);
  const [offered, setOffered] = useState(false);
  const [opening, setOpening] = useState(false);
  const [failed, setFailed] = useState(false);
  const [storeBuild, setStoreBuild] = useState(false);
  const [reviewReady, setReviewReady] = useState(false);
  const nextCheck = useRef(0);
  const pending = useRef<Promise<CheckResult> | null>(null);
  const manualRequest = useRef(false);
  const skipReview = useRef(false);

  const check = useCallback((manual = true): Promise<CheckResult> => {
    if (manual) manualRequest.current = true;
    if (pending.current) return pending.current;
    setChecking(true);
    setFailed(false);
    const run = async (): Promise<CheckResult> => {
      try {
        const installed = await readInstallation();
        if (!installed) throw new Error('Store build unavailable');
        setStoreBuild(true);
        const { payload, response } = await apiFetchJson('/app-updates?store=' + installed.store, {
          cache: 'no-store', credentials: 'omit', headers: { Accept: 'application/json' },
        }, 4000);
        const policy = response.ok && parseUpdatePolicy(payload);
        if (!policy) throw new Error('Policy unavailable');
        const update = findUpdate(installed, policy);
        const later = update ? await AsyncStorage.getItem(laterKey).catch(() => null) : null;
        nextCheck.current = update?.required ? 0 : Date.now() + nextCheckDelay(true);
        if (update) skipReview.current = true;
        if (update && shouldShowUpdate(update, manualRequest.current, later, Date.now())) {
          setPrompt({ ...update, manual: manualRequest.current });
          setOffered(true);
        } else setPrompt(null);
        return update ? 'available' : 'current';
      } catch {
        // A missing, malformed or unreachable policy cannot lock users out offline.
        nextCheck.current = Date.now() + nextCheckDelay(false);
        setPrompt(null);
        return 'error';
      } finally {
        pending.current = null;
        manualRequest.current = false;
        setChecking(false);
      }
    };
    pending.current = run();
    return pending.current;
  }, []);

  useEffect(() => {
    let started = Date.now();
    let explored = false;
    const syncRoute = () => {
      if (!navigationRef.isReady()) return;
      const name: string = navigationRef.getCurrentRoute()?.name ?? '';
      if (reviewRoutes.has(name)) explored = true;
      if (name === 'Settings') skipReview.current = true;
      setRoute(name);
      if (name === 'HomeTab' && explored) {
        explored = false;
        setReviewReady(Date.now() - started >= 25_000);
      } else if (name !== 'HomeTab') setReviewReady(false);
    };
    const resume = () => {
      if (Date.now() >= nextCheck.current) void check(false);
      syncRoute();
    };
    const onReady = navigationRef.addListener('ready', syncRoute);
    const onState = navigationRef.addListener('state', syncRoute);
    const keyboardShow = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const keyboardHide = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    const state = AppState.addEventListener('change', value => {
      setActive(value === 'active');
      if (value === 'active') {
        started = Date.now();
        resume();
      } else {
        explored = false;
        setReviewReady(false);
      }
    });
    const start = setTimeout(() => { if (AppState.currentState === 'active') resume(); }, 0);
    return () => {
      clearTimeout(start);
      onReady(); onState(); state.remove(); keyboardShow.remove(); keyboardHide.remove();
    };
  }, [check]);

  const realSession = storeBuild && active && ready && mode === 'real';
  useEffect(() => {
    if (realSession) void recordAppVisit();
  }, [realSession]);

  useEffect(() => {
    if (!realSession || menu || typing || route !== 'HomeTab' || checking || offered || !reviewReady) return;
    let valid = true;
    const timer = setTimeout(() => {
      if (!skipReview.current) void recordAppVisit(() => valid && !skipReview.current && !pending.current
        && AppState.currentState === 'active' && navigationRef.getCurrentRoute()?.name === 'HomeTab');
    }, 2500);
    return () => { clearTimeout(timer); valid = false; };
  }, [realSession, menu, typing, route, checking, offered, reviewReady]);

  const later = () => {
    if (!prompt || prompt.required) return;
    void AsyncStorage.setItem(laterKey, prompt.id + ':' + Date.now()).catch(() => undefined);
    setPrompt(null);
  };
  const open = async () => {
    setOpening(true);
    const success = await openStorePage().catch(() => false);
    setOpening(false);
    setFailed(!success);
    if (success) later();
  };
  const value = useMemo(() => ({
    checking, checkForUpdates: check, suppressNotificationPrompt: checking || offered,
  }), [checking, check, offered]);
  const visible = prompt && active && (prompt.required || (!menu && !typing
    && (prompt.manual ? route === 'Settings' || route === 'HomeTab' : route === 'HomeTab')));
  return <AppUpdateContext.Provider value={value}>
    {children}
    {prompt && <LiquidDialog
      open={!!visible} dismissible={!prompt.required} onClose={later}
      title={prompt.required ? 'Требуется обновление' : 'Доступно обновление'}
      description={[
        'Версия ' + prompt.version + ' доступна в ' + getStoreLabel() + '.',
        prompt.required ? 'Обнови приложение, чтобы продолжить.' : '',
        prompt.message, failed ? 'Не удалось открыть магазин. Попробуй ещё раз.' : '',
      ].filter(Boolean).join('\n\n')}
      actions={[
        { label: 'Обновить', tone: 'primary', onPress: () => void open(), disabled: opening || checking },
        prompt.required
          ? { label: checking ? 'Проверяем…' : 'Проверить снова', onPress: () => void check(), disabled: opening || checking }
          : { label: 'Позже', onPress: later, disabled: opening },
      ]}
    />}
  </AppUpdateContext.Provider>;
}
