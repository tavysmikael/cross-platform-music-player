import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { legacyMediaNames } from './mediaNames';

const root = new Directory(Paths.document, 'media');
const current = new Directory(root, 'v2');
const activeWrites = new Map<string, Promise<number>>();

async function currentFile(key: string): Promise<File> {
 // Use a fixed-width name; the URL and GUID remain in the library, not the path.
 const digest = await digestStringAsync(CryptoDigestAlgorithm.SHA256, key);
 return new File(current, digest);
}

async function writeFile(key: string, uri: string, importedBytes?: Uint8Array): Promise<number> {
 current.create({ idempotent: true, intermediates: true });
 const destination = await currentFile(key);
 const pending = new File(current, destination.name + '.partial');
 try {
  if (pending.exists) pending.delete();
  if (importedBytes) pending.write(importedBytes);
  else if (/^https?:\/\//i.test(uri)) await File.downloadFileAsync(uri, pending);
  else new File(uri).copy(pending);
  const size = pending.size;
  if (!pending.exists || !size || (importedBytes && size !== importedBytes.byteLength)) {
   throw new Error('Arquivo incompleto.');
  }
  if (destination.exists) destination.delete();
  pending.move(destination);
  return size;
 } catch (error) {
  if (pending.exists) pending.delete();
  throw error;
 }
}

export function storeFile(key: string, uri: string, importedBytes?: Uint8Array): Promise<number> {
 const existing = activeWrites.get(key);
 if (existing) return existing;
 const write = writeFile(key, uri, importedBytes).finally(() => activeWrites.delete(key));
 activeWrites.set(key, write);
 return write;
}

async function candidates(key: string): Promise<File[]> {
 return [await currentFile(key), ...legacyMediaNames(key).map(name => new File(root, name))];
}

export async function resolveFile(key: string): Promise<string | null> {
 for (const file of await candidates(key)) {
  if (file.exists && file.size > 0) return file.uri;
 }
 return null;
}

export async function removeFile(key: string) {
 await activeWrites.get(key)?.catch(() => {});
 for (const file of await candidates(key)) {
  if (file.exists) file.delete();
 }
}
export async function storageInfo() { return { quota: Paths.totalDiskSpace, usage: Paths.totalDiskSpace - Paths.availableDiskSpace }; }
export async function requestPersistence() { return true; }
export async function readBytes(uri: string): Promise<Uint8Array> { return new File(uri).bytes(); }
