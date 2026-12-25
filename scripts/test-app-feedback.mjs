// Exercise the native Settings screen, survey and rating control without a device or API.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const { chromium } = createRequire(import.meta.url)('playwright');
const controls = `
  export const NativeButton=({label,busy,disabled,onPress})=><button disabled={busy||disabled} onClick={onPress}>{label}</button>;
  export const NativeIconButton=NativeButton, NativePills=()=>null;
`;
const dialog = `
  export const LiquidDialog=({open,onClose,children})=>open?<section role="dialog">
    <button onClick={onClose}>Закрыть</button>{children}
  </section>:null;
`;
const stubs = {
  'react-native': `
    export const Platform={OS:window.store==='ios'?'ios':'android'}, Keyboard={dismiss:()=>document.activeElement.blur()};
    export const Linking={openURL:()=>{throw Error('Unexpected external navigation');}};
    export const StyleSheet={create:x=>x}, View=({children})=><div>{children}</div>, ScrollView=View;
    export const Text=({children,accessibilityRole})=><span role={accessibilityRole}>{children}</span>;
    export const TextInput=({value,onChangeText,editable,maxLength,accessibilityLabel})=>
      <textarea value={value} onChange={e=>onChangeText(e.target.value)} disabled={!editable}
        maxLength={maxLength} aria-label={accessibilityLabel}/>;
  `,
  'react-native-safe-area-context': "export const SafeAreaView=({children})=><main>{children}</main>, useSafeAreaInsets=()=>({bottom:0});",
  'react-native-reanimated': 'export default {}; export const useReducedMotion=()=>true;',
  '@react-navigation/native': 'export const useIsFocused=()=>true;',
  'expo-haptics': 'export const selectionAsync=async()=>{};',
  '@expo/vector-icons': 'export const Ionicons=()=>null;',
  './MotionPressable': `export const MotionPressable=({onPress,disabled,accessibilityLabel,accessibilityState})=>
    <button onClick={onPress} disabled={disabled} aria-pressed={accessibilityState.selected}>{accessibilityLabel}</button>;`,
  './festival-native/native-controls': controls,
  '../components/festival-native/native-controls': controls,
  './LiquidDialog': dialog,
  '../components/LiquidDialog': dialog,
  '../components/ScreenHeader': 'export const ScreenHeader=({title,children})=><header>{title}{children}</header>;',
  '../components/FavoriteNotificationsCard': 'export const FavoriteNotificationsCard=()=>null;',
  '../context/DemoModeContext': 'export const useDemoMode=()=>({});',
  '../context/DataContext': 'export const useAppData=()=>({});',
  '../context/NotificationSettingsContext': 'export const useNotificationSettings=()=>({});',
  '../context/AppUpdateContext': 'export const useAppUpdate=()=>({checking:false,checkForUpdates:async()=>window.check});',
  '../components/OfflineNotice': 'export const OfflinePanel=()=>null;',
  '../utils/openExternalUrl': 'export const openExternalUrl=()=>{};',
  '../constants/legal': 'export const PRIVACY_POLICY_URL="";',
  '../theme/native-festival': 'export const festivalNative={}, NATIVE_NAV_HEIGHT=64;',
  '../theme/typography': 'export const appFont=()=>({});',
  '../utils/appReview.native': 'export const markReviewHandled=async()=>{window.handled=(window.handled||0)+1;return true;};',
  '../utils/appStore.native': `
    export const getAppStore=()=>window.store, getInstalledVersion=()=>'1.0.25';
    export const getStoreLabel=()=>({play:'Google Play',ios:'App Store',rustore:'RuStore'})[window.store];
    export const openStorePage=async review=>{window.storeClicks.push(review);return window.canOpen;};
  `,
  '../api/apiFetch': `
    export const apiFetchJson=(path,init)=>new Promise((resolve,reject)=>{
      window.calls.push({path,...init,body:JSON.parse(init.body)});
      window.fail=()=>reject(Error('offline'));
      window.finish=(status,payload)=>resolve({response:{ok:status===200,status},payload});
    });
  `,
};
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `
    import { createRoot } from 'react-dom/client';
    import { SettingsScreen } from './src/screens/SettingsScreen';
    window.calls=[]; window.storeClicks=[];
    createRoot(document.querySelector('main')).render(<SettingsScreen/>);
  ` },
  plugins: [{ name: 'native-fixtures', setup(api) {
    api.onResolve({ filter: /.*/ }, ({path}) => Object.hasOwn(stubs,path) ? { path, namespace:'stub' } : null);
    api.onLoad({ filter: /.*/, namespace: 'stub' }, ({path}) => ({ contents: stubs[path], loader: 'tsx', resolveDir: process.cwd() }));
  }}],
  jsx: 'automatic', bundle: true, write: false, define: { 'process.env.NODE_ENV': '"production"' },
});
const browser = await chromium.launch();
try {
  for (const [store,label,rating] of [['play','Google Play',1],['rustore','RuStore',4],['ios','App Store',5]]) {
    const page = await browser.newPage();
    page.setDefaultTimeout(4000);
    await page.route('**/*', route => route.abort());
    await page.setContent('<main></main>');
    await page.evaluate(store => window.store=store, store);
    await page.addScriptTag({content:outputFiles[0].text});
    const button = name => page.getByRole('button',{name,exact:true});
    await page.getByText('версия 1.0.25').waitFor();
    await page.evaluate(() => window.check='current');
    await button('Проверить обновления').click();
    await page.getByText('Установлена последняя версия.').waitFor();
    await page.evaluate(() => window.check='error');
    await button('Проверить обновления').click();
    await page.getByText('Не удалось проверить обновления').waitFor();
    const review = button('Оценить в '+label);
    await review.click();
    await page.getByText('Не удалось открыть '+label).waitFor();
    assert.equal(await page.evaluate(()=>window.handled),1);
    assert.deepEqual(await page.evaluate(() => window.calls), []);

    const compose = button('Написать команде'), send = button('Отправить команде');
    const input = page.getByRole('textbox'), star = button('Оценить на '+rating+' из 5');
    await compose.click();
    assert.equal(await input.getAttribute('maxlength'),'1000');
    await input.fill('Тест');
    assert(await send.isDisabled());
    await star.click();
    assert.equal(await page.evaluate(()=>window.handled),2);
    assert.match(await input.getAttribute('aria-label'),rating===5 ? /Что понравилось/ : /Что помешало/);
    await input.fill('  ');
    assert(await send.isDisabled());
    await input.fill('  Мой комментарий  ');
    await send.evaluate(b=>{b.click();b.click();});
    await button('Отправляем…').waitFor();
    assert(await input.isDisabled());
    assert(await star.isDisabled());
    const calls = () => page.evaluate(() => window.calls);
    const [first] = await calls();
    assert.equal((await calls()).length,1);
    assert.equal(first.path,'/app-feedback');
    assert.equal(first.method,'POST');
    assert.equal(first.credentials,'omit');
    assert.equal(first.replaySafe,true);
    assert.match(first.body.requestId,/^[A-Za-z0-9_-]{16,64}$/);
    assert.deepEqual(first.body,{rating,comment:'Мой комментарий',store,version:'1.0.25',requestId:first.body.requestId});

    await page.evaluate(() => window.fail());
    await page.getByRole('alert').waitFor();
    await button('Закрыть').click();
    await compose.click();
    assert.equal(await input.inputValue(),'  Мой комментарий  ');
    assert.equal(await star.getAttribute('aria-pressed'),'true');
    await send.click();
    assert.deepEqual((await calls())[1],first);
    if (store==='play') {
      await page.evaluate(() => window.finish(429));
      await page.getByText('Слишком много сообщений').waitFor();
      await send.click();
      await page.evaluate(() => window.finish(200,{ok:false}));
      await page.getByText('Не удалось отправить сообщение').waitFor();
      await input.fill('Исправлено');
      await send.click();
      assert.notEqual((await calls())[3].body.requestId,first.body.requestId);
    }
    await page.evaluate(() => window.finish(200,{ok:true}));
    await page.getByText('Сообщение отправлено команде').waitFor();
    assert.deepEqual(await page.evaluate(() => window.storeClicks),[true]);
    await compose.click();
    assert.equal(await input.inputValue(),'');
    assert.equal(await star.getAttribute('aria-pressed'),'false');
    await button('Закрыть').click();
    await page.evaluate(() => window.canOpen=true);
    await review.click();
    assert.deepEqual(await page.evaluate(() => window.storeClicks),[true,true]);
    await page.close();
  }
  console.log('Settings and private app feedback passed for Google Play, RuStore and App Store');
} finally {
  await browser.close();
}
