import { createClient, processLock } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';
import { config } from '../config';
WebBrowser.maybeCompleteAuthSession();
const secureStorage = {
 async getItem(key: string) { return SecureStore.getItemAsync(key); },
 async setItem(key: string, value: string) { await SecureStore.setItemAsync(key, value); },
 async removeItem(key: string) { await SecureStore.deleteItemAsync(key); },
};
export const supabase = config.supabaseUrl && config.supabaseKey ? createClient(config.supabaseUrl, config.supabaseKey, {
 auth: { storage: Platform.OS === 'web' ? AsyncStorage : secureStorage, autoRefreshToken: true,
 persistSession: true, detectSessionInUrl: false, flowType: 'pkce', lock: processLock },
}) : null;
export function redirectTo() { return Platform.OS === 'web' ? `${window.location.origin}/auth/callback` : Linking.createURL('auth/callback'); }
export async function oauth(provider: 'google' | 'apple') {
 if (!supabase) throw new Error('Configure o Supabase.');
 if (!(provider === 'google' ? config.googleEnabled : config.appleEnabled)) throw new Error('Provedor ainda não configurado neste ambiente.');
 const redirect = redirectTo();
 const { data, error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo: redirect, skipBrowserRedirect: true } });
 if (error) throw error;
 const result = await WebBrowser.openAuthSessionAsync(data.url, redirect);
 if (result.type === 'success') { const code = new URL(result.url).searchParams.get('code'); if (code) { const result = await supabase.auth.exchangeCodeForSession(code); if (result.error) throw result.error; } }
}
