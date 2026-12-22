# Homologação privada do WAVIA

O projeto separado foi criado no plano gratuito na região de São Paulo. Nenhuma conta ou dado de produção foi copiado. A configuração do app e do gateway deve usar exclusivamente URL e chave pública desse projeto, e `EXPO_PUBLIC_STAGE=staging` / `STAGE=staging`. Nunca publique a chave de serviço ou tokens de provedores.

## Banco
O arquivo `supabase/staging/bootstrap.sql` consolida a estrutura recuperada das cinco migrações originais, seguida das quatro migrações do repositório e RLS nas tabelas privadas. Aplique somente em um projeto Supabase **vazio e isolado**, nunca no projeto existente; a homologação já recebeu esse bootstrap em uma única migração. Não execute db push às cegas, pois os históricos do projeto isolado e do original têm versões diferentes.

A migração `supabase/migrations/20261222232631_musicbrainz_explicit_catalog_details.sql` acrescenta a persistência de gêneros reconhecidos pelo MusicBrainz e as gravações por faixa/disco do álbum. Ela preserva a cache, a limitação global e as associações existentes em caso de itens conflitantes. Não classifica tags genéricas como gêneros. A busca por detalhe usa o MBID canônico, e o aplicativo solicita detalhes ao favoritar artistas e álbuns; a atualização manual também é possível.

## Verificado em homologação
- 21 tabelas com RLS; zero usuários e mensagens após os testes.
- Teste transacional com duas contas sintéticas (rollback): idade pendente bloqueada, acesso direto às tabelas privadas negado, Comunidade ativa e Radar/Dating desligados, direitos Premium, match mútuo, chat e revogação.
- Teste transacional de catálogo (rollback): gêneros explícitos, rejeição de tags/contagem zero, múltiplas faixas do mesmo registro, idempotência e bloqueio de gravação de metadados pelo cliente.
- Funções `musicbrainz` e `wavia-delete` implantadas no projeto de homologação com JWT exigido. A primeira também consulta o status 18+; a segunda revoga sessões antes da exclusão.
- Diagnósticos Supabase de segurança, desempenho e saúde concluídos sem avisos ou falhas no momento da verificação.

Os arquivos `tests/staging-access-smoke.sql` e `tests/staging-catalog-smoke.sql` são exclusivamente para o ambiente isolado vazio e usam rollback; não executar em produção. Os testes automatizados da função de catálogo usam respostas simuladas. Ainda falta uma sessão autenticada com o provedor real de idade e validação de rede com MusicBrainz, OAuth, mapas e fontes autorizadas de eventos.

## Bloqueios antes da beta oficial
- Vincular a implantação web e o gateway HTTPS ao Supabase de homologação, sem ativar produção.
- Homologar o fluxo Yoti hospedado, credenciais privadas e política de retenção, consentimento e revogação. A verificação implementada no Worker/Turso ainda não está ligada à identidade Supabase: não liberar funções reais até existir ligação segura, individual e verificada no servidor.
- Confirmar as migrações e os secrets do Turso, as rotas do Worker e as configurações do domínio teste. A rota de avaliação exige a migração 005. 
- Confirmar a conta do proprietário separada das doze vagas e o controle de sete dias dos convidados.
- Validar as integrações com serviços reais, duas contas de ponta a ponta e aparelhos físicos. Não publicar a interface com dados fictícios como beta funcional.
- Nenhum serviço pago ou publicação nas lojas foi iniciado.

O banco de produção não recebeu qualquer alteração.