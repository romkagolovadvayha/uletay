import React,{memo,useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,FlatList,KeyboardAvoidingView,Platform,StyleSheet,Text,TextInput,View} from 'react-native';
import {SafeAreaView,useSafeAreaInsets} from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {Image} from 'expo-image';
import {Ionicons} from '@expo/vector-icons';
import {useCommunityAuth,readCommunityResponse as read} from '../context/CommunityAuthContext';
import {apiFetch} from '../api/apiFetch';
import {getSiteOrigin} from '../config/api';
import {useNativeKeyboard} from '../hooks/useNativeKeyboard';
import {ChatBackGesture} from '../components/ChatBackGesture';
import {goBackFromChat} from '../navigation/ChatReturn';
import {useChatMessages} from '../hooks/useChatMessages';
import {CHAT_PREVIEW_LINES,useChatDisclosure} from '../hooks/useChatDisclosure';
import {chatStore,type ChatMessage as Message} from '../api/chatStore';
import {getCachedChatBlockedUsers,loadChatBlockedUsers,saveChatBlockedUsers} from '../api/chatBlockedUsers';
import {NativeIconButton,NativeButton,NativeEmpty} from '../components/festival-native/native-controls';
import {MotionPressable} from '../components/MotionPressable';
import {LiquidDialog} from '../components/LiquidDialog';
import {festivalNative as f} from '../theme/native-festival';
import {appFont} from '../theme/typography';
import {chatComposer} from '../theme/chat';
import {visibleChatMessages} from '../../shared/chat-safety';
const DRAFT='uletay.native.chat.draft.v1';
function dateLabel(value:string){const date=new Date(value),now=new Date();return date.toDateString()===now.toDateString()?'Сегодня':date.toLocaleDateString('ru-RU',{day:'numeric',month:'long',...(date.getFullYear()!==now.getFullYear()?{year:'numeric'}:{})});}
function Avatar({name,src}:{name:string;src:string|null}){
 const sprite=src?.match(/^\/chat-preview\/avatars-v1\.webp#avatar=(\d+)$/),index=sprite?Number(sprite[1]):-1,[failed,setFailed]=useState(false);
 return <View style={styles.avatar}>{sprite&&index>=0&&index<25?<Image source={require('../../public/chat-preview/avatars-v1.webp')} style={{position:'absolute',width:180,height:180,left:-(index%5)*36,top:-Math.floor(index/5)*36}}/>:src&&!failed?<Image source={src.startsWith('/')?getSiteOrigin()+src:src} onError={()=>setFailed(true)} contentFit="cover" style={StyleSheet.absoluteFill}/>:<Text style={[f.body,appFont('bold'),{color:'#ffda00'}]}>{name.slice(0,1)}</Text>}</View>;
}
const ChatRow=memo(function ChatRow({message,own,date,onPress}:{message:Message;own:boolean;date?:string;onPress:()=>void}){
 const {overflow, expanded, measure, toggle, label} = useChatDisclosure();
 const body = [f.body, {fontSize:12, lineHeight:19, color:'#f5eef3'}];
 return <View style={{paddingTop:3,paddingBottom:8}}>{date?<Text style={styles.date}>{date}</Text>:null}<View style={{flexDirection:own?'row-reverse':'row',gap:8,alignItems:'flex-end'}}><Avatar name={message.name} src={message.avatar}/>
  <View style={[styles.bubble,own&&styles.ownBubble]}>
   <MotionPressable accessibilityRole="button" accessibilityLabel={`${message.name}: ${message.text}. Действия с сообщением`} onPress={onPress} style={{gap:4}}>
    <Text style={styles.sender}>{message.name}</Text>{message.reply?<View style={styles.reply}><Text numberOfLines={1} style={[styles.sender,{fontSize:10}]}>{message.reply.name}</Text><Text numberOfLines={2} style={[f.muted,{fontSize:10}]}>{message.reply.text}</Text></View>:null}
    <View>
     <Text selectable style={body} numberOfLines={expanded ? undefined : CHAT_PREVIEW_LINES} ellipsizeMode="tail">{message.text}</Text>
     {/* Measure the full text at the rendered width, including after rotation or font scaling. */}
     <Text accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
       pointerEvents="none" style={[...body,{position:'absolute',top:0,left:0,right:0,opacity:0}]}
       onTextLayout={event=>measure(event.nativeEvent.lines.length)}>{message.text}</Text>
    </View>
   </MotionPressable>
   {overflow && <MotionPressable accessibilityRole="button" accessibilityState={{expanded}}
     accessibilityLabel={label} onPress={toggle} style={{alignSelf:'flex-start',paddingVertical:6}}>
     <Text style={[f.body,{fontSize:12,color:'#ffdf60',textDecorationLine:'underline'}]}>{label}</Text>
   </MotionPressable>}
   <Text style={styles.time}>{new Date(message.createdAt).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})}</Text>
  </View>
 </View></View>;
});
export function ChatScreen(){
 const keyboard=useNativeKeyboard(),auth=useCommunityAuth(),insets=useSafeAreaInsets();
 const [inputHeight,setInputHeight] = useState<number>(chatComposer.minHeight);
 const chat=useChatMessages(),messages=useMemo(()=>[...chat.messages].reverse(),[chat.messages]),loading=chat.loading,olderLoading=chat.loadingOlder,hasMore=chat.hasMore;
 const [draft,setDraft]=useState(''),draftReady=useRef(false),[reply,setReply]=useState<Message|null>(null),[sending,setSending]=useState(false),sendingRef=useRef(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[selected,setSelected]=useState<Message|null>(null),[account,setAccount]=useState(false),[confirmDelete,setConfirmDelete]=useState<number|null>(null);
 const [blocked,setBlocked]=useState<number[]|null>(getCachedChatBlockedUsers),[deleteAccountOpen,setDeleteAccountOpen]=useState(false);
 useEffect(()=>{let active=true;void loadChatBlockedUsers().then(ids=>{if(active)setBlocked(ids);});return()=>{active=false;};},[]);
 const visible=useMemo(()=>blocked?visibleChatMessages(messages,blocked):[],[messages,blocked]);
 const block=()=>{if(!selected)return;const ids=[...new Set([...(blocked||[]),selected.userId])];setBlocked(ids);void saveChatBlockedUsers(ids).catch(()=>{});setSelected(null);setReply(null);setNotice('Участник заблокирован. Его сообщения скрыты.');};
 const unblock=()=>{setBlocked([]);void saveChatBlockedUsers([]).catch(()=>{});};
 const deleteAccount=async()=>{try{await read(await apiFetch('/chat/account',{method:'DELETE',headers:auth.headers()}));await auth.refresh();setAccount(false);setDeleteAccountOpen(false);setDraft('');setReply(null);chatStore.clear();void chatStore.refresh(true);setNotice('Профиль, сообщения и голоса удалены');}catch(e){setError((e as Error).message);}};
 const input=useRef<TextInput>(null),list=useRef<FlatList<Message>>(null),nearBottom=useRef(true),request=useRef<{id:string;text:string;replyTo:number|null}|null>(null);
 useEffect(()=>{let alive=true;void AsyncStorage.getItem(DRAFT).then(value=>{if(alive){setDraft(value||'');draftReady.current=true;}});return()=>{alive=false;};},[]);
 useEffect(()=>{if(!draftReady.current)return;const timer=setTimeout(()=>void AsyncStorage.setItem(DRAFT,draft).catch(()=>{}),200);return()=>clearTimeout(timer);},[draft]);
 useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),3500);return()=>clearTimeout(timer);},[notice]);
 const older=()=>chatStore.loadOlder();
 const send=async()=>{if(!auth.requireLogin()){input.current?.blur();return;}const text=draft.trim();if(!text||sendingRef.current)return;sendingRef.current=true;setSending(true);setError('');const replyTo=reply?.id||null;if(request.current?.text!==text||request.current.replyTo!==replyTo)request.current={id:`native_${Date.now()}_${Math.random().toString(36).slice(2,14)}`,text,replyTo};try{const value=await read<{message:Message}>(await apiFetch('/chat/messages',{method:'POST',replaySafe:true,headers:auth.headers(),body:JSON.stringify({...request.current,requestId:request.current.id})}));chatStore.ingest(value.message);setDraft('');setReply(null);request.current=null;list.current?.scrollToOffset({offset:0,animated:true});}catch(e){setError((e as Error).message);if([401,403].includes((e as {status:number}).status))void auth.refresh();}finally{sendingRef.current=false;setSending(false);}};
 const replySelected=()=>{if(!selected)return;setSelected(null);if(!auth.requireLogin())return;setReply(selected);setTimeout(()=>input.current?.focus(),350);};
 const report=async()=>{const target=selected;setSelected(null);if(!target||!auth.requireLogin())return;try{await read(await apiFetch('/chat/report',{method:'POST',replaySafe:true,headers:auth.headers(),body:JSON.stringify({messageId:target.id})}));setNotice('Жалоба отправлена модератору');}catch(e){setError((e as Error).message);}};
 const remove=async()=>{const id=confirmDelete;setConfirmDelete(null);if(!id)return;try{await read(await apiFetch(`/chat/messages/${id}`,{method:'DELETE',headers:auth.headers(),replaySafe:true}));chatStore.remove(id);if(reply?.id===id)setReply(null);}catch(e){setError((e as Error).message);}};
 const render=useCallback(({item,index}:{item:Message;index:number})=>{const older=visible[index+1],date=!older||dateLabel(older.createdAt)!==dateLabel(item.createdAt)?dateLabel(item.createdAt):undefined;return <ChatRow message={item} own={item.userId===auth.session?.user?.id} date={date} onPress={()=>{input.current?.blur();setSelected(item);}}/>;},[visible,auth.session?.user?.id]);
 const back = useCallback(() => { input.current?.blur(); goBackFromChat(); }, []);
 const canSwipe = chat.focused && !selected && !account && !deleteAccountOpen && confirmDelete === null;
 return <ChatBackGesture enabled={canSwipe} onBack={back}><SafeAreaView edges={['top','left','right']} style={f.screen}><KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}>
 <View style={[f.header,{paddingTop:6,paddingBottom:6,paddingHorizontal:12}]}>
  <NativeIconButton name="arrow-back" label="Назад" onPress={back}/>
  <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={[f.display,{flex:1,fontSize:28,lineHeight:33}]}>Общий чат</Text>
  <NativeIconButton name="person-circle-outline" label={auth.session?.user?'Мой профиль':'Войти'} onPress={()=>{if(auth.requireLogin())setAccount(true);}}/>
 </View>
 {error||chat.error||notice?<View style={{paddingHorizontal:14,paddingBottom:8}}><Text accessibilityRole={error||chat.error?'alert':undefined} style={[f.muted,(error||chat.error)&&{color:'#ffc0d2'}]}>{error||chat.error||notice}</Text></View>:null}<FlatList style={{flex:1}} ref={list} inverted data={visible} keyExtractor={item=>String(item.id)} renderItem={render} contentContainerStyle={{paddingHorizontal:12,paddingTop:8,paddingBottom:6,flexGrow:messages.length?0:1}} maintainVisibleContentPosition={{minIndexForVisible:0,autoscrollToTopThreshold:60}} initialNumToRender={16} maxToRenderPerBatch={10} windowSize={7} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} onEndReached={()=>void older()} onEndReachedThreshold={.3} onScroll={event=>{nearBottom.current=event.nativeEvent.contentOffset.y<80;}} scrollEventThrottle={200} ListFooterComponent={olderLoading?<ActivityIndicator color="#ffda00" style={{padding:12}}/>:hasMore?<NativeButton label="Ранние сообщения" onPress={()=>void older()}/>:null} ListEmptyComponent={<View style={{transform:[{scaleY:-1}]}}><NativeEmpty loading={loading||!blocked} title={loading||!blocked?'Загружаем сообщения':'Начнём разговор?'} description={loading||!blocked?undefined:'Первое сообщение может быть твоим.'}/></View>}/>
 <View style={{width:'100%',alignSelf:'stretch',paddingBottom:keyboard?0:insets.bottom,backgroundColor:'#2b1c27'}}>
  {reply?<View style={[styles.reply,{marginHorizontal:0,paddingLeft:16,flexDirection:'row',alignItems:'center',paddingRight:2}]}><View style={{flex:1}}><Text style={styles.sender}>{reply.name}</Text><Text numberOfLines={1} style={f.muted}>{reply.text}</Text></View><NativeIconButton name="close" label="Отменить ответ" onPress={()=>setReply(null)}/></View>:null}
  <View style={styles.composer}>
   {auth.session?.user ? <TextInput ref={input} value={draft} onChangeText={setDraft}
     onContentSizeChange={({nativeEvent})=>setInputHeight(Math.max(chatComposer.minHeight,Math.min(chatComposer.maxHeight,Math.ceil(nativeEvent.contentSize.height))))}
     onSubmitEditing={()=>void send()} maxLength={2000} multiline submitBehavior="newline"
     accessibilityLabel="Сообщение в общий чат" placeholder="Сообщение…" placeholderTextColor="#b8a6b3"
     underlineColorAndroid="transparent" textAlignVertical="top" style={[styles.input,{height:draft?inputHeight:chatComposer.minHeight}]}/>
    : <MotionPressable accessibilityRole="button" accessibilityLabel="Войти, чтобы написать в общий чат"
      onPress={()=>{auth.requireLogin();}} style={{flex:1,minHeight:chatComposer.minHeight,paddingHorizontal:14,justifyContent:'center'}}>
      <Text style={[f.body,{fontSize:16,color:'#b8a6b3'}]}>Сообщение…</Text>
    </MotionPressable>}
   <MotionPressable accessibilityRole="button" accessibilityLabel="Отправить сообщение" onPress={()=>void send()} disabled={sending} style={[styles.send,{opacity:sending?.55:1}]}>{sending?<ActivityIndicator color="#251b00"/>:<Ionicons name="arrow-up" size={23} color="#251b00"/>}</MotionPressable>
  </View>
 </View>
 </KeyboardAvoidingView><LiquidDialog variant="sheet" open={!!selected} onClose={()=>setSelected(null)} title="Сообщение"><Text numberOfLines={3} style={f.muted}>{selected?.text}</Text><NativeButton icon="arrow-undo-outline" label="Ответить" onPress={replySelected}/>{selected?.userId===auth.session?.user?.id?<NativeButton icon="trash-outline" label="Удалить" onPress={()=>{if(selected)setConfirmDelete(selected.id);setSelected(null);}}/>:<View style={{gap:10}}><NativeButton icon="flag-outline" label="Пожаловаться на сообщение и автора" onPress={()=>void report()}/><NativeButton icon="ban-outline" label="Заблокировать участника" onPress={block}/></View>}</LiquidDialog><LiquidDialog open={!!confirmDelete} onClose={()=>setConfirmDelete(null)} title="Удалить сообщение?" actions={[{label:'Удалить',tone:'destructive',onPress:()=>void remove()},{label:'Отмена',onPress:()=>setConfirmDelete(null)}]}/><LiquidDialog variant="sheet" open={account} onClose={()=>setAccount(false)} title={auth.session?.user?.name||'Профиль'}>{blocked?.length?<NativeButton label={`Разблокировать участников (${blocked?.length})`} onPress={unblock}/>:null}<NativeButton label="Удалить профиль и данные" onPress={()=>{setAccount(false);setDeleteAccountOpen(true);}}/><NativeButton label="Выйти из аккаунта" onPress={()=>void auth.logout().then(()=>setAccount(false)).catch(e=>setError(e.message))}/></LiquidDialog><LiquidDialog open={deleteAccountOpen} onClose={()=>setDeleteAccountOpen(false)} title="Удалить профиль Улетая?" description="Будут безвозвратно удалены профиль, сообщения и голоса. Аккаунт сервиса входа останется." actions={[{label:'Отмена',onPress:()=>setDeleteAccountOpen(false)},{label:'Удалить профиль и данные',tone:'destructive',onPress:()=>void deleteAccount()}]}/></SafeAreaView></ChatBackGesture>;
}
const styles=StyleSheet.create({avatar:{width:36,height:36,borderRadius:13,backgroundColor:'rgba(255,218,0,.09)',alignItems:'center',justifyContent:'center',overflow:'hidden'},bubble:{maxWidth:'83%',padding:12,paddingBottom:8,gap:4,borderRadius:17,borderBottomLeftRadius:5,backgroundColor:'rgba(255,255,255,.07)'},ownBubble:{backgroundColor:'rgba(255,218,0,.10)',borderBottomRightRadius:5,borderBottomLeftRadius:17},sender:{...appFont('bold'),fontSize:11,lineHeight:16,color:'#ffdf60'},time:{...appFont('regular'),fontSize:9,lineHeight:13,color:'#b29baa',alignSelf:'flex-end'},date:{...appFont('medium'),fontSize:10,lineHeight:16,color:'#b6a1af',textAlign:'center',marginTop:13,marginBottom:14},reply:{paddingLeft:10,paddingVertical:7,borderLeftWidth:2,borderLeftColor:'#d6b900',backgroundColor:'rgba(0,0,0,.14)',borderRadius:5,gap:2},composer:{width:'100%',alignSelf:'stretch',flexDirection:'row',alignItems:'stretch',minHeight:chatComposer.minHeight,backgroundColor:'#2b1c27',borderTopWidth:1,borderTopColor:'rgba(255,255,255,.17)'},input:{flex:1,minWidth:0,...appFont('regular'),color:'#fff',fontSize:16,lineHeight:24,paddingHorizontal:14,paddingVertical:11,includeFontPadding:false,minHeight:chatComposer.minHeight,maxHeight:chatComposer.maxHeight},send:{width:chatComposer.sendWidth,minHeight:chatComposer.minHeight,backgroundColor:'#ffda00',alignItems:'center',justifyContent:'center'}});
