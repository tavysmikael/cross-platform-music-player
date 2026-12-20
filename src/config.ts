export const config = {
  displayName: 'Entrefaixas', // Nome provisório; alterar apenas aqui.
  scheme: 'entrefaixas',
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  googleEnabled: process.env.EXPO_PUBLIC_GOOGLE_ENABLED === 'true',
  appleEnabled: process.env.EXPO_PUBLIC_APPLE_ENABLED === 'true',
};
export const copy = {
  sidebarNote: 'Feito para ouvir com calma.\nSem conta para começar.',
  heroTitle: 'Dê espaço\nao que você ouve.',
  heroDescription: 'Uma faixa para descobrir. Seus arquivos para ficar.\nMúsica e histórias, cada uma no seu lugar.',
  music: 'Músicas', podcasts: 'Podcasts', library: 'Biblioteca', offline: 'Disponível offline',
  account: 'Conta', import: 'Importar arquivo', play: 'Reproduzir', pause: 'Pausar',
  empty: 'Sua biblioteca começa com uma descoberta.', loading: 'Preparando seu som…',
  noNetwork: 'Sem conexão. Seus arquivos disponíveis continuam aqui.',
};
