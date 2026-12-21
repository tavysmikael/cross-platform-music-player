# Verificações e limitações

| Superfície | Evidência |
| --- | --- |
| Web / Chromium | Reprodução de stream remoto validada no protótipo; suíte Playwright cobre reprodução, seletor de arquivo, playlist mista, download, fechamento da aba e reabertura offline, interface estreita, teclado e podcast com feed de teste HTTPS. |
| Android | Bundle Hermes exportado; a faixa de demonstração tocou até 0:24 no Expo Go em emulador API 35. O seletor nativo abriu, mas a importação ainda precisa ser revalidada após a correção: o emulador desconectou. Build próprio e controles de segundo plano não validados; falta JDK/SDK completo. |
| iOS | Build Debug compilado, instalado e executado em um iPhone 18 Pro simulado (Xcode e iOS 27.3). A faixa demonstrativa avançou de 0:02 a 0:09 enquanto o app foi ao fundo e voltou. O seletor Arquivos abriu e listou o WAV preparado, mas o teste não confirmou a gravação no app. |
| Supabase local | Migração aplicada em Docker; confirmação pelo link do Mailpit, login por senha e RLS entre dois usuários contra PostgreSQL real. |
| Google e Apple | Fluxos configuráveis; desativados por padrão em todas as plataformas. Faltam credenciais de projeto e, no mobile, ambiente de execução. |
| GitHub | Repositório inicialmente vazio. A base inicial e a branch de produto foram publicadas separadamente, com revisão no [PR #1](https://github.com/tavysmikael/cross-platform-music-player/pull/1). |

## Limites de aceite

- A reprodução em segundo plano foi verificada no simulador iOS; os botões da tela bloqueada e hardware físico não foram testados. Ainda falta revalidar a importação Android e concluir a importação iOS pelo seletor; exportação Metro não equivale a teste nativo.
- A suíte web usa um feed controlado com resposta HTTP Range para mídia, não pressupõe que feeds de terceiros exponham CORS.
- O progresso salva periodicamente e na pausa/troca; um encerramento abrupto pode perder os últimos segundos. Sem suporte nativo validado para temporizador com app suspenso.
- A sincronização envia snapshots e resolve conflitos pela última gravação, não por mesclagem individual. Atualizações remotas podem ser buscadas na área Conta. A sincronização de favorito e playlist foi validada entre dois perfis Chromium, após reabertura offline; sincronização em dispositivos nativos e OAuth ainda não foram validados.
- A tela usa pt-BR; parte das mensagens ainda está nos componentes. A checagem visual e o teste de teclado não constituem auditoria completa de acessibilidade.
- O fluxo web sem rede depende do service worker da exportação de produção e de dados da mesma origem que o site já visitado. Espaço insuficiente e remoção de dados pelo navegador podem invalidar a disponibilidade.

Capturas reais do Chromium: [biblioteca desktop](screenshots/web-library.png) e [conta em largura mobile](screenshots/web-mobile.png).

[iOS: faixa ainda tocando após voltar ao app](screenshots/ios-background-resumed.png).

## Aceite manual final

Para preparar os builds e executar cada cenário, siga o [guia de aceite final](aceite-final.md).

Use um build próprio por plataforma e um WAV conhecido (por exemplo, [Entre luzes](../public/audio/entre-luzes.wav)). Anote o modelo, a versão do sistema, o commit e o resultado de cada cenário. Os checks automatizados não substituem esta matriz.

| Cenário | Resultado esperado |
| --- | --- |
| Importar e abrir o WAV, depois importar o mesmo arquivo com outro nome | Apenas uma faixa na biblioteca, com indicação de arquivo local; o player toca a faixa. |
| Fechar, retirar a rede e reabrir | O WAV importado e uma mídia autorizada previamente baixada continuam tocando; uma faixa nunca baixada informa que precisa de conexão. |
| Baixar episódio licenciado de um feed com URL/GUID longo | O download termina, aparece em Offline e continua acessível depois de reabrir sem rede. |
| Reproduzir e bloquear a tela em build próprio | O relógio do player avança; título, pausa e retomada funcionam no controle do sistema. |
| Alternar música → episódio → música | Nunca há dois áudios simultâneos; o episódio preserva a posição e a fila musical permanece separada. |
| Validar Google e Apple com credenciais configuradas | Login, cancelamento e retorno pelo deep link funcionam em cada plataforma antes de habilitar as flags. |
