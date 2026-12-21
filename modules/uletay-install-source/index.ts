import { requireOptionalNativeModule } from 'expo-modules-core';

export default requireOptionalNativeModule<{
  getInstallerPackageName(): string | null;
  openStore(store: 'play' | 'rustore'): Promise<boolean>;
}>('UletayInstallSource');
