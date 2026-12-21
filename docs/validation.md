# Validação da versão móvel

## Isolamento
Use um projeto de testes com o esquema original, as funções do WAVIA e contas fictícias. A pasta de migrações ainda não contém todo o histórico inicial. Não use dados pessoais de produção para popular o ambiente.

- No aplicativo, configure EXPO_PUBLIC_STAGE=staging, EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_KEY. A chave deve ser pública. Configure EXPO_PUBLIC_STREAM_ORIGIN para o servidor de testes.
- No servidor, configure STAGE=staging, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY e STREAM_ORIGIN. Ative apenas os provedores com credenciais de teste. Não reutilize o servidor de produção.
- A busca por cidade também usa a função social existente. TICKETMASTER_API_KEY, EVENTIM_FEED_URL e INGRESSO_FEED_URL são opcionais e exclusivas do servidor. Consulte [Radar](radar.md). O limite por usuário é de 12 buscas por minuto por processo. Os resultados externos ficam em memória por cidade por até cinco minutos.
- Verifique o retorno da autenticação em uma instalação nativa. A sessão de streaming é temporária e a busca automática considera até 200 itens. Verifique a continuidade entre abas, a repetição de consultas pendentes e o descarte ao sair da conta.

## Afinidade candidata
Aplique a migração 20261221133000 somente após validar a estrutura do projeto de testes. Execute tests/affinity.sql em uma transação única. O teste usa dados sintéticos e termina com rollback.

O cálculo compara cada categoria separadamente. Artistas têm peso 30, gêneros 25, faixas 20, álbuns 10, famílias de estilos 10 e décadas 5. Categorias ausentes nos dois perfis saem do denominador. É preciso haver pelo menos um favorito ou gênero diretamente compartilhado. Famílias e décadas não elevam a confiança por conta própria. A década vem do lançamento do álbum e pode refletir uma reedição. O vocabulário inicial de famílias cobre House, Rock e Jazz.

## Testes em dispositivo ainda necessários
- Conferir larguras de 320, 390 e 768 pontos, fonte ampliada, teclado e leitor de tela.
- Verificar recusa e cancelamento de autorização, conexão lenta, expiração de sessão e retorno ao aplicativo nos quatro provedores.
- Confirmar Radar desligado por padrão, ausência de GPS, autorização independente dos modos sociais, bloqueio e exclusão.
- Confirmar o comportamento sem chave da Ticketmaster e a cobertura real de shows por cidade.
- Validar a aderência aos termos de cada provedor antes de habilitar a integração para o público.
