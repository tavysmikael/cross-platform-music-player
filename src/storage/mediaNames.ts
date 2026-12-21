// Previous builds stored the logical key directly in the filename. Only probe
// valid single path components: a feed URL and GUID can easily exceed this cap.
const MAX_FILENAME_BYTES = 255;

function validLegacyName(name: string): boolean {
 return name.length > 0 && name !== '.' && name !== '..' && name.length <= MAX_FILENAME_BYTES;
}

export function legacyMediaNames(key: string): string[] {
 const names = new Set<string>();
 const escaped = key.replace(/[^a-zA-Z0-9.-]/g, char =>
  `_${char.charCodeAt(0).toString(16).padStart(4,'0')}_`);
 if (validLegacyName(escaped)) names.add(escaped);
 try {
  const encoded = encodeURIComponent(key);
  if (validLegacyName(encoded)) names.add(encoded);
 } catch {
  // Malformed UTF-16 cannot have been used by the older URI encoder.
 }
 return [...names];
}
