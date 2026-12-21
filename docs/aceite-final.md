# Entrefaixas — guia de aceite final

Este guia cobre o que falta validar antes de considerar a primeira entrega aceita. Os testes manuais ficam nesta última fase. Não marque um cenário como aprovado com base apenas na exportação de um bundle ou na abertura de uma tela.

## 1. Preparar uma revisão e os ambientes

1. Use uma cópia limpa da `main`. Rode `git pull --ff-only` e anote o resultado de `git rev-parse --short HEAD`. Use o mesmo commit nos dois sistemas.
2. Use Node.js 24.20.0 e npm 11.19.0. Rode `npm ci`, `npm run lint`, `npm run typecheck`, `npm test` e `npm run build`. Confira também que os jobs Web e banco do [GitHub Actions](https://github.com/tavysmikael/cross-platform-music-player/actions) passaram para a revisão. A integração de banco é separada dos testes unitários.
3. Separe o [WAV Entre luzes](../public/audio/entre-luzes.wav) e uma cópia renomeada com os mesmos bytes. Coloque ambos em Downloads no Android e em **Arquivos → No Meu iPhone → Downloads** no iOS. Use apenas dados de teste.
4. Para o teste de podcast, prepare um RSS HTTPS acessível com licença explícita compatível, enclosure de áudio HTTPS e URL ou GUID longo. Confirme primeiro, com rede, que o app lista o episódio e oferece **Baixar para ouvir offline**. Feed sem licença ou sem acesso é um fixture inadequado para esse caso.

### Android

1. No Android Studio, instale o SDK, Platform-Tools, Emulator e a imagem de um AVD. Configure o JDK e o SDK como descrito no [guia oficial do Expo para Android](https://docs.expo.dev/workflow/android-studio-emulator/).
2. Inicie o AVD, ou conecte um aparelho com depuração USB. Rode `java -version` e `adb devices -l`; o alvo deve aparecer como `device`. Se houver mais de um, selecione apenas o seu alvo de teste.
3. Rode `npx expo run:android --device`. Para colocar o WAV no emulador, use `adb -s SERIAL push public/audio/entre-luzes.wav /sdcard/Download/entre-luzes.wav`, trocando `SERIAL` pelo valor listado.
4. Use o build próprio para segundo plano e tela bloqueada. O teste anterior no Expo Go comprovou a primeira reprodução, não esses controles.

### iOS

1. Em um Mac com Xcode completo e o runtime iOS instalado, rode:

   ```sh
   export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
   xcodebuild -version
   xcrun simctl list devices available
   npx expo run:ios --device
   ```

2. Selecione o iPhone simulado ou o aparelho de teste. Em aparelho físico, resolva a assinatura pelo Xcode sem publicar o app. Abra o WAV pelo Safari e salve em **Arquivos**, ou mova uma cópia já baixada para a pasta local.
3. O build próprio já tocou em segundo plano no iPhone simulado. Ainda é preciso concluir a importação e acionar os controles do sistema.

**Teste de reabertura offline:** use uma instalação cujo JavaScript esteja embarcado. Confirme antes que ela abre sem Metro; um build dependente do servidor de desenvolvimento pode falhar ao iniciar por um motivo que não tem relação com o armazenamento. Para gerar um build local desse tipo, use `npx expo run:android --variant release --device` ou `npx expo run:ios --configuration Release --device`. Não distribua o binário; em hardware, aplique os requisitos de assinatura da plataforma.

## 2. Executar a matriz em Android e iOS

| ID | Como executar | Aprovar somente se |
| --- | --- | --- |
| M1 — Importação e duplicata | Em **Músicas**, toque em **Importar arquivo**, selecione o WAV e reproduza a entrada. Importe a cópia renomeada. | O WAV toca, aparece como **Arquivo local**, e a cópia não cria outra entrada. |
| M2 — Playlist mista | Em **Biblioteca**, crie uma playlist. Em **Editar faixas da playlist**, inclua o WAV e uma faixa online; conclua a edição. | A playlist mostra só as duas faixas e distingue o que está disponível offline. |
| M3 — Offline após fechar | Baixe **Entre luzes** e aguarde a conclusão. Deixe outra faixa online sem baixar. Feche o app por completo, desligue a rede e reabra. Toque o WAV importado e a faixa baixada. Tente tocar a faixa não baixada. | As duas cópias locais tocam; a faixa online não é anunciada como offline e a falha é explicada. |
| M4 — Podcast e URL longa | Inscreva o RSS autorizado, avance e pause o episódio. Baixe, feche e reabra sem rede. Em **Offline**, toque o episódio; depois remova o download. | O episódio retoma próximo da posição salva, o áudio baixado toca offline e remover o arquivo não exclui o episódio. |
| M5 — Segundo plano e tela bloqueada | Toque uma faixa longa no build próprio. Bloqueie a tela por alguns segundos. Confira o título e acione pausa, retomada e próximo item no controle do sistema. | A posição avança enquanto toca; controles e miniplayer continuam sincronizados ao voltar. |
| M6 — Música → podcast → música | Reproduza uma música com fila visível, toque um episódio, pause em posição conhecida e volte à música. Reabra o episódio. | Não há dois áudios simultâneos, a fila musical não recebe episódios e o podcast retoma onde parou. |
| M7 — Sincronização nativa | Na mesma conta de teste em dois perfis/dispositivos, faça uma mudança offline, feche, reabra e reconecte. Use **Buscar cópia da conta neste dispositivo** no outro cliente. Saia e entre com outra conta. | Favorito/playlist e progresso sincronizáveis aparecem na conta correta. Arquivos, downloads e fila não são enviados; a outra conta não vê dados privados. |

## 3. Validar Google e Apple sem habilitar por padrão

1. Num projeto de teste do Supabase, siga as configurações oficiais de [Google](https://supabase.com/docs/guides/auth/social-login/auth-google), [Apple](https://supabase.com/docs/guides/auth/social-login/auth-apple) e [deep links](https://supabase.com/docs/guides/auth/native-mobile-deep-linking). Cadastre no provedor o callback HTTPS mostrado pelo Supabase. No Supabase, permita `<origem-web>/auth/callback` e `entrefaixas://auth/callback` para o app nativo.
2. Copie [o exemplo de ambiente](../.env.example) para `.env.local`. Preencha URL e chave **pública** do projeto. Ligue apenas a flag do provedor em teste (`EXPO_PUBLIC_GOOGLE_ENABLED` ou `EXPO_PUBLIC_APPLE_ENABLED`) e reinicie ou recompile. Segredos do provedor e chaves administrativas ficam no servidor, nunca nas variáveis `EXPO_PUBLIC_`.
3. Para cada provedor e plataforma, teste: **entrar** e voltar ao app, fechar/reabrir e manter a sessão, **sair**, cancelar o login e confirmar que nenhuma sessão foi criada. Faça o teste nativo com build próprio para exercitar o esquema do app.
4. Se não houver credencial ou um retorno falhar, registre **bloqueado** e mantenha a flag desativada. Não use o teste de e-mail e senha como evidência de OAuth. Não ative faturamento para destravar esta etapa.

## 4. Registrar resultados e encerrar

Para cada cenário, anote **ID, commit, plataforma/versão, modelo, tipo de build, resultado (passou / falhou / bloqueado), evidência e passo de reprodução se falhar**. Use capturas ou logs sem e-mails de usuários, tokens, chaves ou arquivos pessoais.

Corrija regressões em PR separado, rode os checks relacionados e repita o cenário que falhou antes de dar o aceite. Diferencie **simulador**, **hardware físico**, **build** e **execução real**. O [registro de verificação](verification.md) contém as evidências anteriores; atualize-o apenas com os resultados efetivamente comprovados. O aceite não inclui publicação em lojas.
