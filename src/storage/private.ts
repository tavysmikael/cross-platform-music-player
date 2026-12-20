import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Playlist, Progress } from '../library/model';
export interface PrivateData {favorites:string[];playlists:Playlist[];progress:Record<string,Progress>}
export const emptyPrivate: PrivateData={favorites:[],playlists:[],progress:{}};
export function privateKey(userId:string|null) {return `entrefaixas:private:v1:${userId??'guest'}`;}
export async function loadPrivate(userId:string|null):Promise<PrivateData|null> {
 const raw=await AsyncStorage.getItem(privateKey(userId));if(!raw)return null;
 const data=JSON.parse(raw) as PrivateData;if(!Array.isArray(data.favorites)||!Array.isArray(data.playlists)||!data.progress)throw new Error('Dados privados locais inválidos.');return data;
}
export async function savePrivate(userId:string|null,data:PrivateData) {await AsyncStorage.setItem(privateKey(userId),JSON.stringify(data));}
const acknowledgedKey = (userId: string) => `${privateKey(userId)}:acknowledged`;
export function loadAcknowledged(userId: string) {
 return AsyncStorage.getItem(acknowledgedKey(userId));
}
export function saveAcknowledged(userId: string, snapshot: string) {
 return AsyncStorage.setItem(acknowledgedKey(userId), snapshot);
}
export async function removePrivate(userId: string) {
 await AsyncStorage.multiRemove([privateKey(userId), acknowledgedKey(userId)]);
}
