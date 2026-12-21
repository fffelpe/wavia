# Planos e acesso 18+ — WAVIA

## Escopo da primeira implementação (staging)

O cadastro continua exigindo data de nascimento válida e idade declarada de pelo menos 18 anos. Isso **não comprova idade**: a confirmação externa é uma segunda etapa obrigatória. A migração não considera contas existentes verificadas automaticamente.

| Função | Free | Premium |
| --- | --- | --- |
| Comunidade, biblioteca, amizades | Sim | Sim |
| Dating básico | Sim | Sim |
| Filtro de sintonia mínima no Dating | Não | Sim |
| Radar por cidade ou raio de 5/10 km | Sim | Sim |
| Radar por raio de 25/50 km | Não | Sim |
| Bloqueio, denúncia, privacidade, exclusão | Sim | Sim |

Essa divisão inicial é proposta para validação. Nenhuma cobrança ou anúncio foi ativado. A remoção de anúncios fica para quando houver anúncios no plano gratuito.

## Controle de acesso

- A tela inicial consulta `public.wavia_access_status()` após autenticação, ao retornar ao aplicativo e periodicamente. Falhas bloqueiam acesso social, sem bloquear sair ou solicitar exclusão da conta.
- `public.wavia_request_age_verification()` cria uma solicitação pendente para o próprio usuário. Não aceita idade, resultado de prova ou ID de outra pessoa do cliente. O estado pendente não concede acesso.
- O RPC social e os endpoints de eventos/importação musical do gateway validam o status no servidor. O Radar ainda exige ativação explícita.
- A filtragem de candidatos e a política de leitura/realtime das conversas verificam a validade da idade de ambos os usuários. Caso haja revogação ou expiração, novos acessos são bloqueados.
- O servidor controla direitos Premium a partir de compras verificadas, prazo e revogação. A interface não autoriza direitos por si só. Filtros pagos de Dating deixam de valer após perda do Premium.
- Tabelas privadas com RLS e sem permissões diretas de cliente guardam os estados mínimos, validade e referências opacas. Não armazenam imagens, documento, número de CPF ou dados biométricos.

## Integrações ainda necessárias antes de liberar

1. Selecionar provedor de verificação de idade, com contrato de tratamento de dados e confirmação de elegibilidade 18+ sem expor mais dados do que o necessário. Integrar um fluxo hospedado com identificador de sessão ligado à conta autenticada. O backend deve verificar a assinatura do evento e consultar o resultado diretamente no provedor; nunca confiar na resposta do cliente. Rejeições, expiração, revogação, reenvios e revisão precisam ser tratados. Não aprovar a conta apenas por ter enviado documentos.
2. Definir os preços e periodicidade; criar produtos nos consoles das lojas. Integrar compras e restauração de compras com App Store e Google Play.
3. Validar transações no backend, vincular a compra à conta autenticada, impedir reutilização de referências, processar renovação, cancelamento, reembolso e revogação de forma idempotente. Não aceitar botões de "tornar-se Premium" que alterem estado local.
4. Validar a migração em um projeto Supabase separado de produção, junto com o gateway e o aplicativo. **Não aplicar em produção enquanto o provedor real não estiver disponível**, pois todos os usuários sem verificação serão bloqueados. A migração presume que a estrutura privada original e as migrações anteriores de afinidade já estejam instaladas.
5. Testar idade, falso resultado, compra inválida/expirada, restauração de compras, exclusão de conta, revogação durante uma conversa, falha de rede e acesso via clientes antigos. Revisar a exclusão dos resultados no provedor externo e a minimização de dados antes do lançamento.

## Testes

`npm test` valida a autorização no gateway e a interpretação do plano. O fixture SQL `tests/access.sql` usa uma base PostgreSQL descartável e contas fictícias, aplica a migração e verifica RLS, privilégios, estados de idade, restrições de Premium, revogação e sugestões. Não executar em produção. O teste simula a confirmação por um sistema confiável; não comprova uma integração externa.

## Lojas

- [App Store — In-App Purchase](https://developer.apple.com/in-app-purchase/)
- [Google Play Billing](https://developer.android.com/google/play/billing)


## Descoberta regional privada

Esta opção é gratuita, começa desligada e é independente em Amizades e Dating. A localização é solicitada somente ao ativar ou atualizar manualmente o filtro. A autorização de localização do Radar não ativa esta opção. O aplicativo transforma uma leitura de GPS em uma célula de 0,25 grau (aproximadamente 25 km, variando com a latitude) antes de enviar apenas seus índices inteiros ao Supabase. A posição GPS original não é gravada no perfil nem enviada ao serviço Places para essa finalidade.

- Sem o filtro ligado nos dois perfis, a descoberta continua por compatibilidade musical apenas quando ambos mantêm a região desativada. Quando um opta por região, somente aparecem candidatos que também optaram e têm região válida na mesma célula. Uma fronteira da célula pode separar pessoas próximas; não é um raio.
- A atualização ocorre no máximo uma vez a cada 24 horas por modo. As células expiram em sete dias. Desligar o filtro ou pausar o modo apaga os índices imediatamente. Reativar respeita o limite de atualização.
- O banco protege os índices por RLS e permissões privadas. Nenhuma coordenada, célula, distância individual ou posição no mapa é retornada para outro usuário. A localização aproximada é autodeclarada pelo dispositivo, não comprova presença física. O filtro reduz, mas não elimina, a possibilidade de inferências sobre região.
- As regras de idade verificada, modos ativos, afinidade e bloqueio continuam valendo. Conversas existentes não são encerradas por mudança de região.

A migração `20261221220807_wavia_private_region_matching.sql` adiciona as funções e políticas. A exclusão de índices expirados é feita na consulta do próprio status ou pelo procedimento interno de manutenção. Em staging, agende uma tarefa diária com uma função de serviço autorizada (proprietário do banco) para executar `select wavia_private.clear_expired_regions();`; não conceda execução a clientes. Regiões expiradas não participam das sugestões, mesmo antes da limpeza. Valide permissões, modo desligado, expiração e revogação em duas contas de teste. Não há rastreamento de fundo.
