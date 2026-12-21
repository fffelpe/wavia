# WAVIA | Validação de streaming

A versão de teste lê uma biblioteca por conexão no aplicativo nativo. Não há renovação de tokens nem sincronização em segundo plano. Os itens ficam em memória até limpar ou sair da tela. O servidor descarta a sessão no resgate ou após cinco minutos. Apenas favoritos confirmados vão para o perfil.

## Configuração
Execute Node 24 com node gateway/server.cjs atrás de proxy HTTPS em instância única. Desative logs de URLs, cabeçalhos e corpos e aplique limite de requisições no proxy. A porta local padrão é 8787. Configure STREAM_ORIGIN (origem HTTPS sem barra final) e SUPABASE_PUBLISHABLE_KEY no servidor. No aplicativo use EXPO_PUBLIC_STREAM_ORIGIN com a mesma origem. Use uma build nativa com o esquema wavia.

Cadastre a URL STREAM_ORIGIN/callback nos provedores OAuth, substituindo STREAM_ORIGIN pelo endereço real. Configure somente no servidor os pares YOUTUBE_CLIENT_ID e YOUTUBE_CLIENT_SECRET, SPOTIFY_CLIENT_ID e SPOTIFY_CLIENT_SECRET, DEEZER_CLIENT_ID e DEEZER_CLIENT_SECRET. Habilite YouTube Data API v3. Para Apple use APPLE_DEVELOPER_TOKEN de MusicKit para web restrito à origem HTTPS e renove antes de expirar. O navegador recebe esse token de desenvolvedor. Nunca envie a chave privada ao navegador.

## Critérios antes de liberar
- Executar npm ci, node tests.cjs, node --test tests/stream.test.cjs, npx tsc --noEmit, npx expo lint e exportar Android e iOS.
- Testar consentimento, recusa e retorno ao app em cada plataforma. Confirmar disponibilidade e regras de uso de cada provedor, inclusive se Deezer devolve state, antes de habilitar.
- Conferir até quatro páginas de 50 itens, apenas curtidas na categoria 10 para YouTube. A consulta automática usa até dez títulos e confirma artista e título. Homônimos precisam de álbum inequívoco. Não há importação de histórico, gêneros nem de toda a biblioteca do YouTube Music.
- Testar com contas autorizadas. Verificar que limpar não apaga favoritos salvos e que sair da tela remove a prévia. Rever termos de cruzamento com o MusicBrainz antes de produção.
- A migração de afinidade está aplicada no projeto WAVIA. A função de busca já existia no Supabase. Não reimplantar sem conferir a versão ativa.
