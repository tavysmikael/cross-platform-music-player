import { Directory, File, Paths } from 'expo-file-system';
const root = new Directory(Paths.document, 'media');
function file(key: string) {
  root.create({ idempotent: true, intermediates: true });
  // Keep file names safe without URI double-encoding on Android.
  const name = key.replace(/[^a-zA-Z0-9.-]/g, char => `_${char.charCodeAt(0).toString(16).padStart(4,'0')}_`);
  return new File(root, name);
}
export async function storeFile(key: string, uri: string, importedBytes?: Uint8Array): Promise<number> {
  const destination = file(key); const pending = file(key + '.partial');
  try {
    if (pending.exists) pending.delete();
    if (importedBytes) pending.write(importedBytes);
    else if (uri.startsWith('http')) await File.downloadFileAsync(uri, pending);
    else new File(uri).copy(pending);
    if (!pending.exists || !pending.size) throw new Error('Arquivo incompleto.');
    if (destination.exists) destination.delete(); pending.move(destination); return destination.size;
  } catch (error) { if (pending.exists) pending.delete(); throw error; }
}
export async function resolveFile(key: string): Promise<string | null> {
  const current = file(key);
  if (current.exists && current.size > 0) return current.uri;
  const legacy = new File(root, encodeURIComponent(key));
  return legacy.exists && legacy.size > 0 ? legacy.uri : null;
}
export async function removeFile(key: string) {
  for (const candidate of [file(key), new File(root, encodeURIComponent(key))]) {
    if (candidate.exists) candidate.delete();
  }
}
export async function storageInfo() { return { quota: Paths.totalDiskSpace, usage: Paths.totalDiskSpace - Paths.availableDiskSpace }; }
export async function requestPersistence() { return true; }
export async function readBytes(uri: string): Promise<Uint8Array> { return new File(uri).bytes(); }
