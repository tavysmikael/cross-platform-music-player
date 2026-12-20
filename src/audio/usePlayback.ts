import { useAudioPlayer, useAudioPlayerStatus, setAudioModeAsync } from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import type { Library, Media } from '../library/model';
import { resolveFile } from '../storage/files';
export function usePlayback(library: Library, update: (fn: (l: Library) => Library) => void, report: (s: string) => void) {
 const player = useAudioPlayer(null, { updateInterval: 500 }); const status = useAudioPlayerStatus(player);
 const [current, setCurrent] = useState<Media | null>(null); const [repeat, setRepeat] = useState(false); const [shuffle, setShuffle] = useState(false);
 const currentRef = useRef<Media | null>(null); const token = useRef(0); const sleep = useRef<ReturnType<typeof setTimeout> | null>(null);
 useEffect(() => { void setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' }).catch(() => report('Não foi possível configurar o áudio em segundo plano.')); return () => { if(sleep.current) clearTimeout(sleep.current); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
 function snapshot() {
  const item = currentRef.current; if (!item) return;
  const seconds = player.currentTime; const duration = player.duration;
  update(l => {
   if(item.kind === 'podcast') return {...l, progress:{...l.progress,[item.id]:{seconds,duration,updatedAt:new Date().toISOString()}}};
   if(l.musicQueue[l.musicIndex] !== item.id) return l;
   return {...l,musicPosition:duration>0 && seconds>=duration ? 0 : seconds};
  });
 }
 async function play(item: Media, position?: number) {
  snapshot(); player.pause(); const request = ++token.current;
  try {
   const local = item.localKey ? await resolveFile(item.localKey) : null;
   if(request !== token.current) return;
   if(item.origin === 'local' && !local) throw new Error('Arquivo removido do armazenamento. Importe novamente.');
   const uri = local ?? item.uri;
   if(Platform.OS === 'web' && !navigator.onLine && !local) throw new Error('Este áudio não está disponível offline neste dispositivo.');
   currentRef.current = item; setCurrent(item); player.replace(uri); player.setPlaybackRate(item.kind === 'music' ? 1 : player.playbackRate); player.loop = item.kind === 'music' && repeat;
   const resume = position ?? (item.kind === 'podcast' ? library.progress[item.id]?.seconds ?? 0 : 0);
   if(resume > 0) await player.seekTo(resume);
   if(request !== token.current) return;
   player.play();
   if(Platform.OS !== 'web') player.setActiveForLockScreen(true, { title: item.title, artist: item.artist });
  } catch(error) { report(error instanceof Error ? error.message : 'Não foi possível reproduzir o áudio.'); }
 }
 function next(delta = 1) {
  if(currentRef.current?.kind === 'podcast') { void player.seekTo(Math.max(0, player.currentTime + delta * 15)); return; }
  const index = shuffle ? Math.floor(Math.random() * library.musicQueue.length) : library.musicIndex + delta;
  if(index < 0 || index >= library.musicQueue.length) { player.pause(); return; }
  const item = library.media.find(m => m.id === library.musicQueue[index]);
  if(item) { update(l => ({...l, musicIndex:index, musicPosition:0})); void play(item); }
 }
 useEffect(() => { if(status.didJustFinish){snapshot();if(currentRef.current?.kind==='podcast')player.pause();else if(!repeat)next();} }, [status.didJustFinish]); // eslint-disable-line react-hooks/exhaustive-deps
 useEffect(() => { if(!current) return; const timer = setInterval(snapshot, 3000); return () => clearInterval(timer); }, [current]); // eslint-disable-line react-hooks/exhaustive-deps
 useEffect(() => {
  if(Platform.OS !== 'web' || !current || !('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({ title: current.title, artist: current.artist, album: current.album });
  navigator.mediaSession.setActionHandler('play', () => player.play()); navigator.mediaSession.setActionHandler('pause', () => {player.pause(); snapshot();});
  navigator.mediaSession.setActionHandler('nexttrack', () => next()); navigator.mediaSession.setActionHandler('previoustrack', () => next(-1));
  return () => { for(const action of ['play','pause','nexttrack','previoustrack'] as const) navigator.mediaSession.setActionHandler(action,null); };
 }, [current, library.musicQueue, library.musicIndex]); // eslint-disable-line react-hooks/exhaustive-deps
 useEffect(()=>{if(status.error)report('Erro de mídia: '+status.error);},[status.error,report]);
 return { player, status, current, play, next, repeat, shuffle, setShuffle, toggleRepeat() { setRepeat(!repeat); player.loop = !repeat && current?.kind === 'music'; },
 toggle() { try { if(status.playing) { player.pause(); snapshot(); } else player.play(); } catch { report('Toque em reproduzir para autorizar o áudio.'); } },
 stop() {snapshot(); token.current++; player.pause(); currentRef.current=null; setCurrent(null);},
 setSleep(minutes: number) { if(sleep.current) clearTimeout(sleep.current); sleep.current = minutes ? setTimeout(() => { player.pause(); snapshot(); report('Temporizador: reprodução pausada.'); }, minutes * 60000) : null; },
 };
}
