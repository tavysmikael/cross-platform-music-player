import { readFileSync } from "node:fs";

import { test, expect } from '@playwright/test';
import { resolve } from 'node:path';
test('guest plays, imports, mixes a playlist, downloads and restarts offline',async({page:initialPage,context})=>{
 let page=initialPage;
 await page.goto('/');await expect(page.getByText('Entre no seu ritmo.')).toBeVisible();
 await page.getByRole('button',{name:'Ouvir demonstração ↗',exact:true}).click();
 await expect(page.getByRole('button',{name:'Pausar',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Expandir player'}).click();await expect(page.getByText(/Reproduzindo · 0:0/)).toBeVisible();
 await page.getByRole('button',{name:'Fechar player expandido'}).click();
 await page.getByRole('button',{name:'Baixar para ouvir offline'}).first().click();
 await expect(page.getByText('Download concluído e verificado neste dispositivo. ×')).toBeVisible();
 const chooser=page.waitForEvent('filechooser');await page.getByRole('button',{name:'Importar arquivo',exact:true}).click();await (await chooser).setFiles(resolve('public/audio/entre-luzes.wav'));
 await expect(page.getByText('entre-luzes',{exact:true})).toBeVisible();
 await page.getByRole('tab',{name:/Biblioteca/}).click();await page.getByRole('textbox',{name:'Nome da playlist'}).fill('Minha seleção');await page.getByRole('button',{name:'Criar playlist',exact:true}).click();await page.getByRole('button',{name:'Minha seleção · 0',exact:true}).click();
 await expect(page.getByRole('button',{name:'Ouvir Entre luzes',exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Editar faixas da playlist',exact:true}).click();
 await page.getByRole('button',{name:'Incluir na playlist',exact:true}).nth(1).click();
 await page.getByRole('button',{name:'Incluir na playlist',exact:true}).last().click();
 await expect(page.getByRole('button',{name:'Minha seleção · 2',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Concluir edição',exact:true}).click();
 await expect(page.getByRole('button',{name:'Ouvir Entre luzes',exact:true})).toHaveCount(0);
 await expect(page.getByRole('button',{name:'Ouvir Horizonte em movimento',exact:true})).toBeVisible();
 await expect(page.getByText('ONLINE AUTORIZADO · REQUER CONEXÃO',{exact:true})).toBeVisible();
 await expect(page.getByText('ARQUIVO LOCAL · ↓ OFFLINE NESTE DISPOSITIVO',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Todas as faixas',exact:true}).click();
 await page.screenshot({path:'test-results/desktop.png',fullPage:true});
 await page.getByRole('button',{name:'Ver fila musical',exact:true}).click();
 await expect(page.getByText('A seguir · fila musical',{exact:true})).toBeVisible();
 await page.evaluate(async()=>{await navigator.serviceWorker.ready;});
 await page.reload(); await expect(page.getByText('Entre no seu ritmo.')).toBeVisible();
 await page.close();await context.setOffline(true);page=await context.newPage();await page.goto('/');await expect(page.getByText('Entre no seu ritmo.')).toBeVisible();
 await page.getByRole('button',{name:'Ouvir demonstração ↗',exact:true}).click();await expect(page.getByRole('button',{name:'Pausar',exact:true})).toBeVisible();
 await page.getByRole('tab',{name:/Offline/}).click();await expect(page.getByText('ARQUIVO LOCAL · ↓ OFFLINE NESTE DISPOSITIVO',{exact:true})).toBeVisible();
 await page.getByRole('tab',{name:/Biblioteca/}).click();
 await page.getByRole('button',{name:'Minha seleção · 2',exact:true}).click();
 await page.getByRole('button',{name:'Ouvir Horizonte em movimento',exact:true}).click();
 await expect(page.getByText(/Este áudio não está disponível offline neste dispositivo/)).toBeVisible();
 await page.getByRole('button',{name:'Ouvir entre-luzes',exact:true}).click();
 await expect(page.getByRole('button',{name:'Pausar',exact:true})).toBeVisible();
});
test('mobile viewport, keyboard and account provider states',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/');await expect(page.getByText('Entre no seu ritmo.')).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
 await page.keyboard.press('Tab');await expect(page.locator(':focus')).toHaveCount(1);
 await page.getByRole('tab',{name:/Podcasts/}).click();await expect(page.getByText('Continuar ouvindo',{exact:true})).toBeVisible();
 await page.getByRole('textbox',{name:'URL RSS',exact:true}).fill('http://invalid.test/feed');await page.getByRole('button',{name:'Inscrever por RSS'}).click();await expect(page.getByText(/Use uma URL RSS HTTPS pública/)).toBeVisible();
 await page.getByRole('tab',{name:/Conta/}).click();await expect(page.getByRole('button',{name:'Google · configuração pendente'})).toBeDisabled();await expect(page.getByRole('button',{name:'Apple · configuração pendente'})).toBeDisabled();
 await page.screenshot({path:'test-results/mobile.png',fullPage:true});
});
test('podcast resume, licensed download and separate music queue',async({page,context})=>{
 const audio=resolve('public/audio/entre-luzes.wav');
 await page.route("https://feeds.example.test/rss",route=>route.fulfill({contentType:"application/rss+xml",headers:{"access-control-allow-origin":"*"},body:`<rss xmlns:podcast="https://podcastindex.org/namespace/1.0"><channel><title>Histórias de teste</title><podcast:license url="https://creativecommons.org/publicdomain/zero/1.0/">CC0</podcast:license><item><guid>episode-1</guid><title>Uma pausa</title><enclosure url="https://feeds.example.test/episode.wav" type="audio/wav"/></item></channel></rss>`}));

 const bytes=readFileSync(audio);
 await page.route("https://feeds.example.test/episode.wav",route=>{
  const headers={"access-control-allow-origin":"*","accept-ranges":"bytes"};
  const range=route.request().headers()["range"]?.match(/^bytes=([0-9]+)-([0-9]*)$/);
  if(!range)return route.fulfill({body:bytes,contentType:"audio/wav",headers});
  const start=Number(range[1]);const end=Math.min(bytes.length-1,range[2]?Number(range[2]):bytes.length-1);
  return route.fulfill({status:206,body:bytes.subarray(start,end+1),contentType:"audio/wav",headers:{...headers,"content-range":"bytes "+start+"-"+end+"/"+bytes.length}});
 });
 await page.goto('/');await page.getByRole('button',{name:'Ouvir demonstração ↗',exact:true}).click();
 await page.getByRole('tab',{name:/Podcasts/}).click();await page.getByRole('textbox',{name:'URL RSS',exact:true}).fill('https://feeds.example.test/rss');await page.getByRole('button',{name:'Inscrever por RSS',exact:true}).click();
 await page.getByRole('button',{name:'Ouvir Uma pausa',exact:true}).click();await page.getByRole('button',{name:'Expandir player',exact:true}).click();
 await expect(page.getByRole("button",{name:"Expandir player"})).toContainText("/ 0:24");

 await page.getByRole('textbox',{name:'Posição em segundos'}).fill('8');await page.getByRole('button',{name:'Ir para posição',exact:true}).click();
 await expect(page.getByText(/Reproduzindo · 0:0[89]/)).toBeVisible();

 await page.getByRole('button',{name:'Pausar',exact:true}).click();await expect(page.getByText(/em andamento · 0:0[89]/)).toBeVisible();
 await page.getByRole('button',{name:'Fechar player expandido',exact:true}).click();await page.getByRole('button',{name:'Baixar para ouvir offline',exact:true}).click();await expect(page.getByText('Download concluído e verificado neste dispositivo. ×')).toBeVisible();
 await page.reload();await page.getByRole('tab',{name:/Podcasts/}).click();await expect(page.getByText(/em andamento · 0:0[89]/)).toBeVisible();await page.getByRole('button',{name:'Ouvir Uma pausa',exact:true}).click();await page.getByRole('button',{name:'Expandir player'}).click();await expect(page.getByText(/Reproduzindo · 0:0[89]/)).toBeVisible();await page.getByRole('button',{name:'Fechar player expandido'}).click();
 await page.getByRole('button',{name:'Ver fila musical',exact:true}).click();await expect(page.getByText(/1\. Entre luzes$/)).toBeVisible();await expect(page.getByText('2. Uma pausa',{exact:true})).toHaveCount(0);
 await context.setOffline(true);await page.getByRole('button',{name:'Ouvir Uma pausa',exact:true}).click();await expect(page.getByRole('button',{name:'Pausar',exact:true})).toBeVisible();
});

test('a completed music track starts from zero after reload', async ({page}) => {
 await page.goto('/');
 const demo=page.getByRole('button',{name:'Ouvir demonstração ↗',exact:true});
 await demo.click();
 const player=page.getByRole('button',{name:'Expandir player'});
 await expect(player).toContainText('/ 0:24');
 await player.click();
 await page.getByRole('textbox',{name:'Posição em segundos'}).fill('23');
 await page.getByRole('button',{name:'Ir para posição',exact:true}).click();
 await expect(player).toContainText('0:24 / 0:24');
 await expect(page.getByRole('button',{name:'Reproduzir',exact:true})).toBeVisible();
 await page.reload();
 await demo.click();
 await expect(player).toContainText(/0:0[0-4] \/ 0:24/);
 await expect(page.getByRole('button',{name:'Pausar',exact:true})).toBeVisible();
});
