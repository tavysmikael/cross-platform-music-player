export type Origin = 'local' | 'authorized' | 'rss';
export type DownloadState = 'none' | 'downloading' | 'complete' | 'failed';
export interface Media {
  id: string; kind: 'music' | 'podcast'; title: string; artist: string; album: string;
  uri: string; origin: Origin; license?: string; attribution?: string; source?: string;
  downloadable: boolean; localKey?: string; download: DownloadState; size?: number;
  showId?: string;
}
export interface Progress { seconds: number; duration: number; updatedAt: string }
export interface Playlist { id: string; name: string; trackIds: string[] }
export interface Library {
  media: Media[]; favorites: string[]; playlists: Playlist[];
  progress: Record<string, Progress>; subscriptions: { id: string; title: string; url: string }[];
  musicQueue: string[]; musicIndex: number; musicPosition: number;
}
export function availableOffline(item: Media, accessible: boolean): boolean {
  return accessible && !!item.localKey && (item.origin === 'local' || item.download === 'complete');
}
export function enqueue(queue: string[], item: Media, mode: 'next' | 'end', index: number): string[] {
  if (item.kind !== 'music') throw new Error('Episódios não pertencem à fila musical.');
  const result = [...queue];
  result.splice(mode === 'next' ? Math.max(0, index + 1) : result.length, 0, item.id);
  return result;
}
export function reorder(queue: string[], from: number, to: number): string[] {
  if (from < 0 || to < 0 || from >= queue.length || to >= queue.length) return queue;
  const result = [...queue]; const [id] = result.splice(from, 1); result.splice(to, 0, id!); return result;
}
export function episodeStatus(p?: Progress) {
  return !p || p.seconds === 0 ? 'não iniciado' : p.duration > 0 && p.seconds >= p.duration - 5 ? 'concluído' : 'em andamento';
}
export function mergeProgress(a: Record<string, Progress>, b: Record<string, Progress>) {
  const result = { ...a }; for (const [id, p] of Object.entries(b)) {
    if (!result[id] || p.updatedAt > result[id].updatedAt) result[id] = p;
  } return result;
}
