import './load-env';
import assert from 'node:assert/strict';
import { createECDH, createHash, randomBytes } from 'node:crypto';
import mysql from 'mysql2/promise';
import type { ResultSetHeader, RowDataPacket } from 'mysql2';
import webpush from 'web-push';
import { schemaForDatabase } from './database-schema';
import { config } from '../src/lib/config';
import { getPool } from '../src/lib/db';
import { sendChatMessage } from '../src/lib/chat';
import { bindChatPushSubscription, sendChatReplyNotification } from '../src/lib/chat-push';
import { registerExpoPushToken, registerRuStorePushToken, registerWebPushSubscription, unregisterPushSubscription } from '../src/lib/push';
import { POST as bindSubscription } from '../src/app/api/chat/push-subscription/route';

async function main() {
  assert.equal(config.dbHost, '127.0.0.1', 'Only an isolated localhost database is allowed');
  assert.equal(config.dbPort, 3348);
  assert.equal(config.dbName, 'uletay_chat_push_test');
  const root = await mysql.createConnection({host:config.dbHost,port:config.dbPort,user:config.dbUser,password:config.dbPass,multipleStatements:true});
  try {
    const schema = await schemaForDatabase(config.dbName);
    await root.query(schema);
    await root.query(schema); // Existing installations can safely rerun db:migrate.
  } finally { await root.end(); }
  const pool = getPool();
  const marker = randomBytes(6).toString('hex');
  const users: number[] = [];
  const calls: {provider:string;token:string;payload:Record<string,unknown>}[] = [];
  const originalFetch = global.fetch, originalWebSender = webpush.sendNotification;
  const hash = (value:string) => createHash('sha256').update(value).digest('hex');
  const vapid = webpush.generateVAPIDKeys();
  config.vapidPublicKey=vapid.publicKey; config.vapidPrivateKey=vapid.privateKey;
  config.rustorePushProjectId='qa-project'; config.rustorePushServiceToken='qa-token';
  global.fetch = (async (url,init) => {
    const value=JSON.parse(String(init?.body));
    if(String(url)==='https://exp.host/--/api/v2/push/send') {
      for(const payload of value) calls.push({provider:'expo',token:payload.to,payload});
      return Response.json({data:value.map(()=>({status:'ok',id:'qa-ticket'}))});
    }
    assert(String(url).startsWith('https://vkpns.rustore.ru/'),'Unexpected external request');
    calls.push({provider:'rustore',token:value.message.token,payload:value.message});
    return Response.json({});
  }) as typeof fetch;
  webpush.sendNotification=(async(subscription,payload)=>{
    calls.push({provider:'web',token:subscription.endpoint,payload:JSON.parse(String(payload))});
    return {statusCode:201,body:'',headers:{}};
  }) as typeof webpush.sendNotification;
  async function user(name:string) {
    const [created]=await pool.execute<ResultSetHeader>('INSERT INTO chat_users (vk_id,display_name) VALUES (?,?)',[`qa-${marker}-${users.length}`,name]);
    const id=created.insertId; users.push(id);
    const bearer=randomBytes(32).toString('hex');
    await pool.execute('INSERT INTO chat_sessions (token_hash,user_id,expires_at) VALUES (?,?,DATE_ADD(NOW(),INTERVAL 1 DAY))',[hash(bearer),id]);
    return {id,bearer};
  }
  async function message(user:{bearer:string},text:string,replyTo?:number,requestId=randomBytes(16).toString('hex')) {
    return sendChatMessage(new Request('http://localhost/api/chat/messages',{method:'POST',headers:{Authorization:`Bearer ${user.bearer}`,'Content-Type':'application/json'},body:JSON.stringify({text,replyTo,requestId})}));
  }
  try {
    const author=await user('Автор'),replier=await user('Ответивший'),other=await user('Другой участник');
    const expoIos=`ExpoPushToken[qa_ios_${marker}]`,expoAndroid=`ExpoPushToken[qa_android_${marker}]`,expoOther=`ExpoPushToken[qa_other_${marker}]`;
    const rustore=`qa_rustore_push_token_${marker}`;
    const endpoint=`https://fcm.googleapis.com/fcm/send/qa-${marker}`;
    const ecdh=createECDH('prime256v1');
    await registerExpoPushToken(expoIos,'ios'); await registerExpoPushToken(expoAndroid,'android'); await registerExpoPushToken(expoOther,'ios');
    await registerRuStorePushToken(rustore);
    await registerWebPushSubscription({endpoint,keys:{p256dh:ecdh.generateKeys().toString('base64url'),auth:randomBytes(16).toString('base64url')}});
    for(const input of [{provider:'expo',token:expoIos},{provider:'expo',token:expoAndroid},{provider:'rustore',token:rustore},{endpoint}]) {
      await bindChatPushSubscription(author.id,author.bearer,input);
    }
    await bindChatPushSubscription(other.id,other.bearer,{provider:'expo',token:expoOther});
    const request=(body:unknown,bearer?:string)=>new Request('http://localhost/api/chat/push-subscription',{method:'POST',headers:{'Content-Type':'application/json',...(bearer?{Authorization:`Bearer ${bearer}`}:{})},body:JSON.stringify(body)});
    assert.equal((await bindSubscription(request({provider:'expo',token:expoIos,userId:other.id},randomBytes(32).toString('hex')))).status,401,'Forged sessions cannot steal subscriptions');
    assert.equal((await bindSubscription(request({provider:'bad',token:'bad'},author.bearer))).status,400);
    assert.equal((await bindSubscription(request({provider:'expo',token:expoIos,userId:other.id},author.bearer))).status,200,'The server derives ownership from the session, ignoring userId in the payload');
    const original=await message(author,'Моё сообщение');
    const requestId=randomBytes(16).toString('hex');
    const reply=await message(replier,'Ответ\nна сообщение',original.id,requestId);
    const deliveries=await sendChatReplyNotification(reply.id);
    assert.equal(deliveries?.nativeAccepted,3); assert.equal(deliveries?.webSent,1);
    assert.deepEqual(new Set(calls.map(call=>call.token)),new Set([expoIos,expoAndroid,rustore,endpoint]),'Only the author receives replies, on every provider');
    assert(calls.every(call=>call.token!==expoOther));
    for(const call of calls) {
      const payload=call.provider==='rustore'?call.payload.notification as Record<string,unknown>:call.payload;
      assert.equal(payload.title,'Вам ответили в общем чате');
      assert.equal(payload.body,'Ответивший: Ответ на сообщение');
      assert.equal(call.provider==='web'?call.payload.url:(call.payload.data as {url:string}).url,'/chat');
    }
    const retry=await message(replier,'Ответ\nна сообщение',original.id,requestId);
    assert.equal(retry.id,reply.id);
    await Promise.all([sendChatReplyNotification(reply.id),sendChatReplyNotification(retry.id),sendChatReplyNotification(reply.id)]);
    assert.equal(calls.length,4,'Repeated requests and simultaneous workers deliver only once');
    const concurrent=await message(replier,'Одновременная обработка',original.id);
    await Promise.all([sendChatReplyNotification(concurrent.id),sendChatReplyNotification(concurrent.id)]);
    assert.equal(calls.length,8,'Only one concurrent worker claims a new reply');
    const own=await message(author,'Ответ себе',original.id);
    const plain=await message(replier,'Просто сообщение');
    await sendChatReplyNotification(own.id);await sendChatReplyNotification(plain.id);
    assert.equal(calls.length,8,'Self replies and regular chat messages do not notify');
    const removed=await message(replier,'Удалённый ответ',original.id);
    await pool.execute('UPDATE chat_messages SET deleted_at=NOW() WHERE id=?',[removed.id]);
    await sendChatReplyNotification(removed.id);assert.equal(calls.length,8);
    const hiddenParent=await message(author,'Позже удалено');
    const hiddenReply=await message(replier,'К удалённому сообщению',hiddenParent.id);
    await pool.execute('UPDATE chat_messages SET deleted_at=NOW() WHERE id=?',[hiddenParent.id]);
    await sendChatReplyNotification(hiddenReply.id);assert.equal(calls.length,8);
    const disabledAuthor=await message(replier,'Автор заблокирован',original.id);
    await pool.execute('UPDATE chat_users SET is_active=FALSE WHERE id=?',[author.id]);
    await sendChatReplyNotification(disabledAuthor.id);assert.equal(calls.length,8);
    await pool.execute('UPDATE chat_users SET is_active=TRUE WHERE id=?',[author.id]);
    // Changing accounts transfers only this device, not the old owner's other devices.
    await bindChatPushSubscription(other.id,other.bearer,{provider:'expo',token:expoIos});
    const switched=await message(replier,'После смены аккаунта',original.id);
    const switchedResult=await sendChatReplyNotification(switched.id);assert.equal(switchedResult?.nativeAccepted,2);
    assert.equal(calls.slice(8).some(call=>call.token===expoIos),false);
    // Opt-out leaves no eligible subscriptions, and a later login cannot reactivate them.
    await unregisterPushSubscription({provider:'expo',token:expoAndroid});
    await unregisterPushSubscription({provider:'rustore',token:rustore});
    await unregisterPushSubscription({endpoint});
    await bindChatPushSubscription(author.id,author.bearer,{provider:'expo',token:expoAndroid});
    const beforeDisabled=calls.length;
    const optedOut=await message(replier,'После отключения уведомлений',original.id);
    const optOutResult=await sendChatReplyNotification(optedOut.id);
    assert.equal(optOutResult?.nativeAccepted,0);assert.equal(optOutResult?.webSent,0);assert.equal(calls.length,beforeDisabled);
    const longReply=await message(replier,'😀'.repeat(900),original.id);
    let longDeliveries=0;
    await sendChatReplyNotification(longReply.id,async(payload,userId)=>{
      assert.equal(userId,author.id);assert(payload.body.length<=500);
      assert(!/[\uD800-\uDBFF]$/.test(payload.body),'Emoji are never split when truncating the preview');
      longDeliveries++;
      return {nativeAccepted:0,nativeFailed:0,webSent:0,webFailed:0,errors:[]};
    });
    assert.equal(longDeliveries,1,'Long replies still generate a valid notification');
    // A binding that finishes after logout must not restore the previous owner.
    await pool.execute('DELETE FROM chat_sessions WHERE user_id=?',[other.id]);
    await pool.execute('DELETE FROM chat_push_subscriptions WHERE user_id=?',[other.id]);
    await bindChatPushSubscription(other.id,other.bearer,{provider:'expo',token:expoOther});
    const [afterLogout]=await pool.query<RowDataPacket[]>('SELECT * FROM chat_push_subscriptions WHERE user_id=?',[other.id]);assert.equal(afterLogout.length,0);
    // Account deletion cascades its ownership without affecting general push registration.
    const disposable=await user('Удаляемый профиль');
    await bindChatPushSubscription(disposable.id,disposable.bearer,{provider:'expo',token:expoOther});
    await pool.execute('DELETE FROM chat_sessions WHERE user_id=?',[disposable.id]);
    await pool.execute('DELETE FROM chat_users WHERE id=?',[disposable.id]);
    const [afterRemoval]=await pool.query<RowDataPacket[]>('SELECT * FROM chat_push_subscriptions WHERE user_id=?',[disposable.id]);assert.equal(afterRemoval.length,0);
    console.log('Chat reply push: real DB ownership, spoof prevention, iOS/Android/RuStore/Web selection, /chat links, duplicate retries, concurrent claims, self/ordinary/deleted messages, inactive users, account switch, opt-out, logout race and account deletion passed. No external push was sent.');
  } finally {
    global.fetch=originalFetch;webpush.sendNotification=originalWebSender;
    if(users.length) {
      const placeholders=users.map(()=>'?').join(',');
      await pool.execute(`UPDATE chat_messages SET reply_to=NULL WHERE user_id IN (${placeholders})`,users);
      await pool.execute(`DELETE FROM chat_messages WHERE user_id IN (${placeholders})`,users);
      await pool.execute(`DELETE FROM chat_sessions WHERE user_id IN (${placeholders})`,users);
      await pool.execute(`DELETE FROM chat_users WHERE id IN (${placeholders})`,users);
    }
    await pool.query('DELETE FROM push_subscriptions WHERE expo_token LIKE ? OR endpoint LIKE ?',[`%${marker}%`,`%${marker}%`]);
    await pool.query('DELETE FROM push_rustore_subscriptions WHERE push_token LIKE ?',[`%${marker}%`]);
    await pool.end();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
