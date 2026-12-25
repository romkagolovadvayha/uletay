// Isolated browser smoke test. No account, server or outgoing messages required.
import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const { chromium } = createRequire(import.meta.url)('playwright');
const stubs = {
  '../hooks/useChatMessages': `const messages = Array.from({length:16},(_,id)=>({id:id+1,userId:1,name:'Гость',createdAt:'2026-12-20T12:24:00Z',text:'Строка\\n'.repeat(5)})); export const useChatMessages=()=>({messages,focused:true});`,
  '@react-native-async-storage/async-storage': 'export default {getItem: async()=>null, setItem: async()=>{}};',
  '../api/chatStore': 'export const chatStore={};',
  '../api/apiFetch': 'export const apiFetch=()=>{throw Error("Unexpected API call")};',
  '../config/api': 'export const API_BASE_URL="/api";',
  '../context/CommunityAuthContext.web': `const refresh=async()=>{}; export const useWebCommunityAuth=()=>({session:window.member?{user:{id:123,name:'Алексей',avatar:null}}:null,refresh});`,
  '../components/DeferredIonicons': 'export const DeferredIonicons=()=>null;',
  '../components/LiquidDialog': 'export const LiquidDialog=({open,children})=>open?children:null;',
  '../hooks/useIsTablet': 'export const useIsTablet=()=>false;',
  './MobileBottomTabBar': 'export const MobileBottomTabBar=()=>"bottom tab";',
  './TabletSidebar': 'export const TabletSidebar=()=>"sidebar";',
  'react-native': 'export const useWindowDimensions=()=>({width:390});',
  'react-native-worklets': 'export const scheduleOnRN=fn=>fn();',
  'react-native-reanimated': "export default {View:({children})=>children}; export const useAnimatedStyle=()=>({}),useReducedMotion=()=>false,useSharedValue=()=>({get:()=>0,set:()=>{}}),withTiming=x=>x;",
  'react-native-gesture-handler': `
    export const GestureDetector=({children,gesture})=>{window.chatPan=gesture;return children;};
    export const Gesture={Pan:()=>Object.fromEntries(['enabled','hitSlop','maxPointers','activeOffsetX','failOffsetY','onUpdate','onEnd','onFinalize']
      .map(key=>[key,function(value){this[key+'Value']=value;return this}]))};`,
  '@react-navigation/native': "export const useRoute=()=>window.route; export { CommonActions, StackActions } from '@react-navigation/routers';",
  './navigationRef': `
    export const navigationRef={
      isReady:()=>true,
      getCurrentRoute:()=>window.route,
      canGoBack:()=>!!window.previous,
      goBack:()=>{window.destination=window.previous},
      navigate:name=>{window.destination={name}}
    };`,
};
const { outputFiles } = await build({
  stdin: { resolveDir: process.cwd(), loader:'tsx', contents: `
    import React from 'react';
    import { createRoot } from 'react-dom/client';
    import { ChatScreen } from './src/screens/ChatScreen.web';
    import { ChatBackGesture } from './src/components/ChatBackGesture';
    import { openChatAction, goBackFromChat } from './src/navigation/ChatReturn';
    import { AdaptiveTabBar } from './src/components/AdaptiveTabBar';
    import { FESTIVAL_WEB_CSS } from './src/theme/festival.web';
    document.head.appendChild(document.createElement('style')).textContent = FESTIVAL_WEB_CSS;
    window.openChatAction=openChatAction;window.route={name:'ChatTab'};
    createRoot(document.getElementById('root')).render(<>
      <ChatBackGesture enabled onBack={goBackFromChat}><ChatScreen/></ChatBackGesture><AdaptiveTabBar state={{index:0,routes:[window.route]}}/>
      <AdaptiveTabBar state={{index:0,routes:[{name:'MoreTab',state:{index:0,routes:[{name:'Chat'}]}}]}}/>
    </>);
  `},
  plugins: [{name:'chat-fixtures',setup(api){
    api.onResolve({filter:/\/ScreenHeader$/},()=>({path:process.cwd()+'/src/components/ScreenHeader.web.tsx'}));
    api.onResolve({filter:/.*/},args=>Object.hasOwn(stubs,args.path)?{path:args.path,namespace:'fixture'}:null);
    api.onLoad({filter:/.*/,namespace:'fixture'},args=>({contents:stubs[args.path],resolveDir:process.cwd()}));
  }}],
  bundle:true,write:false,define:{'process.env.NODE_ENV':'"production"'},
});
const browser=await chromium.launch();
try {
  for(const member of [false,true]) {
    const page=await browser.newPage({viewport:{width:390,height:844}});
    page.setDefaultTimeout(3500);
    await page.route('https://chat.example/**',route=>route.fulfill({contentType:'text/html',body:
      '<!doctype html><body style="margin:0;--fest-nav-height:99px"><div id="root" style="height:100vh;display:flex;flex-direction:column"></div></body>'}));
    await page.goto('https://chat.example/chat');
    await page.evaluate(value=>window.member=value,member);
    await page.addScriptTag({content:outputFiles[0].text});
    await page.waitForFunction(()=>!!window.openChatAction);
    assert(!await page.getByText('bottom tab').count());
    const header=page.locator('.screen-header');
    const closeChat=header.getByRole('button',{name:'Закрыть чат',exact:true});
    await closeChat.waitFor();
    assert.equal(await header.getByRole('button').count(),1);
    const profile=page.getByRole('button',{name:'Мой профиль',exact:true});
    assert.equal(await profile.count(),member?1:0);
    await closeChat.click();
    assert.equal(await page.evaluate(()=>window.destination.name),'HomeTab');
    await page.evaluate(()=>{
      const routes=[{key:'artists',name:'HeadlinersTab',state:{index:1,routes:[{name:'HeadlinersMain'},{name:'HeadlinerDetail',params:{headlinerId:'hl-lumen'}}]}},{key:'chat',name:'ChatTab'}];
      const {payload}=window.openChatAction({index:0,routes,history:[{type:'route',key:'artists'}]});
      if (payload.index!==1 || payload.history.at(-1).key!=='chat') throw new Error('Missing chat history');
      window.previous=payload.routes.find(r=>r.key===payload.history.at(-2).key);
    });
    await closeChat.click();
    assert.deepEqual(await page.evaluate(()=>window.destination.state.routes[1]),{name:'HeadlinerDetail',params:{headlinerId:'hl-lumen'}});
    await page.evaluate(()=>{
      const pan=window.chatPan;
      if (!pan.enabledValue || pan.hitSlopValue.left!==0 || pan.hitSlopValue.width>36 || pan.maxPointersValue!==1
        || pan.failOffsetYValue[1]>16 || pan.activeOffsetXValue<8) throw new Error('Chat edge gesture bounds');
      const drag=(translationX,translationY,velocityX=0,ok=true)=>{
        window.destination=null;
        pan.onEndValue({translationX,translationY,velocityX},ok);
        return window.destination?.name;
      };
      if (drag(110,15)!=='HeadlinersTab' || drag(44,-4,800)!=='HeadlinersTab') throw new Error('Swipe should return to the same artist');
      if (drag(5,140)||drag(105,120)||drag(20,0,1000)||drag(-120,0)||drag(140,0,-500)||drag(120,0,0,false)) throw new Error('Unintended chat exit');
      window.route={name:'HeadlinerDetail'};
      if (drag(140,0)) throw new Error('Second back after system navigation');
      window.route={name:'ChatTab'};
    });
    const input=page.locator('textarea');
    const layout=async(bottom,height)=>{
      const rect=await input.boundingBox();
      assert.equal(rect.height,height);
      assert.equal(rect.y+rect.height,bottom);
      assert.equal(await page.locator('form button[type=submit]').evaluate(b=>b.getBoundingClientRect().bottom),bottom);
    };
    await layout(844,46);
    await input.click();
    if (!member) {
      await page.locator('.fest-vk-login').waitFor();
    } else {
      await input.fill('Привет\nещё одна строка');
      await layout(844,70);
      await input.fill('Строка\n'.repeat(20));
      await layout(844,118);
      await input.fill('');
      await page.evaluate(()=>{
        Object.defineProperty(visualViewport,'height',{configurable:true,value:520});
        visualViewport.dispatchEvent(new Event('resize'));
      });
      await layout(520,46);
      await page.evaluate(()=>{
        delete visualViewport.height;
        visualViewport.dispatchEvent(new Event('resize'));
      });
      await layout(844,46);
      await page.setViewportSize({width:320,height:420});
      await layout(420,46);
      await profile.click();
      await page.getByRole('link',{name:'Удалить профиль и данные'}).waitFor();
    }
    await page.close();
  }
  console.log('Chat layout: edge swipe, scroll, canceled gesture, back, nested route, guest login, compact form, keyboard and viewport resizing passed');
} finally {
  await browser.close();
}
