import { supabase } from './client';
import type { Playlist, Progress } from '../library/model';
export interface SyncData { favorites: string[]; playlists: Playlist[]; progress: Record<string, Progress> }
export async function readAccount(): Promise<SyncData> {
 if (!supabase) throw new Error('Supabase não configurado.');
 const { data, error } = await supabase.from('user_library').select('data').maybeSingle();
 if (error) throw error; return data?.data ?? { favorites: [], playlists: [], progress: {} };
}
export async function writeAccount(data: SyncData, expectedUser: string) {
 if (!supabase) throw new Error('Supabase não configurado.');
 const { data: user, error: authError } = await supabase.auth.getUser();
 if (authError || !user.user || user.user.id !== expectedUser) throw new Error('Entre novamente na conta.');
 const { error } = await supabase.from('user_library').upsert({ user_id: user.user.id, data, updated_at: new Date().toISOString() }); if (error) throw error;
}
