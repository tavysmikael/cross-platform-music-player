# Entrefaixas

Player de música e podcasts em pt-BR, feito com Expo SDK 58, React Native, Expo Router e TypeScript estrito. **Entrefaixas** é o nome provisório; o repositório continua `cross-platform-music-player`. O primeiro play não exige conta.

## Começar

Requisitos: Node.js 24.20.0 e npm 11.19.0. Web funciona em macOS, Linux e Windows. Em um clone da branch que contém a implementação:

```sh
npm ci
npm run web
```

Para testar a versão web que reabre sem rede, use `npm run build` e `npm run preview`. Abra http://localhost:4173 uma vez com rede e aguarde o registro do service worker. Para hospedagem, use HTTPS com fallback de rotas para a SPA; sirva na raiz da origem.

| Plataforma | Iniciar | Pré-requisitos |
| --- | --- | --- |
| Web | `npm run web` | Navegador moderno |
| Android | `npm run android` | Expo Go compatível ou emulador/dispositivo com Android SDK; para validar o plugin de segundo plano, use `npx expo run:android` com JDK e SDK configurados |
| iOS | `npm run ios` | macOS com Xcode e runtime de simulador, ou dispositivo com Expo Go compatível; para validar os recursos de segundo plano, use `npx expo run:ios`, respeitando os requisitos de assinatura para dispositivos físicos |

Se o terminal estiver apontando apenas para as Command Line Tools, selecione o Xcode completo para a sessão antes do build:

```sh
export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
xcrun simctl list devices available
npx expo run:ios --device
```

### Contas locais

1. Ligue o Docker e rode `npm run supabase:start`. A CLI aplica migrações e seed automaticamente.
2. Copie [o exemplo de ambiente](.env.example) para `.env.local`. Preencha somente a URL pública da API e a chave pública anon/publishable fornecidas pelo Supabase local. Use `http://127.0.0.1:54321` na Web e no simulador iOS; no emulador Android, use `http://10.0.2.2:54321`. Dispositivos físicos precisam alcançar a máquina de desenvolvimento. Use HTTPS em produção.
3. Reinicie o Expo. Em **Conta**, cadastre um e-mail de teste e confirme no [Mailpit local](http://127.0.0.1:54324). Rode `npm run test:integration` para repetir a validação com usuários descartáveis.

**Google e Apple:** ambos ficam desativados por padrão na Web, Android e iOS. Configure os provedores no Supabase com credenciais próprias do ambiente; use a URL de callback HTTPS informada pelo Supabase na configuração do Google e do Apple Services ID. Cadastre as URLs de retorno do aplicativo no Supabase: origem web + `/auth/callback` para Web, `entrefaixas://auth/callback` para builds Android/iOS. Use os guias [Google](https://supabase.com/docs/guides/auth/social-login/auth-google), [Apple](https://supabase.com/docs/guides/auth/social-login/auth-apple) e [deep links](https://supabase.com/docs/guides/auth/native-mobile-deep-linking). O app usa OAuth em navegador do sistema nos builds nativos, com código trocado via PKCE pelo SDK. Só habilite as flags após validar retorno, cancelamento e sessão em cada plataforma. Nenhuma credencial de provedor foi fornecida, e o fluxo nativo Apple não foi verificado em dispositivo. Chaves administrativas e segredos OAuth ficam no servidor; nunca use o prefixo público para eles.

## Arquitetura

```mermaid
flowchart LR
    UI[Expo Router e interface compartilhada] --> D[Domínio: fila musical, biblioteca e progresso]
    UI --> A[Um player Expo Audio]
    D --> P[Persistência local por dispositivo e conta]
    P --> W[Web: IndexedDB para arquivos]
    P --> N[Mobile: Expo FileSystem para arquivos]
    UI --> R[Leitor RSS direto]
    D --> S[Supabase Auth e PostgreSQL com RLS]
```

**Para defender em entrevista:** regras compartilhadas mantêm invariantes em todas as plataformas; sistema de arquivos, seletor, controles de mídia e sessão têm adaptações próprias. A origem de um item (local, autorizado ou RSS) não determina se ele toca offline: o arquivo precisa existir e o download precisa estar completo. Bytes de áudio pessoal, downloads e fila nunca são enviados ao servidor. O banco valida o proprietário em leitura e escrita via RLS e usa exclusão em cascata. No dispositivo, biblioteca privada é particionada por conta; a importação do convidado é explícita. O SDK usa SecureStore no mobile, armazenamento local da origem na web e PKCE para o fluxo de código. A versão atual trabalha com snapshots de biblioteca: última gravação aceita vence, sem mesclagem por item.

### Áudio e limites de origem

| Faixa | Fonte e permissão |
| --- | --- |
| Entre luzes | Composição instrumental original gerada pelo [script de síntese](scripts/generate-demo.mjs); [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Servida na mesma origem na Web. |
| Horizonte em movimento | [SoundHelix Song 1](https://www.soundhelix.com/audio-examples), por T. Schürger / SoundHelix. A página permite uso com atribuição. O stream remoto toca na Web, mas o servidor não envia CORS para download por JavaScript nesse ambiente. |

RSS é consultado direto, com limite, timeout e rejeição de entidades XML. Feeds sem CORS podem não abrir no navegador; não há proxy. O download de episódio requer declaração de licença compatível. Downloads interrompidos ficam para nova tentativa desde o início. No navegador, IndexedDB depende da quota, da origem e das políticas de remoção do navegador; solicitar persistência não garante concessão.

## Demonstração

1. Toque a faixa demonstrativa como convidado. Expanda o miniplayer e busque uma posição.
2. Importe um áudio pessoal; crie uma playlist e inclua o item importado e uma faixa online. Veja a disponibilidade de cada um.
3. Baixe **Entre luzes** na versão web exportada, feche a aba, desative a rede e reabra na mesma origem. Toque o download e confira por que uma faixa só online não toca.
4. Inscreva um RSS HTTPS compatível, toque e pause. Reabra **Continuar ouvindo** e confirme que a fila musical não mudou.
5. Com Supabase local, cadastre a conta, confirme no Mailpit, entre e escolha se quer importar os dados do convidado.

## Verificação

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run test:integration
node scripts/test-local-sync.mjs
```

O último comando exige Supabase local em execução e Chromium instalado. Ele compila a Web apontando para o banco local e verifica que um favorito e uma playlist criados offline chegam a um segundo perfil do navegador após reabrir e reconectar. Rode `npm run build` novamente para restaurar a exportação com a configuração normal do seu ambiente.

Consulte [verificações e limitações](docs/verification.md) para separar exportação de bundle, execução no navegador, teste de banco e validação em dispositivos.
