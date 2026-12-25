import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { loadVenueDocument } from './VenueFrame.native';
import type { FestivalMapViewProps } from './types';
import { useVenue, type VenueCommand } from './useVenue';

export function FestivalMapView(props: FestivalMapViewProps) {
  const frame = useRef<WebView>(null);
  const [source, setSource] = useState<{ html: string }>();
  const [generation, setGeneration] = useState(0);
  const activeGeneration = useRef(0);
  const recovery = useRef<ReturnType<typeof setTimeout> | null>(null);
  const camera = useRef<VenueCommand | null>(null);
  const send = useCallback((message: VenueCommand) => {
    if (message.type === 'focus' || message.type === 'fit' || message.type === 'home') {
      camera.current = message;
    }
    frame.current?.postMessage(JSON.stringify(message));
  }, []);
  const { receive, fail, reset } = useVenue(props, send);
  useEffect(() => {
    let active = true;
    void loadVenueDocument().then(html => {
      if (active) setSource({ html });
    }).catch(() => { if (active) fail(); });
    return () => { active = false; };
  }, [fail]);

  const endRecovery = useCallback(() => {
    if (recovery.current !== null) clearTimeout(recovery.current);
    recovery.current = null;
  }, []);
  useEffect(() => endRecovery, [endRecovery]);
  const onError = () => {
    if (generation !== activeGeneration.current) return;
    endRecovery();
    fail();
  };
  const recover = () => {
    if (generation !== activeGeneration.current) return;
    // A terminated Android renderer cannot be reloaded. Mount a new WebView
    // using the cached document, with one attempt before offering manual retry.
    if (recovery.current !== null) return onError();
    reset();
    activeGeneration.current += 1;
    setGeneration(activeGeneration.current);
    recovery.current = setTimeout(() => { endRecovery(); fail(); }, 30_000);
  };
  return source ? <WebView key={generation} ref={frame} source={source} style={styles.fill} onError={onError}
    originWhitelist={['*']} onShouldStartLoadWithRequest={({url})=>url==='about:blank'||url.startsWith('data:text/html')}
    allowFileAccess={false} allowUniversalAccessFromFileURLs={false} javaScriptEnabled
    scrollEnabled={false} bounces={false} overScrollMode="never" setSupportMultipleWindows={false}
    onContentProcessDidTerminate={recover} onRenderProcessGone={recover}
    onMessage={({nativeEvent})=>{
      if (generation !== activeGeneration.current) return;
      let message:unknown;
      try {message=JSON.parse(nativeEvent.data);} catch {return;}
      if (!message || typeof message !== 'object' || !('type' in message)) return;
      if (message.type === 'drawn' || message.type === 'error') endRecovery();
      const restore = message.type === 'ready' && recovery.current !== null ? camera.current : null;
      receive(message);
      // A search or route queued during recovery takes precedence.
      if (restore && camera.current === restore && !props.followUser) send(restore);
    }}/> : null;
}
const styles=StyleSheet.create({fill:{flex:1,backgroundColor:'#191820'}});
