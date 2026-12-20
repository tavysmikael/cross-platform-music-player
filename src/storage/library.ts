import { recoverDownloads } from './recovery';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { initialLibrary } from '../library/catalog';
import type { Library } from '../library/model';
import { emptyPrivate, loadPrivate, savePrivate } from './private';
const key = 'entrefaixas:device:v1';
let writes = Promise.resolve();
export async function loadLibrary(): Promise<Library> {
 const raw=await AsyncStorage.getItem(key);const privateData=await loadPrivate(null)??emptyPrivate;
 if(!raw)return {...structuredClone(initialLibrary),...privateData};
 try {const data=JSON.parse(raw) as Library;if(!Array.isArray(data.media)||!Array.isArray(data.musicQueue))throw new Error('invalid');
 return {...structuredClone(initialLibrary),...data,...privateData,media:recoverDownloads(data.media)};
 } catch {throw new Error('Não foi possível ler a biblioteca. Seus dados foram preservados.');}
}
export function saveLibrary(data: Library,userId:string|null=null) {
 const {favorites,playlists,progress,...device}=data;
 const snapshot=JSON.stringify(device);
 writes=writes.catch(()=>{}).then(async()=>{await AsyncStorage.setItem(key,snapshot);await savePrivate(userId,{favorites,playlists,progress});});return writes;
}
