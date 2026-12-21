# Checklist de segurança — WAVIA

## Antes de aceitar usuários reais

- [ ] GitHub: habilitar secret scanning, push protection, Dependabot alerts e private vulnerability reporting.
- [ ] GitHub: proteger main por ruleset; exigir PR, checks (testes, CodeQL, security checks), impedir force push e exclusão; limitar bypass.
- [ ] GitHub: revisar permissões de colaboradores, apps instalados e tokens; exigir 2FA.
- [ ] GitHub Actions: revisar workflows antigos com contents:write e remover commits automáticos desnecessários.
- [ ] Auditar **todo** o histórico Git e rotacionar credenciais eventualmente expostas.
- [ ] Supabase: usar projetos separados para staging e produção; validar RLS e grants de cada tabela e função, inclusive SECURITY DEFINER.
- [ ] Supabase: testar isolamento entre usuários, usuários não verificados, bloqueados e contas sem Premium.
- [ ] Idade 18+: somente backend confirma decisão assinada do provedor especializado; não armazenar documento no WAVIA; negar acesso antes da confirmação.
- [ ] Dating/Amizades/Radar: consentimentos separados e inicialmente desligados, exceto Comunidade conforme política do produto.
- [ ] Localização: não publicar coordenadas; reduzir precisão, limitar retenção e restringir acesso.
- [ ] OAuth: conferir redirect URIs exatas, PKCE, state, expiração, revogação e armazenamento de tokens.
- [ ] Gateway: HTTPS, cabeçalhos de segurança, validação de origem, limite de requisições por IP/usuário e logs sem dados sensíveis.
- [ ] Google Maps, Ticketmaster, Eventim e demais APIs: restringir chaves por aplicação/servidor, escopos e cotas.
- [ ] Dados de teste: não utilizar contas ou documentos reais antes de homologação de segurança.
- [ ] Licença e termos: confirmar compatibilidade com dependências, política de privacidade e LGPD.

## Testes negativos obrigatórios

1. Um usuário não autenticado não lê dados privados.
2. Um usuário A não lê ou altera mensagens, localização e perfil privado de B.
3. Um usuário sem verificação 18+ não usa funções protegidas, mesmo chamando RPC diretamente.
4. Um usuário bloqueado não reaparece em recomendações nem acessa conversas.
5. Desativar Radar, Dating ou Amizades interrompe imediatamente o acesso correspondente.
6. Um cliente Free não consegue habilitar recursos Premium manipulando requisições.
7. Um webhook de idade ou pagamento forjado não concede acesso.
8. Um fork externo não recebe segredos nem permissões de escrita em CI.

Não considerar este checklist concluído sem evidências de testes no ambiente real.
