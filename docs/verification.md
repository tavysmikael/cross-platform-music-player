# Verificações e limitações

| Superfície | Evidência |
| --- | --- |
| Web / Chromium | Reprodução de stream remoto validada no protótipo; suíte Playwright cobre reprodução, seletor de arquivo, playlist mista, download, fechamento da aba e reabertura offline, interface estreita, teclado e podcast com feed de teste HTTPS. |
| Android | Bundle Hermes exportado; a faixa de demonstração tocou até 0:24 no Expo Go em emulador API 35. O seletor nativo abriu, mas a importação ainda precisa ser revalidada após a correção: o emulador desconectou. Build próprio e controles de segundo plano não validados; falta JDK/SDK completo. |
| iOS | Exportação do bundle Hermes executada. Build instalável e execução não validados: Xcode incompleto e `simctl` indisponível. |
| Supabase local | Migração aplicada em Docker; confirmação pelo link do Mailpit, login por senha e RLS entre dois usuários contra PostgreSQL real. |
| Google e Apple | Fluxos configuráveis; desativados por padrão em todas as plataformas. Faltam credenciais de projeto e, no mobile, ambiente de execução. |
| GitHub | Repositório inicialmente vazio. A base inicial e a branch de produto foram publicadas separadamente, com revisão no [PR #1](https://github.com/tavysmikael/cross-platform-music-player/pull/1). |

## Limites de aceite

- Os controles do sistema e a reprodução em segundo plano precisam de builds próprios. A importação precisa de nova execução Android e validação iOS; exportação Metro não equivale a teste nativo.
- A suíte web usa um feed controlado com resposta HTTP Range para mídia, não pressupõe que feeds de terceiros exponham CORS.
- O progresso salva periodicamente e na pausa/troca; um encerramento abrupto pode perder os últimos segundos. Sem suporte nativo validado para temporizador com app suspenso.
- A sincronização envia snapshots e resolve conflitos pela última gravação, não por mesclagem individual. Atualizações remotas podem ser buscadas na área Conta. A sincronização de favorito e playlist foi validada entre dois perfis Chromium, após reabertura offline; sincronização em dispositivos nativos e OAuth ainda não foram validados.
- A tela usa pt-BR; parte das mensagens ainda está nos componentes. A checagem visual e o teste de teclado não constituem auditoria completa de acessibilidade.
- O fluxo web sem rede depende do service worker da exportação de produção e de dados da mesma origem que o site já visitado. Espaço insuficiente e remoção de dados pelo navegador podem invalidar a disponibilidade.

Capturas reais do Chromium: [biblioteca desktop](screenshots/web-library.png) e [conta em largura mobile](screenshots/web-mobile.png).
