import { XMLParser, XMLValidator } from 'fast-xml-parser';
import type { Media } from '../library/model';
export function validateFeedUrl(input: string) {
  const url = new URL(input); if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Use uma URL RSS HTTPS pública.');
  return url.toString();
}
export function parseFeed(xml: string, url: string): { title: string; episodes: Media[] } {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml) || XMLValidator.validate(xml) !== true) throw new Error('RSS inválido ou entidades não permitidas.');
  const parsed = new XMLParser({ ignoreAttributes: false, processEntities: false }).parse(xml);
  const channel = parsed?.rss?.channel; if (!channel?.title) throw new Error('Este endereço não contém um feed RSS 2.0.');
  const items = Array.isArray(channel.item) ? channel.item : channel.item ? [channel.item] : [];
  const feedLicense=channel['podcast:license'];
  const license=String(feedLicense?.['@_url']??feedLicense?.['#text']??feedLicense??'');
  const allowed=/^https:\/\/creativecommons\.org\/(publicdomain\/zero\/1\.0|licenses\/(by|by-sa)\/4\.0)\/?$/.test(license);
  const episodes = items.slice(0, 200).flatMap((item: Record<string, any>) => {
    const uri = item.enclosure?.['@_url']; if (typeof uri !== 'string' || !uri.startsWith('https://')) return [];
    return [{ id: `rss:${url}:${item.guid?.['#text'] ?? item.guid ?? uri}`, kind: 'podcast' as const, title: String(item.title ?? 'Episódio'), artist: String(channel.title), album: String(channel.title), uri, origin: 'rss' as const, download: 'none' as const, downloadable: allowed, license: allowed?license:undefined, attribution: allowed?`${channel.title} · ${license}`:undefined, showId: url, source: url }];
  });
  return { title: String(channel.title), episodes };
}
export async function fetchFeed(input: string) {
  const url = validateFeedUrl(input);
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(12000), redirect: 'error' });
    if (!response.ok) throw new Error('Resposta inválida do servidor.');
    if(Number(response.headers.get('content-length')??0)>2_000_000)throw new Error('Feed excede 2 MB.');
    const reader = response.body?.getReader(); if (!reader) {const xml=await response.text();if(new TextEncoder().encode(xml).length>2_000_000)throw new Error('Feed excede 2 MB.');return {url,...parseFeed(xml,url)};}
    const chunks: Uint8Array[] = []; let length = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; length += value.length;
      if (length > 2_000_000) { await reader.cancel(); throw new Error('Feed excede 2 MB.'); } chunks.push(value); }
    const buffer = new Uint8Array(length); let offset = 0; for (const chunk of chunks) { buffer.set(chunk, offset); offset += chunk.length; }
    return { url, ...parseFeed(new TextDecoder().decode(buffer), url) };
  } catch { throw new Error('Não foi possível ler o RSS. Verifique a URL, a conexão e a permissão CORS do feed. Redirecionamentos não são aceitos.'); }
}
