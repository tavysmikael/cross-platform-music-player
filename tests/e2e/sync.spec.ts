import { expect, test } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

test('a second browser receives favorites and playlists after an offline restart', async ({ browser }) => {
 const url=process.env.TEST_SUPABASE_URL;
 const key=process.env.TEST_SUPABASE_SERVICE_ROLE_KEY;
 test.skip(!url||!key,'Requires an app build configured for the local Supabase');
 if(!url||!key)return;
 expect(new URL(url).hostname).toMatch(/^(localhost|127\.0\.0\.1)$/);
 const admin=createClient(url,key,{auth:{persistSession:false}});
 const email=`sync-${Date.now()}@example.test`;
 const password='Local-sync-test-only!';
 const {data,error}=await admin.auth.admin.createUser({email,password,email_confirm:true});
 expect(error).toBeNull();
 const userId=data.user!.id;
 const first=await browser.newContext();
 const second=await browser.newContext();
 const login=async (page:import('@playwright/test').Page)=>{
  await page.goto('/');
  await page.getByRole('tab',{name:/Conta/}).click();
  await page.getByRole('textbox',{name:'E-mail'}).fill(email);
  await page.getByLabel('Senha',{exact:true}).fill(password);
  await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await expect(page.getByText('Conectado com privacidade')).toBeVisible();
  await expect.poll(async()=>{
   const keys=await page.evaluate(()=>Object.keys(localStorage));
   return keys.some(key=>key.includes(':acknowledged'));
  }).toBe(true);
  await page.getByRole('tab',{name:/Músicas/}).click();
 };
 try{
  let page=await first.newPage();
  await login(page);
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await first.setOffline(true);
  await page.getByRole('button',{name:'♡ Favoritar',exact:true}).first().click();
  await expect(page.getByRole('button',{name:'♥ Favorita',exact:true})).toBeVisible();
  await page.getByRole('tab',{name:/Biblioteca/}).click();
  await page.getByRole('textbox',{name:'Nome da playlist'}).fill('Playlist sem rede');
  await page.getByRole('button',{name:'Criar playlist'}).click();
  await expect(page.getByRole('button',{name:/Playlist sem rede/})).toBeVisible();
  await expect.poll(()=>page.evaluate(id=>{
   const data=JSON.parse(localStorage.getItem(`entrefaixas:private:v1:${id}`)??'{}');
   return [data.favorites?.length,data.playlists?.length];
  },userId)).toEqual([1,1]);
  await page.close();
  page=await first.newPage();
  await page.goto('/');
  await expect(page.getByRole('button',{name:'♥ Favorita',exact:true})).toBeVisible();
  await first.setOffline(false);
  await expect.poll(async()=>{
   const {data}=await admin.from('user_library').select('data').eq('user_id',userId).maybeSingle();
   return [data?.data.favorites.length,data?.data.playlists.length];
  },{timeout:15000}).toEqual([1,1]);
  const otherPage=await second.newPage();
  await login(otherPage);
  await expect(otherPage.getByRole('button',{name:'♥ Favorita',exact:true})).toBeVisible();
  await otherPage.getByRole('tab',{name:/Biblioteca/}).click();
  await expect(otherPage.getByRole('button',{name:/Playlist sem rede/})).toBeVisible();
 } finally {
  await first.close();
  await second.close();
  await admin.auth.admin.deleteUser(userId);
 }
});
