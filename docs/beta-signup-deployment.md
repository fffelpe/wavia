# WAVIA Beta — inscrição fechada por padrão

A rota `POST /beta/apply` coleta uma solicitação, não cria conta nem libera qualquer função do app. Está desativada até aprovação do lançamento, configuração e homologação.

## Preparar apenas no ambiente de beta

1. No banco Turso dedicado ao beta, aplique `turso/schema.sql`, `turso/002_beta_signup.sql` e `turso/003_beta_signup_atomic.sql`, nessa ordem. Antes de abrir, confira se registros antigos em `beta_applicants` têm um contato correspondente; nenhuma migração elimina registros automaticamente.
2. Use o Worker `wavia-beta-api` com `WAVIA_ENV=beta`, `WAVIA_BETA_ORIGIN=https://teste.joinwavia.social` e os segredos `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `WAVIA_EMAIL_PEPPER`, `WAVIA_EMAIL_AES_KEY` (32 bytes em Base64) e `TURNSTILE_SECRET_KEY`. Não inclua segredos no site ou no GitHub.
3. Na Cloudflare, vincule **somente** o caminho de inscrição no host do beta ao Worker (requisição de mesma origem, sem CORS). O host institucional não usa API de inscrição. O formulário futuro deve usar um widget Turnstile vinculado ao host de teste, com ação `beta_signup`, e enviar `email`, `turnstileToken` e `privacyConsent` como JSON. Turnstile verifica a interação, não a idade.
4. Mantenha `WAVIA_BETA_SIGNUP_ENABLED` ausente ou `false`. Antes de mudar para `true`, publique o aviso de privacidade, defina retenção e exclusão, configure proteção contra abuso e teste com dados fictícios na infraestrutura real. A fila tem até 200 pendências; isso não é o limite da turma.
5. Homologue uma turma fechada: aprovação manual de até 12 pessoas, verificação 18+ hospedada sem documentos no WAVIA, acesso por 7 dias com revogação, e feedback de 1 a 5 estrelas com comentário. Esses fluxos **não** são implementados por esta rota. Não convide usuários enquanto os [critérios de liberação](beta-security-release-gate.md) estiverem pendentes.

## Validação local

`node --test tests/beta-intake.test.cjs` exercita a rota com SQLite em memória, respostas simuladas do Turso e do Turnstile, e sem dados pessoais. Não comprova a configuração dos serviços em produção.
