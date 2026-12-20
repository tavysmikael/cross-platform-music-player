import { parseBuffer } from 'music-metadata';
export async function readMetadata(bytes: Uint8Array) {
 try { const metadata=await parseBuffer(bytes);
 return {title:metadata.common.title,artist:metadata.common.artist,album:metadata.common.album};
 } catch { return {}; }
}
