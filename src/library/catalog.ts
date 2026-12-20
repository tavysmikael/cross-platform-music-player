import { originalDemoUri } from './demoSource';
import type { Library, Media } from './model';
export const demo: Media[] = [{id:"demo-original",kind:"music",title:"Entre luzes",artist:"Entrefaixas",album:"Sessões de demonstração",uri:originalDemoUri,origin:"authorized",download:"none",downloadable:true,license:"CC0-1.0",attribution:"Composição original sintetizada para este projeto · CC0",source:"https://creativecommons.org/publicdomain/zero/1.0/"}, {
  id: 'demo-soundhelix-1', kind: 'music', title: 'Horizonte em movimento', artist: 'T. Schürger',
  album: 'SoundHelix · demonstração', uri: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
  origin: 'authorized', download: 'none', downloadable: true,
  license: 'Uso gratuito com atribuição, conforme SoundHelix Audio Examples',
  attribution: 'SoundHelix Song 1 — T. Schürger / SoundHelix', source: 'https://www.soundhelix.com/audio-examples',
}];
export const initialLibrary: Library = { media: demo, favorites: [], playlists: [], progress: {}, subscriptions: [], musicQueue: [demo[0]!.id], musicIndex: 0, musicPosition: 0 };
