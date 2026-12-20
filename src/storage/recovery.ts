import type { Media } from '../library/model';
/** Incomplete downloads are not trusted across crashes; retry starts atomically from zero. */
export function recoverDownloads(media: Media[]): Media[] {
 return media.map(item=>item.download==='downloading'?{...item,download:'failed'}:item);
}
