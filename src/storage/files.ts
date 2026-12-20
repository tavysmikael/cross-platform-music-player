import { Directory, File, Paths } from 'expo-file-system';
const root = new Directory(Paths.document, 'media');
function file(key: string) { root.create({ idempotent: true, intermediates: true }); return new File(root, encodeURIComponent(key)); }
export async function storeFile(key: string, uri: string): Promise<number> {
  const destination = file(key); const pending = file(key + '.partial');
  try {
    if (pending.exists) pending.delete();
    if (uri.startsWith('http')) await File.downloadFileAsync(uri, pending);
    else new File(uri).copy(pending);
    if (!pending.exists || !pending.size) throw new Error('Arquivo incompleto.');
    if (destination.exists) destination.delete(); pending.move(destination); return destination.size;
  } catch (error) { if (pending.exists) pending.delete(); throw error; }
}
export async function resolveFile(key: string): Promise<string | null> { const f = file(key); return f.exists && f.size > 0 ? f.uri : null; }
export async function removeFile(key: string) { const f = file(key); if (f.exists) f.delete(); }
export async function storageInfo() { return { quota: Paths.totalDiskSpace, usage: Paths.totalDiskSpace - Paths.availableDiskSpace }; }
export async function requestPersistence() { return true; }
export async function readBytes(uri: string): Promise<Uint8Array> { return new File(uri).bytes(); }
