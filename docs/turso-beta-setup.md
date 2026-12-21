# WAVIA beta — Turso, sem custo adicional de infraestrutura

**Estado:** preparação de código; nenhuma instância Turso foi criada ou conectada. O domínio teste.joinwavia.social ainda não está publicado.

## Decisão de arquitetura
- Produção permanece no Supabase atual, sem migração automática.
- Beta usa **Turso/libSQL** exclusivamente, com banco e token próprios.
- Turso utiliza SQLite/libSQL, **não PostgreSQL**. As migrations SQL, RPCs, RLS, Supabase Auth e Realtime atuais **não são compatíveis diretamente**.
- O esquema inicial está em `turso/schema.sql`. Ele não representa ainda todo o modelo social do WAVIA.
- Todo acesso ao Turso deve ocorrer no backend autenticado. Nunca incluir TURSO_AUTH_TOKEN no Expo, navegador, GitHub ou código público.
- Auth da beta deve ser implementada separadamente ou com provedor gratuito validado; jamais reutilizar tokens de produção sem validação de emissor, audiência e ambiente.
- Sem RLS nativo: cada endpoint deve comprovar identidade, idade verificada, autorização por recurso, bloqueios, consentimento e limites de taxa antes de consultar dados.
- Capacidade máxima de **12 contas ativas aprovadas** deve ser aplicada em transação no servidor; não confiar apenas em contagem no aplicativo.
- Webhook de idade deve verificar assinatura e evento idempotente, nunca aceitar status enviado pelo cliente. Não armazenar documentos.
- Credenciais para beta: `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `WAVIA_ENV=beta`. Injetar somente em ambiente seguro do servidor.
- Verificar limites e condições do plano gratuito diretamente no painel Turso antes de criar o banco. Não ativar serviços pagos.

## Passos para provisionamento
1. Criar conta Turso e selecionar opção gratuita (sem upgrade).
2. Criar banco `wavia-beta` no painel; gerar token **somente para backend**.
3. Configurar variáveis de ambiente em hospedagem gratuita adequada.
4. Aplicar `turso/schema.sql` ao banco beta.
5. Implementar API beta autenticada com controle de acesso e testes negativos de dois usuários.
6. Adaptar recursos sociais (mensagens, matching, radar, cache MusicBrainz) para libSQL sem perder as garantias de privacidade.
7. Integrar verificação 18+ hospedada apenas se existir modalidade sem custo para os testes.
8. Configurar DNS/HTTPS de `teste.joinwavia.social` e executar checklist em `docs/beta-security-release-gate.md`.

**Regra de liberação:** não disponibilizar inscrição nem acesso real antes de verificar a segurança e a hospedagem. O esquema sozinho não torna a beta operacional.
