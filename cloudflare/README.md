# WAVIA beta — Worker e Turso

Este Worker oferece teste de conectividade e uma rota de inscrição desligada por padrão, não uma API social. Veja [inscrição e homologação](../docs/beta-signup-deployment.md). Não habilite testadores ainda.

1. No Cloudflare, abra o Worker `wavia-beta-api` e configure os secrets `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` e **um novo secret aleatório** `WAVIA_HEALTHCHECK_TOKEN` (não reutilize token do Turso). Configure `WAVIA_ENV=beta`.
2. Faça deploy do arquivo `cloudflare/worker.js` no Worker pelo painel, **ou** use Wrangler a partir da pasta `cloudflare` com `npx wrangler deploy` após autenticar na Cloudflare. Confirme o código publicado antes de testar.
3. Acesse `https://wavia-beta-api.<seu-subdominio-workers>.workers.dev/health` para verificar se o Worker está ativo (não verifica Turso).
4. Para testar o Turso, use uma ferramenta HTTP local, passando `Authorization: Bearer <WAVIA_HEALTHCHECK_TOKEN>` para `/internal/db-check`. A resposta `{"status":"connected"}` confirma apenas `SELECT 1` no Turso; não confirma criação de tabelas nem integração com a interface. Não compartilhe o token nem o comando com token em logs públicos.
5. Aplique `turso/schema.sql` pelo console SQL do Turso. Valide as tabelas e as permissões antes de implementar as APIs.

O Pages e o Worker não estão automaticamente conectados por este commit. O domínio `teste.joinwavia.social` é do Pages; configure roteamento da API separadamente. O backend existente usa Supabase e exige migração funcional para libSQL. Não exponha Turso diretamente ao navegador.

## Validação da página pública de inscrições

O Worker `wavia-beta` usa `beta-site/worker.js` e aceita somente a origem HTTPS canônica `teste.joinwavia.social`. Ele não é o Worker `wavia-beta-api` e não deve receber seus secrets ou bindings. Uma prévia em outro domínio é rejeitada pelo código.

O gatilho de build da página de inscrições deve apenas validar a compilação enquanto a beta estiver fechada:

```sh
npx --yes wrangler@4.177.0 deploy beta-site/worker.js --name wavia-beta --compatibility-date 2026-12-22 --dry-run
node --test tests/beta-intake.test.cjs
```

O primeiro comando empacota sem publicar uma prévia ou alterar o Worker ativo. Não remova o `--dry-run` para contornar falhas de configuração. A implantação real e a abertura das inscrições continuam sujeitas ao checklist de liberação.
