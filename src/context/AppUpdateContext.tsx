import { createContext, useContext } from 'react';
import type { CheckResult } from '../utils/appUpdates';

type AppUpdateState = {
  checking: boolean;
  checkForUpdates: () => Promise<CheckResult>;
  suppressNotificationPrompt: boolean;
};

export const AppUpdateContext = createContext<AppUpdateState>({
  checking: false, checkForUpdates: async () => 'error', suppressNotificationPrompt: false,
});

export const useAppUpdate = () => useContext(AppUpdateContext);
