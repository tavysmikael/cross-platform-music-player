import type { Library } from '../library/model';
export function clearPrivateData(library: Library): Library {
 return {...library,favorites:[],playlists:[],progress:{}};
}
