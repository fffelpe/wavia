# Serviços do beta web

O formulário público fica na raiz de teste.joinwavia.social. O aplicativo web autenticado precisa ser exportado e publicado separadamente. Não substitua a página inicial pelo protótipo. Configure o retorno da Yoti para a entrada do aplicativo antes de liberar convites.

No Worker wavia-beta-api, use a rota HTTPS teste.joinwavia.social/beta/age/* e mantenha WAVIA_BETA_AGE_ENABLED, WAVIA_BETA_SIGNUP_ENABLED e WAVIA_WEB_MUSIC_ENABLED em false durante a configuração. Cadastre credenciais como secrets. Não inclua tokens em logs. Use o mesmo banco Turso do beta.

| Serviço | Configuração no servidor | Permissão |
| --- | --- | --- |
| YouTube Data API v3 | YOUTUBE_CLIENT_ID e YOUTUBE_CLIENT_SECRET | youtube.readonly, curtidas de música |
| Spotify | SPOTIFY_CLIENT_ID e SPOTIFY_CLIENT_SECRET | user-library-read |
| Last.fm | LASTFM_CLIENT_ID e LASTFM_CLIENT_SECRET | autenticação web e 50 faixas em três meses |
| Apple Music | APPLE_DEVELOPER_TOKEN restrito à origem do beta | MusicKit JS, biblioteca do assinante |

Para Google e Spotify registre exatamente https://teste.joinwavia.social/beta/age/music-return como retorno web. No Last.fm use o mesmo endereço e valide o parâmetro state enviado no cb. A Apple usa a origem https://teste.joinwavia.social. A chave privada da Apple permanece fora do aplicativo. Os retornos nativos ficam no gateway separado conforme STREAMING.md.

A lista de provedores exige convite ativo e idade verificada. Apenas na primeira autorização, o servidor cria uma tabela de solicitações com uma entrada por membro, sem tokens de streaming. Cada pedido expira em cinco minutos e o resgate apaga a entrada. A configuração precisa permitir criação de tabela ou provisionar a tabela antecipadamente. Não exponha o banco ao navegador.

A lista de músicas serve para consulta. A seleção manual de estilos orienta eventos no beta. A busca real no Google Maps é externa e recebe somente a cidade escolhida. Outros resultados do protótipo são fictícios. A função radar-demo do Supabase tem autenticação própria e permanece isolada.

Antes de abrir, teste com contas de homologação autorizadas, verifique as regras e cotas de cada provedor, a exclusão de dados, o retorno ao aplicativo, o bloqueio de sessões revogadas e o fim dos convites de sete dias. Não use uma resposta simulada de idade para permitir o acesso de convidados reais.
