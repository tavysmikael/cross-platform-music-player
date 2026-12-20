import { get, set, del, keys } from 'idb-keyval';
const prefix = 'entrefaixas:file:';
const urls = new Map<string, string>();
export async function storeFile(key: string, uri: string): Promise<number> {
  const response = await fetch(uri); if (!response.ok) throw new Error('Não foi possível obter o áudio.');
  const blob = await response.blob(); if (!blob.size) throw new Error('Arquivo vazio.');
  await set(prefix + key, blob); return blob.size;
}
export async function resolveFile(key: string): Promise<string | null> {
  const blob = await get<Blob>(prefix + key); if (!blob?.size) return null;
  if (!urls.has(key)) urls.set(key, URL.createObjectURL(blob)); return urls.get(key)!;
}
export async function removeFile(key: string) {
  const url = urls.get(key); if (url) URL.revokeObjectURL(url); urls.delete(key); await del(prefix + key);
}
export async function storageInfo() { return navigator.storage?.estimate(); }
export async function requestPersistence() { return navigator.storage?.persist(); }
export async function fileKeys() { return (await keys()).filter(k => String(k).startsWith(prefix)); }
export async function readBytes(uri: string): Promise<Uint8Array> { return new Uint8Array(await (await fetch(uri)).arrayBuffer()); }
