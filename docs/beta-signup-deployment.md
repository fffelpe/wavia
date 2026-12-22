# WAVIA Beta — inscrição (ainda não publicada)

## Status
Implementado apenas o módulo de recebimento de inscrição `cloudflare/beta-signup.js`. **Não está conectado ao Worker atual, ao Pages nem a um formulário.** Não liberar inscrições reais antes de testes e publicação de política de privacidade.

## Banco
Executar `turso/002_beta_signup.sql` após `turso/schema.sql` no SQL console do banco beta.

## Secrets do Worker (nunca no Pages)
- `WAVIA_EMAIL_PEPPER`: segredo aleatório exclusivo para calcular hash de e-mails.
- `WAVIA_EMAIL_AES_KEY`: chave aleatória AES-256 em Base64 (32 bytes antes de codificar).
- `TURNSTILE_SECRET_KEY`: segredo do widget Turnstile configurado para `teste.joinwavia.social`.
- `WAVIA_BETA_ORIGIN`: `https://teste.joinwavia.social`.
- Manter `WAVIA_ENV=beta`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`.

## Antes de liberar
1. Integrar `handleBetaApplication` ao Worker atual na rota POST `/beta/apply` e configurar CORS restrito à origem de testes (sem permitir outras origens).
2. Criar formulário com Turnstile, checkbox de consentimento e aviso de retenção e exclusão.
3. Configurar limitação de taxa/WAF na Cloudflare; Turnstile sozinho não substitui proteção contra abuso.
4. Implementar revisão administrativa autenticada e auditável. **Inscrição não equivale a aprovação**; apenas 12 contas aprovadas poderão usar a beta.
5. Testar simultaneidade, e-mails duplicados, falha de gravação do contato, indisponibilidade do Turso e do Turnstile; corrigir possíveis inscrições sem contato antes do lançamento.
6. Integrar provedor hospedado de verificação 18+, sem receber documentos, antes de habilitar qualquer função social.
7. Confirmar limites gratuitos de todos os serviços.

**Segurança:** este módulo não implementa autenticação de usuário nem controle de idade. Não publicar a API social a partir dele.
