import test from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
const url=process.env.TEST_SUPABASE_URL, key=process.env.TEST_SUPABASE_ANON_KEY;
test('email signup, confirmation, login and cross-user RLS isolation', {skip:!url||!key}, async()=>{
 const adminKey=process.env.TEST_SUPABASE_SERVICE_ROLE_KEY;
 assert.ok(adminKey,'Only local test runner may supply service-role key');
 assert.match(url!,/^http:\/\/(127\.0\.0\.1|localhost):54321$/,'Never run destructive fixture test against production');
 const admin=createClient(url!,adminKey,{auth:{persistSession:false}});
 const suffix=Date.now();const password=`Test-only-${suffix}!`;const clients=[];const ids:string[]=[];
 try {
  for(let i=0;i<2;i++) {
   const client=createClient(url!,key!,{auth:{persistSession:false}}); const email=`isolation-${suffix}-${i}@example.test`;
   const signup=await client.auth.signUp({email,password});assert.ifError(signup.error);assert.ok(signup.data.user);ids.push(signup.data.user.id);
   assert.equal(signup.data.session,null,'Email confirmation is required');
   const mailList=await (await fetch('http://127.0.0.1:54324/api/v1/messages')).json();
   const mail=mailList.messages.find((m:{To:{Address:string}[]})=>m.To.some(to=>to.Address===email));assert.ok(mail,'Confirmation message received by Mailpit');
   const content=await (await fetch('http://127.0.0.1:54324/api/v1/message/'+mail.ID)).json();
   const link=String(content.HTML).match(/href="([^"]+)"/)?.[1]?.replaceAll('&amp;','&');assert.ok(link,'Confirmation link exists');
   const confirmation=await fetch(link,{redirect:'manual'});assert.equal(confirmation.status,303);
   const login=await client.auth.signInWithPassword({email,password});assert.ifError(login.error);assert.ok(login.data.session);clients.push(client);
  }
  const [a,b]=clients;const payload={favorites:['demo'],playlists:[],progress:{}};
  assert.ifError((await a!.from('user_library').insert({user_id:ids[0],data:payload})).error);
  const read=await b!.from('user_library').select('*').eq('user_id',ids[0]!);assert.ifError(read.error);assert.deepEqual(read.data,[]);
  assert.ok((await b!.from('user_library').insert({user_id:ids[0],data:payload})).error);
  const update=await b!.from('user_library').update({data:{...payload,favorites:['intrusion']}}).eq('user_id',ids[0]!).select();assert.deepEqual(update.data,[]);
  const remove=await b!.from('user_library').delete().eq('user_id',ids[0]!).select();assert.deepEqual(remove.data,[]);
  const own=await a!.from('user_library').select('*');assert.equal(own.data?.[0]?.data.favorites[0],'demo');
  const anon=createClient(url!,key!,{auth:{persistSession:false}});const blocked=await anon.from('user_library').select('*');assert.ok(blocked.error||blocked.data?.length===0);
 } finally {for(const id of ids)await admin.auth.admin.deleteUser(id);}
});
