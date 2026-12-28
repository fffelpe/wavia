# WAVIA | Validação de streaming

A versão de teste lê uma biblioteca por conexão no aplicativo nativo. Não há renovação de tokens nem sincronização em segundo plano. Os itens ficam em memória até limpar a sessão, iniciar outra conexão ou sair da conta. O servidor descarta a sessão no resgate ou após cinco minutos. Apenas favoritos confirmados vão para o perfil.

## Escolhas para recomendações de eventos

No aplicativo nativo, Música permite escolher gêneros temporários. A Comunidade e o Radar combinam esses estilos com o perfil ao ordenar os eventos no aparelho. Os estilos selecionados não alteram o perfil público, as recomendações de pessoas nem as permissões de localização. Remover uma fonte descarta suas sugestões aceitas. Limpar a sessão ou sair zera as escolhas temporárias. A revogação permanente deve ser feita no próprio provedor.

- Last.fm usa autenticação web, identifica a conta por auth.getSession e lê as 50 primeiras faixas de user.getTopTracks em três meses. O servidor descarta a chave de sessão e as contagens. Defina LASTFM_CLIENT_ID com a API key e LASTFM_CLIENT_SECRET com o shared secret no servidor. Registre o retorno HTTPS /callback e valide o parâmetro state em cb. Confirme os termos para uso comercial antes de lançar.
- Last.fm e Apple Music podem sugerir até seis estilos a partir de gravações confirmadas no MusicBrainz. Cada gravação única divide um voto entre seus gêneros. O usuário escolhe quais sugestões aplicar. Esta funcionalidade requer validação das permissões de uso e credenciais antes da ativação.
- Spotify e YouTube apresentam listas separadas, com links para o serviço de origem. Esses itens não seguem para o MusicBrainz nem entram no cálculo de estilo. A escolha manual de gêneros no WAVIA independe das listas. YouTube usa vídeos curtidos da categoria Música, sem acesso ao histórico do YouTube Music.
- A página de inscrição e o protótipo isolado continuam sem autorização de serviços musicais. Use contas autorizadas e teste a volta pelo aplicativo nativo.

## Configuração
Execute Node 24 com node gateway/server.cjs atrás de proxy HTTPS em instância única. Desative logs de URLs, cabeçalhos e corpos e aplique limite de requisições no proxy. A porta local padrão é 8787. Configure STREAM_ORIGIN (origem HTTPS sem barra final) e SUPABASE_PUBLISHABLE_KEY no servidor. No aplicativo use EXPO_PUBLIC_STREAM_ORIGIN com a mesma origem. Use uma build nativa com o esquema wavia.

Cadastre a URL STREAM_ORIGIN/callback nos provedores OAuth, substituindo STREAM_ORIGIN pelo endereço real. Configure somente no servidor os pares YOUTUBE_CLIENT_ID e YOUTUBE_CLIENT_SECRET, SPOTIFY_CLIENT_ID e SPOTIFY_CLIENT_SECRET, DEEZER_CLIENT_ID e DEEZER_CLIENT_SECRET. Habilite YouTube Data API v3. Para Apple use APPLE_DEVELOPER_TOKEN de MusicKit para web restrito à origem HTTPS e renove antes de expirar. O navegador recebe esse token de desenvolvedor. Nunca envie a chave privada ao navegador.

## Critérios antes de liberar
- Executar npm ci, node tests.cjs, node --test tests/stream.test.cjs, npx tsc --noEmit, npx expo lint e exportar Android e iOS.
- Testar consentimento, recusa e retorno ao app em cada plataforma. Confirmar disponibilidade e regras de uso de cada provedor, inclusive se Deezer devolve state, antes de habilitar.
- Conferir até quatro páginas de 50 itens, apenas curtidas na categoria 10 para YouTube. Para as fontes integradas ao MusicBrainz, o aplicativo consulta em série até 200 itens, agrupando título e artista e conferindo o álbum informado. Exibe gêneros disponíveis e etiquetas musicais reconhecidas. Resultados ambíguos ficam sem vínculo. A busca continua ao mudar de aba enquanto o aplicativo estiver ativo. Em caso de falha, repita somente as pendências. Não há leitura de histórico ou da biblioteca completa do YouTube Music. Essa última depende de um parceiro autorizado.
- Testar com contas autorizadas. Verificar que limpar não apaga favoritos salvos e que sair da conta remove a prévia. Rever termos de cruzamento com o MusicBrainz antes de produção.
- A versão candidata de musicbrainz aceita o campo opcional artist para gravações, separa o cache por artista e mantém buscas manuais. Validar em ambiente isolado antes de atualizar a função ativa. As consultas enviam ao catálogo apenas título e artista. A filtragem por álbum ocorre no aparelho.
