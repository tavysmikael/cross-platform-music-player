import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import * as Crypto from 'expo-crypto';
import { config, copy } from '../src/config';
import { initialLibrary } from '../src/library/catalog';
import { availableOffline, enqueue, episodeStatus, reorder, type Library, type Media } from '../src/library/model';
import { loadLibrary, saveLibrary } from '../src/storage/library';
import { readBytes, removeFile, requestPersistence, resolveFile, storageInfo, storeFile } from '../src/storage/files';
import { usePlayback } from '../src/audio/usePlayback';
import { readMetadata } from '../src/storage/metadata';
import { fetchFeed } from '../src/podcasts/rss';
import { oauth, redirectTo, supabase } from '../src/auth/client';
import { emptyPrivate, loadAcknowledged, loadPrivate, removePrivate, saveAcknowledged } from '../src/storage/private';
import { readAccount, writeAccount } from '../src/auth/sync';

type Area = 'Músicas' | 'Podcasts' | 'Biblioteca' | 'Offline' | 'Conta';
const colors = { bg:'#101715', panel:'#19231f', line:'#34453a', text:'#f1f2e8', muted:'#b2bdb3', accent:'#d6ed98' };
const time = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2,'0')}`;
function Button({label, onPress, active=false, disabled=false}: {label:string; onPress:()=>void; active?:boolean; disabled?:boolean}) {
 return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({pressed}) => [s.button, active && s.activeButton, disabled && {opacity:0.45}, pressed && {opacity:0.65}]}><Text style={[s.buttonText,active && {color:colors.bg}]}>{label}</Text></Pressable>;
}
export default function Home() {
 const {width} = useWindowDimensions(); const desktop = width >= 900;
 const [library,setLibrary] = useState<Library>(structuredClone(initialLibrary));
 const libraryRef = useRef(library); const [ready,setReady] = useState(false); const [message,setMessage] = useState('');
 const [area,setArea] = useState<Area>('Músicas'); const [filter,setFilter] = useState('Todas'); const [search,setSearch] = useState('');
 const [expanded,setExpanded] = useState(false); const [queue,setQueue] = useState(false);
 const [accessible,setAccessible] = useState<Record<string,boolean>>({}); const [rss,setRss] = useState(''); const [busy,setBusy] = useState(false);
 const [email,setEmail] = useState(''); const [password,setPassword] = useState(''); const [user,setUser] = useState<string|null>(null);
 const [deleteText,setDeleteText] = useState(''); const [online,setOnline] = useState(true); const [storage,setStorage] = useState('');
 const [playlistName,setPlaylistName] = useState(''); const [selectedPlaylist,setSelectedPlaylist] = useState<string|null>(null);
 const [editingPlaylist,setEditingPlaylist] = useState(false);
 const [origin,setOrigin] = useState('Todas');const [seek,setSeek]=useState('');
 const owner=useRef<string|null>(null);const accountLoading=useRef(false);const authGeneration=useRef(0);const [accountVersion,setAccountVersion]=useState(0);
 const syncedSnapshot=useRef('');
 const syncing=useRef(false);
 const update = useCallback((fn:(l:Library)=>Library) => setLibrary(l => { const result = fn(l); libraryRef.current=result; return result; }),[]);
 const playback = usePlayback(library,update,setMessage);
 useEffect(() => { void loadLibrary().then(async l => {
  const entries = await Promise.all(l.media.map(async m => [m.id, !!m.localKey && !!await resolveFile(m.localKey)] as const));
  setAccessible(Object.fromEntries(entries)); libraryRef.current=l; setLibrary(l); setReady(true);
 }).catch(error=>setMessage(String(error))); },[]);
 useEffect(() => { if(ready&&!accountLoading.current) void saveLibrary(library,owner.current).catch(()=>setMessage('Não foi possível salvar. Verifique o espaço disponível.')); },[library,ready]);
 useEffect(() => {
  if(Platform.OS !== 'web') return;
  const refresh = () => setOnline(navigator.onLine); refresh();
  window.addEventListener('online',refresh); window.addEventListener('offline',refresh);
  const persist = () => { if(ready&&!accountLoading.current) void saveLibrary(libraryRef.current,owner.current); };
  window.addEventListener('pagehide',persist);
  return () => {window.removeEventListener('online',refresh);window.removeEventListener('offline',refresh);window.removeEventListener('pagehide',persist);};
 },[ready]);
 useEffect(() => {
  const sub = AppState.addEventListener('change', state=> { if(state !== 'active' && ready&&!accountLoading.current) void saveLibrary(libraryRef.current,owner.current); }); return ()=>sub.remove();
 },[ready]);
 useEffect(() => {
  if(!supabase||!ready) return;
  const {data} = supabase.auth.onAuthStateChange((_event,session)=> {
   const next=session?.user.id??null;
   if(owner.current===next)return;
   const generation=++authGeneration.current;accountLoading.current=true;
   playback.stop();owner.current=next;setUser(next);setSelectedPlaylist(null);
   update(l=>({...l,...emptyPrivate}));
   // Leave the auth callback before calling APIs: Supabase serializes auth with a lock.
   setTimeout(()=>{void (async()=>{
    let privateData=await loadPrivate(next);
    let acknowledged=next ? await loadAcknowledged(next) : null;
    if(next && (!privateData || acknowledged===null || JSON.stringify(privateData)===acknowledged)){
     try{
      privateData=await readAccount();
      acknowledged=JSON.stringify(privateData);
      if(generation===authGeneration.current)await saveAcknowledged(next,acknowledged);
     }catch{
      if(generation===authGeneration.current)setMessage('Sem conexão com a conta. Seus dados locais continuam disponíveis.');
     }
    }
    if(generation!==authGeneration.current)return;
    syncedSnapshot.current=acknowledged??JSON.stringify(privateData??emptyPrivate);
    update(l=>({...l,...(privateData??emptyPrivate)}));accountLoading.current=false;setAccountVersion(v=>v+1);
   })().catch(()=>{if(generation===authGeneration.current){accountLoading.current=false;setMessage('Não foi possível carregar os dados desta conta.');}});},0);
  }); return ()=>data.subscription.unsubscribe();
 },[ready]); // eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>{
  if(!user||accountLoading.current||!online)return;
  let cancelled=false;
  const sync=()=>{
   if(cancelled||owner.current!==user||accountLoading.current||syncing.current)return;
   const {favorites,playlists,progress}=libraryRef.current;
   const data={favorites,playlists,progress};
   const snapshot=JSON.stringify(data);
   if(syncedSnapshot.current===snapshot)return;
   syncing.current=true;
   void writeAccount(data,user).then(async()=>{
    if(owner.current===user){
     await saveAcknowledged(user,snapshot);
     if(owner.current===user)syncedSnapshot.current=snapshot;
    }
   }).catch(()=>{
    if(!cancelled)setMessage('Sincronização pendente. Nova tentativa automática em até 30 segundos.');
   }).finally(()=>{syncing.current=false;});
  };
  const debounce=setTimeout(sync,1500);const retry=setInterval(sync,30000);
  return()=>{cancelled=true;clearTimeout(debounce);clearInterval(retry);};
 },[user,online,library.favorites,library.playlists,library.progress,accountVersion]);
 async function task(action:()=>Promise<void>) { setBusy(true); try {await action();} catch(e) {setMessage(e instanceof Error?e.message:String(e));} finally {setBusy(false);} }
 async function importFile() {
  await task(async()=> {
   // Android grants access to the selected content URI. In Expo Go its picker
   // cache is outside the app-scoped FileSystem directory.
   const result = await DocumentPicker.getDocumentAsync({
    type:'audio/*',copyToCacheDirectory:Platform.OS !== 'android',multiple:true,
   });
   if(result.canceled) return;
   for(const asset of result.assets) {
    if(asset.mimeType && !asset.mimeType.startsWith('audio/')) throw new Error('Selecione um arquivo de áudio compatível.');
    // Content hash catches renamed duplicates. File bytes never leave this device.
    const bytes=await readBytes(asset.uri);
    const digest=await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256,new Uint8Array(bytes).buffer);const id=`local:${Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')}`;
    if(libraryRef.current.media.some(m=>m.id===id)) {if(!await resolveFile(id)){await storeFile(id,asset.uri,bytes);update(l=>({...l,media:l.media.map(m=>m.id===id?{...m,localKey:id,download:'complete'}:m)}));setAccessible(a=>({...a,[id]:true}));setMessage('Arquivo restaurado neste dispositivo.');}else setMessage('Este arquivo já está na biblioteca.');continue;}
    const size=await storeFile(id,asset.uri,bytes); const tags=await readMetadata(bytes);
    const item:Media={id,kind:'music',title:tags.title??asset.name.replace(/\.[^.]+$/,''),artist:tags.artist??'Artista desconhecido',album:tags.album??'Arquivos pessoais',uri:'',origin:'local',download:'complete',downloadable:false,localKey:id,size};
    update(l=>({...l,media:[...l.media,item]}));setAccessible(a=>({...a,[id]:true}));setMessage('Arquivo importado. Ele permanece apenas neste dispositivo.');
   }
  });
 }
 async function download(item:Media) {
  if(!item.downloadable || item.download==='downloading') return;
  update(l=>({...l,media:l.media.map(m=>m.id===item.id?{...m,download:'downloading'}:m)}));
  await task(async()=> { try {
   const size=await storeFile(item.id,item.uri);
   update(l=>({...l,media:l.media.map(m=>m.id===item.id?{...m,localKey:item.id,download:'complete',size}:m)}));setAccessible(a=>({...a,[item.id]:true}));
   setMessage('Download concluído e verificado neste dispositivo.');
  } catch(e) { update(l=>({...l,media:l.media.map(m=>m.id===item.id?{...m,download:'failed'}:m)}));throw e;} });
 }
 async function removeDownload(item:Media) { await task(async()=>{if(!item.localKey)return;await removeFile(item.localKey);setAccessible(a=>({...a,[item.id]:false}));update(l=>({...l,media:l.media.map(m=>m.id===item.id?{...m,localKey:undefined,download:'none'}:m)}));}); }
 function favorite(id:string) { update(l=>({...l,favorites:l.favorites.includes(id)?l.favorites.filter(x=>x!==id):[...l.favorites,id]})); }
 function start(item:Media) {
  if(item.kind==='music') {
   const index=library.musicQueue.indexOf(item.id);
   update(l=>({...l,musicQueue:index<0?[...l.musicQueue,item.id]:l.musicQueue,musicIndex:index<0?l.musicQueue.length:index,musicPosition:l.musicQueue[l.musicIndex]===item.id?l.musicPosition:0}));
  }
  void playback.play(item,item.kind==='music' && library.musicQueue[library.musicIndex]===item.id?library.musicPosition:undefined);
 }
 function addQueue(item:Media,mode:'next'|'end') { setQueue(true);update(l=>({...l,musicQueue:enqueue(l.musicQueue,item,mode,l.musicIndex)})); }
 async function subscribe() { await task(async()=>{const feed=await fetchFeed(rss);update(l=>({...l,subscriptions:[...l.subscriptions.filter(s=>s.id!==feed.url),{id:feed.url,title:feed.title,url:feed.url}],media:[...l.media.filter(m=>m.showId!==feed.url),...feed.episodes]}));setRss('');setMessage('Programa adicionado. Downloads são habilitados apenas quando o feed declara licença compatível.');}); }
 async function auth(action:'login'|'signup'|'reset'|'update') {
  await task(async()=>{ if(!supabase)throw new Error('Configure as variáveis públicas do Supabase para habilitar contas.');
   const result=action==='login'?await supabase.auth.signInWithPassword({email,password}):action==='signup'?await supabase.auth.signUp({email,password,options:{emailRedirectTo:redirectTo()}}):action==='update'?await supabase.auth.updateUser({password}):await supabase.auth.resetPasswordForEmail(email,{redirectTo:redirectTo()});
   if(result.error)throw result.error;setPassword('');setMessage(action==='signup'?'Verifique seu e-mail para confirmar o cadastro.':action==='reset'?'Se o e-mail estiver cadastrado, você receberá instruções.':'Operação concluída.');
  });
 }
 const music=library.media.filter(m=>m.kind==='music'); const podcasts=library.media.filter(m=>m.kind==='podcast');
 const playlist=library.playlists.find(p=>p.id===selectedPlaylist);
 const items=(area==='Podcasts'?podcasts:area==='Offline'?library.media:music).filter(m=>
  (!playlist||editingPlaylist||playlist.trackIds.includes(m.id)) &&
  (area!=='Offline'||availableOffline(m,!!accessible[m.id])) && (origin==='Todas'||m.origin===origin) &&
  (filter!=='Favoritas'||library.favorites.includes(m.id)) && (filter!=='Baixadas'||availableOffline(m,!!accessible[m.id])) &&
  `${m.title} ${m.artist} ${m.album}`.toLowerCase().includes(search.toLowerCase()));
 const current=playback.current;
 const nav=(['Músicas','Podcasts','Biblioteca','Offline','Conta'] as Area[]).map((item,index)=><Pressable key={item} accessibilityRole="tab" accessibilityState={{selected:area===item}} onPress={()=>{setArea(item);setFilter('Todas');setSelectedPlaylist(null);setOrigin('Todas');}} style={[s.navItem,!desktop&&{flex:1,paddingVertical:7,paddingHorizontal:2,flexDirection:"column",gap:2},area===item&&s.navActive]}><Text style={[s.navIcon,area===item&&{color:colors.accent}]}>{['◉','◌','▤','↓','○'][index]}</Text><Text style={[s.navLabel,!desktop&&{fontSize:10},area===item&&{color:colors.text}]}>{item}</Text></Pressable>);
 return <SafeAreaView style={s.root}>
  <View style={[s.shell,desktop&&{flexDirection:'row'}]}>
   {desktop&&<View style={s.sidebar}><Text style={s.brand}>{config.displayName}<Text style={{color:colors.accent}}>↗</Text></Text><Text style={s.eyebrow}>SEU TEMPO. SEU SOM.</Text><View style={{height:48}}/>{nav}<View style={{flex:1}}/><Text style={s.subtle}>{copy.sidebarNote}</Text><Text style={[s.eyebrow,{marginTop:24}]}>EDIÇÃO 001 · NOME PROVISÓRIO</Text></View>}
   <View style={{flex:1}}>
    <ScrollView contentContainerStyle={[s.content,desktop&&{padding:40}]}>
     <View style={s.topline}><Text style={s.eyebrow}>{desktop?'BIBLIOTECA PESSOAL':config.displayName.toUpperCase()}</Text><Text style={s.subtle}>{online?'● Neste dispositivo':'○ Sem conexão'} · {user?'Conta conectada':'Modo convidado'}</Text></View>
     {!online&&<Text role="status" style={s.notice}>{copy.noNetwork}</Text>}
     {!!message&&<Pressable accessibilityRole="button" accessibilityLabel="Dispensar mensagem" onPress={()=>setMessage('')}><Text role="status" style={s.notice}>{message} ×</Text></Pressable>}
     {!ready?<View style={s.card}><ActivityIndicator color={colors.accent}/><Text style={s.text}>{copy.loading}</Text></View>:<>
      <View style={s.headingRow}><View><Text style={s.eyebrow}>UM ESPAÇO PARA ESCUTAR</Text><Text style={s.title}>{area==='Músicas'?'Entre no seu ritmo.':area==='Podcasts'?'Boas conversas.':area==='Biblioteca'?'Tudo o que é seu.':area==='Offline'?'Leve o som com você.':'Sua conta.'}</Text></View>{area!=='Conta'&&<Button label={copy.import} onPress={()=>void importFile()}/>}</View>
      {area==='Músicas'&&<View style={[s.hero,desktop&&{flexDirection:'row'}]}><View style={{flex:1,gap:16}}><Text style={[s.eyebrow,{color:colors.bg}]}>PRIMEIRO PLAY · SEM CADASTRO</Text><Text style={s.heroTitle}>{copy.heroTitle}</Text><Text style={s.heroDescription}>{copy.heroDescription}</Text><View style={s.row}><Button label="Ouvir demonstração ↗" active onPress={()=>start(music[0]!)}/><Text style={{color:colors.bg}}>Entre luzes · composição original</Text></View></View><View accessibilityElementsHidden style={s.art}><View style={s.orbit}/><View style={[s.orbit,{width:145,height:145}]}/><View style={[s.orbit,{width:80,height:80,backgroundColor:colors.bg}]}/><Text style={s.artLetter}>e</Text></View></View>}
      {area==='Conta'?<View style={[s.card,{maxWidth:640,gap:16}]}><Text style={s.sectionTitle}>{user?'Conectado com privacidade':'Seu som, em outros dispositivos.'}</Text><Text style={s.subtle}>Arquivos, downloads e fila ficam neste dispositivo. Favoritos, playlists e progresso da conta são sincronizados. Dados do modo convidado só são importados com sua ação explícita.</Text>{!supabase&&<Text style={s.notice}>Contas indisponíveis: Supabase não configurado. Você pode usar o player sem cadastro.</Text>}
       {!user?<><TextInput style={s.input} accessibilityLabel="E-mail" placeholder="E-mail" placeholderTextColor={colors.muted} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address"/><TextInput style={s.input} accessibilityLabel="Senha" placeholder="Senha (mínimo de 8 caracteres)" placeholderTextColor={colors.muted} value={password} onChangeText={setPassword} secureTextEntry/><View style={s.row}><Button label="Entrar" active disabled={!supabase||busy} onPress={()=>void auth('login')}/><Button label="Criar conta" disabled={!supabase||busy||password.length<8} onPress={()=>void auth('signup')}/><Button label="Recuperar senha" disabled={!supabase||busy} onPress={()=>void auth('reset')}/></View><Button label={config.googleEnabled?'Continuar com Google':'Google · configuração pendente'} disabled={!supabase||!config.googleEnabled} onPress={()=>void task(async()=>oauth('google'))}/><Button label={config.appleEnabled?'Continuar com Apple':'Apple · configuração pendente'} disabled={!supabase||!config.appleEnabled} onPress={()=>void task(async()=>oauth('apple'))}/></>:<>
       <Text style={s.notice}>A sincronização retenta a cada 30 segundos. Conflitos: última gravação confirmada vence por biblioteca. Arquivos e fila nunca são enviados. Importar os dados do convidado substitui os dados compatíveis da conta.</Text>
       <Button label="Importar explicitamente dados do modo convidado" onPress={()=>void task(async()=>{const guest=await loadPrivate(null);if(!guest)throw new Error('Nenhum dado do convidado para importar.');await writeAccount(guest,user!);update(l=>({...l,...guest}));setMessage('Dados do convidado importados.');})}/>
       <Button label="Buscar cópia da conta neste dispositivo" onPress={()=>void task(async()=>{const data=await readAccount();update(l=>({...l,...data}));setMessage('Cópia recebida.');})}/>
       <TextInput style={s.input} accessibilityLabel="Nova senha" placeholder="Nova senha após recuperação" placeholderTextColor={colors.muted} value={password} onChangeText={setPassword} secureTextEntry/><Button label="Atualizar senha" disabled={password.length<8} onPress={()=>void auth('update')}/>
       <Button label="Sair e limpar dados privados deste dispositivo" onPress={()=>void task(async()=>{playback.stop();const {error}=await supabase!.auth.signOut();if(error)throw error;if(user)await removePrivate(user);})}/>
       <Text style={s.subtle}>Exclusão irreversível: digite EXCLUIR para remover sua conta e todos os dados associados no servidor.</Text><TextInput style={s.input} accessibilityLabel="Confirmação de exclusão" value={deleteText} onChangeText={setDeleteText}/><Button label="Excluir conta e dados" disabled={deleteText!=='EXCLUIR'} onPress={()=>void task(async()=>{const {error}=await supabase!.rpc('delete_own_account');if(error)throw error;if(user)await removePrivate(user);await supabase!.auth.signOut();playback.stop();setDeleteText('');})}/>
       </>}
      </View>:<>
       {area==='Podcasts'&&<><View style={s.card}><Text style={s.sectionTitle}>Continuar ouvindo</Text>{podcasts.filter(m=>episodeStatus(library.progress[m.id])==='em andamento').map(m=><Button key={m.id} label={`${m.title} · ${time(library.progress[m.id]!.seconds)}`} onPress={()=>start(m)}/>)}{!podcasts.some(m=>episodeStatus(library.progress[m.id])==='em andamento')&&<Text style={s.subtle}>Suas próximas histórias continuam de onde você parou.</Text>}</View><View style={[s.card,{gap:12}]}><Text style={s.sectionTitle}>Seus programas · {library.subscriptions.length}</Text><TextInput accessibilityLabel="URL RSS" style={s.input} placeholder="https://exemplo.com/feed.xml" placeholderTextColor={colors.muted} value={rss} onChangeText={setRss} autoCapitalize="none"/><Button label="Inscrever por RSS" disabled={busy||!rss} onPress={()=>void subscribe()}/>{library.subscriptions.map(show=><Text style={s.text} key={show.id}>{show.title}</Text>)}</View></>}
       {area==='Offline'&&<View style={s.card}><Text style={s.sectionTitle}>Armazenamento neste dispositivo</Text><Text style={s.subtle}>A disponibilidade é verificada no arquivo, não no cadastro. O navegador pode remover dados sob pressão de espaço. Arquivos pessoais nunca são enviados.</Text><View style={s.row}><Button label="Consultar espaço" onPress={()=>void task(async()=>{const info=await storageInfo();setStorage(info?`${Math.round((info.usage??0)/1048576)} MB usados de ${Math.round((info.quota??0)/1048576)} MB`:'Estimativa indisponível');})}/><Button label="Solicitar persistência" onPress={()=>void task(async()=>{setMessage(await requestPersistence()?'Persistência concedida.':'Persistência não concedida pelo navegador.');})}/></View><Text style={s.subtle}>{storage}</Text><View style={s.row}>{['Todas','Músicas','Podcasts'].map(kind=><Button key={kind} label={kind} active={filter===kind} onPress={()=>setFilter(kind)}/>)}</View></View>}
       {area==='Biblioteca'&&<View style={[s.card,{gap:12}]}><Text style={s.sectionTitle}>Playlists · só músicas</Text><View style={s.row}><TextInput accessibilityLabel="Nome da playlist" style={[s.input,{flex:1}]} placeholder="Uma nova seleção" placeholderTextColor={colors.muted} value={playlistName} onChangeText={setPlaylistName}/><Button label="Criar playlist" disabled={!playlistName.trim()} onPress={()=>{update(l=>({...l,playlists:[...l.playlists,{id:Crypto.randomUUID(),name:playlistName.trim(),trackIds:[]}]}));setPlaylistName('');}}/></View><View style={s.row}><Button label="Todas as faixas" active={!selectedPlaylist} onPress={()=>setSelectedPlaylist(null)}/>{library.playlists.map(p=><Button key={p.id} label={`${p.name} · ${p.trackIds.length}`} active={p.id===selectedPlaylist} onPress={()=>{setSelectedPlaylist(p.id);setEditingPlaylist(false);}}/>)}</View><Text style={s.subtle}>Abra uma playlist para ouvir sua seleção ou editar as faixas. {music.length} músicas · {new Set(music.map(m=>m.artist)).size} artistas · {new Set(music.map(m=>m.album)).size} álbuns.</Text></View>}
       <View style={s.headingRow}><Text style={s.sectionTitle}>{area==='Podcasts'?'Episódios':playlist?.name??(area==='Offline'?'Disponível aqui':'Sua seleção')} <Text style={s.subtle}> / {items.length.toString().padStart(2,'0')}</Text></Text><View style={s.row}>{playlist&&<Button label={editingPlaylist?'Concluir edição':'Editar faixas da playlist'} onPress={()=>setEditingPlaylist(!editingPlaylist)}/>}<Button label="Ver fila musical" onPress={()=>setQueue(!queue)}/></View></View>
       <TextInput style={s.input} accessibilityLabel="Buscar na biblioteca" value={search} onChangeText={setSearch} placeholder="Buscar faixa, artista ou álbum" placeholderTextColor={colors.muted}/>
       <View style={[s.row,{marginVertical:16}]}>{['Todas','Favoritas','Baixadas'].map(f=><Button label={f} key={f} active={filter===f} onPress={()=>setFilter(f)}/>)}</View><View style={[s.row,{marginBottom:16}]}>{[['Todas','Todas as origens'],['local','Arquivo local'],['authorized','Online autorizado'],['rss','RSS']].map(([value,label])=><Button key={value} label={label!} active={origin===value} onPress={()=>setOrigin(value!)}/>)}</View>
       {items.filter(m=>area!=='Offline'||filter!=='Músicas'&&filter!=='Podcasts'||m.kind===(filter==='Músicas'?'music':'podcast')).map((item,index)=><View key={item.id} style={s.track}><View style={[s.cover,item.kind==='podcast'&&{backgroundColor:'#d6bbaa'}]}><Text style={s.coverText}>{item.kind==='podcast'?'◌':String(index+1).padStart(2,'0')}</Text></View><View style={{flex:1,minWidth:150,gap:6}}><Text style={s.trackTitle}>{item.title}</Text><Text style={s.subtle}>{item.artist} · {item.album}</Text><Text style={s.badge}>{item.origin==='local'?'ARQUIVO LOCAL':item.origin==='rss'?'EPISÓDIO RSS':'ONLINE AUTORIZADO'} · {availableOffline(item,!!accessible[item.id])?'↓ OFFLINE NESTE DISPOSITIVO':'REQUER CONEXÃO'}</Text>{item.kind==='podcast'&&<Text style={s.subtle}>{episodeStatus(library.progress[item.id])} · {time(library.progress[item.id]?.seconds??0)}</Text>}<Text style={s.attribution}>{item.attribution??'Arquivo pessoal / conteúdo do feed original'}</Text><View style={s.row}>
       {item.kind==='music'&&<><Button label={library.favorites.includes(item.id)?'♥ Favorita':'♡ Favoritar'} onPress={()=>favorite(item.id)}/><Button label="Tocar a seguir" onPress={()=>addQueue(item,'next')}/><Button label="Adicionar ao fim da fila" onPress={()=>addQueue(item,'end')}/>{playlist&&editingPlaylist&&<Button label={playlist.trackIds.includes(item.id)?'Remover da playlist':'Incluir na playlist'} onPress={()=>update(l=>({...l,playlists:l.playlists.map(p=>p.id===playlist.id?{...p,trackIds:p.trackIds.includes(item.id)?p.trackIds.filter(id=>id!==item.id):[...p.trackIds,item.id]}:p)}))}/>}</>}
       {item.downloadable&&!accessible[item.id]&&<Button label={item.download==='downloading'?'Baixando…':item.download==='failed'?'Tentar download novamente':'Baixar para ouvir offline'} disabled={item.download==='downloading'} onPress={()=>void download(item)}/>}{accessible[item.id]&&item.origin!=='local'&&<Button label="Remover download" onPress={()=>void removeDownload(item)}/>}</View></View><Button label={`Ouvir ${item.title}`} active onPress={()=>start(item)}/></View>)}
       {!items.length&&<View style={s.card}><Text style={s.sectionTitle}>{copy.empty}</Text><Text style={s.subtle}>Importe um arquivo, ajuste os filtros ou adicione um programa RSS.</Text></View>}
      </>}
      {queue&&<View style={[s.card,{gap:12}]}><Text style={s.sectionTitle}>A seguir · fila musical</Text><Text style={s.subtle}>Episódios não modificam esta fila. Alterações não interrompem o áudio atual.</Text>{library.musicQueue.map((id,index)=>{const m=music.find(m=>m.id===id);return <View key={`${id}:${index}`} style={s.row}><Text style={[s.text,{flex:1}]}>{index===library.musicIndex?'● ':''}{index+1}. {m?.title??'Faixa indisponível'}</Text><Button label={`Subir item ${index+1}`} disabled={index===0} onPress={()=>update(l=>({...l,musicQueue:reorder(l.musicQueue,index,index-1),musicIndex:l.musicIndex===index?index-1:l.musicIndex===index-1?index:l.musicIndex}))}/><Button label={`Descer item ${index+1}`} disabled={index===library.musicQueue.length-1} onPress={()=>update(l=>({...l,musicQueue:reorder(l.musicQueue,index,index+1),musicIndex:l.musicIndex===index?index+1:l.musicIndex===index+1?index:l.musicIndex}))}/><Button label={`Remover item ${index+1}`} disabled={index===library.musicIndex} onPress={()=>update(l=>({...l,musicQueue:l.musicQueue.filter((_,i)=>i!==index),musicIndex:index<l.musicIndex?l.musicIndex-1:l.musicIndex}))}/></View>;})}</View>}
      <View style={s.footer}><Text style={s.eyebrow}>MENOS RUÍDO. MAIS ESCUTA.</Text><Text style={s.subtle}>Sua biblioteca não precisa de uma conta para ser sua.</Text></View>
     </>}
    </ScrollView>
    {current&&<View style={s.mini}><Pressable accessibilityRole="button" accessibilityLabel="Expandir player" onPress={()=>setExpanded(!expanded)} style={{flex:1}}><Text style={s.trackTitle}>{current.title}</Text><Text style={s.subtle}>{current.kind==='podcast'?'Podcast':'Música'} · {time(playback.status.currentTime)} / {time(playback.status.duration)}</Text></Pressable><Button label={playback.status.playing?copy.pause:copy.play} active onPress={()=>playback.toggle()}/><Button label="Próximo" onPress={()=>playback.next()}/><Button label="Fila" onPress={()=>{setQueue(!queue);setExpanded(true);}}/>
    {expanded&&<View style={[s.expanded,{width:desktop?480:width-32}]}><Text style={s.eyebrow}>AGORA, SÓ O SOM</Text><Text style={s.title}>{current.title}</Text><Text style={s.subtle}>{current.artist}</Text><Text style={s.text}>{playback.status.isBuffering?'Carregando áudio…':playback.status.playing?'Reproduzindo':'Pausado'} · {time(playback.status.currentTime)}</Text><View style={s.row}><TextInput accessibilityLabel="Posição em segundos" style={[s.input,{width:150}]} placeholder="Segundos" placeholderTextColor={colors.muted} keyboardType="numeric" value={seek} onChangeText={setSeek}/><Button label="Ir para posição" disabled={!seek||!Number.isFinite(Number(seek))} onPress={()=>void playback.player.seekTo(Math.max(0,Math.min(playback.player.duration,Number(seek))))}/></View><View style={s.row}><Button label="Voltar 15s" onPress={()=>void playback.player.seekTo(Math.max(0,playback.player.currentTime-15))}/><Button label="Avançar 15s" onPress={()=>void playback.player.seekTo(Math.min(playback.player.duration,playback.player.currentTime+15))}/><Button label="Faixa anterior" onPress={()=>playback.next(-1)}/></View>{current.kind==='music'?<View style={s.row}><Button label="Repetir" active={playback.repeat} onPress={()=>playback.toggleRepeat()}/><Button label="Aleatório" active={playback.shuffle} onPress={()=>playback.setShuffle(!playback.shuffle)}/></View>:<View style={s.row}>{[1,1.25,1.5,2].map(rate=><Button key={rate} label={`${rate}×`} onPress={()=>{playback.player.setPlaybackRate(rate);}}/>)}</View>}<View style={s.row}><Button label="Dormir em 15 min" onPress={()=>{playback.setSleep(15);setMessage('Temporizador ativado por 15 minutos.');}}/><Button label="Cancelar temporizador" onPress={()=>playback.setSleep(0)}/></View><Button label="Fechar player expandido" onPress={()=>setExpanded(false)}/></View>}
    </View>}
    {!desktop&&<View style={s.bottomNav}>{nav}</View>}
   </View>
  </View>
 </SafeAreaView>;
}
const s=StyleSheet.create({
 root:{flex:1,backgroundColor:colors.bg},shell:{flex:1},sidebar:{width:245,padding:24,borderRightWidth:1,borderRightColor:colors.line},brand:{fontSize:25,fontWeight:'700',color:colors.text,letterSpacing:-1},eyebrow:{fontSize:10,fontWeight:'700',letterSpacing:2,color:colors.muted},navItem:{padding:15,flexDirection:'row',alignItems:'center',gap:12,borderRadius:12},navActive:{backgroundColor:colors.panel},navIcon:{fontSize:24,color:colors.muted},navLabel:{fontSize:13,color:colors.muted,fontWeight:'600'},bottomNav:{flexDirection:'row',justifyContent:'space-around',borderTopWidth:1,borderColor:colors.line,paddingVertical:6},content:{padding:20,paddingBottom:60,gap:18},topline:{flexDirection:'row',justifyContent:'space-between',gap:12,flexWrap:'wrap',paddingBottom:14,borderBottomWidth:1,borderColor:colors.line},headingRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:16,flexWrap:'wrap',marginTop:16},title:{fontSize:36,color:colors.text,fontWeight:'600',letterSpacing:-1.5,marginTop:10},text:{color:colors.text,fontSize:14},subtle:{color:colors.muted,fontSize:12,lineHeight:20},sectionTitle:{fontSize:21,color:colors.text,fontWeight:'600',letterSpacing:-0.5},button:{paddingHorizontal:14,paddingVertical:11,borderWidth:1,borderColor:colors.line,borderRadius:24,alignSelf:'flex-start'},activeButton:{backgroundColor:colors.accent,borderColor:colors.accent},buttonText:{color:colors.text,fontSize:12,fontWeight:'600'},hero:{backgroundColor:colors.accent,padding:30,borderRadius:18,overflow:'hidden',gap:24,marginVertical:16},heroTitle:{color:colors.bg,fontSize:46,fontWeight:'600',letterSpacing:-2,lineHeight:50},heroDescription:{color:'#30412c',fontSize:14,lineHeight:23},row:{flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap'},art:{width:230,height:230,alignItems:'center',justifyContent:'center'},orbit:{position:'absolute',width:225,height:225,borderRadius:200,borderColor:colors.bg,borderWidth:1},artLetter:{fontSize:62,color:colors.accent,fontWeight:'600'},card:{backgroundColor:colors.panel,padding:22,borderRadius:14,gap:12},input:{borderWidth:1,borderColor:colors.line,borderRadius:10,padding:14,color:colors.text,fontSize:14,minHeight:48},track:{borderBottomWidth:1,borderColor:colors.line,paddingVertical:22,flexDirection:'row',gap:16,alignItems:'flex-start',flexWrap:'wrap'},cover:{width:62,height:70,borderRadius:8,backgroundColor:'#b9c3aa',alignItems:'center',justifyContent:'center'},coverText:{fontSize:25,color:colors.bg},trackTitle:{fontSize:15,color:colors.text,fontWeight:'600'},badge:{fontSize:9,color:colors.accent,letterSpacing:1.1,fontWeight:'700'},attribution:{fontSize:10,color:colors.muted},notice:{padding:14,borderWidth:1,borderColor:colors.accent,borderRadius:10,color:colors.text,fontSize:13,lineHeight:21},footer:{paddingVertical:35,gap:8},mini:{borderTopWidth:1,borderColor:colors.line,backgroundColor:colors.panel,padding:16,flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap'},expanded:{position:'absolute',bottom:90,right:16,padding:24,backgroundColor:'#24332b',borderRadius:20,borderWidth:1,borderColor:colors.line,gap:20},
});
