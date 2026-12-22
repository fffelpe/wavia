# WAVIA — Beta de 12 usuários: critérios de liberação

**Status: BLOQUEADO até comprovação dos itens abaixo.** A existência de uma tela de inscrição não autoriza acesso ao aplicativo.

## Isolamento
- [ ] Criar projeto Supabase **separado** para staging, com chaves próprias e dados sintéticos. Não usar o projeto de produção no domínio teste.joinwavia.social.
- [ ] Configurar DNS, HTTPS, cabeçalhos seguros e ambiente de deploy com variáveis exclusivas.
- [ ] Garantir que o backend rejeite qualquer requisição com configuração incompleta; não incluir service_role no cliente.
- [ ] Conceder acesso somente ao proprietário autorizado e até 12 convidados explicitamente aprovados no backend. A prévia exclusiva do proprietário não substitui o controle de idade. O esquema atual de 12 vagas ainda precisa distinguir a conta do proprietário; inscrição pública apenas solicita vaga.
- [ ] Suspender convites automaticamente ao atingir 12 aprovações; permitir revogação individual e exclusão de dados.

## Identidade, idade e consentimento
- [ ] Usar provedor de verificação 18+ hospedado; documentos não passam pelo WAVIA.
- [ ] Validar confirmação diretamente no servidor do provedor (ou webhook autenticado, quando utilizado), origem, identificador e idempotência; nunca aceitar 'verified' enviado pelo aplicativo.
- [ ] Registrar apenas decisão, identificador opaco e validade; definir retenção e revogação.
- [ ] Negar todas as funções sociais antes da aprovação de idade e após expiração/revogação.
- [ ] Comunidade opt-in/visível por padrão conforme onboarding; Radar e Dating desativados até consentimento explícito.
- [ ] Localização desligada até permissão explícita; testar revogação da permissão e limpeza de localização precisa.

## Testes obrigatórios (duas contas independentes)
- [ ] Conta não verificada: negar mensagens, recomendações pessoais, Radar, Dating e streaming.
- [ ] Conta A: não consegue ler/alterar dados privados da conta B, mesmo trocando IDs nas requisições.
- [ ] Usuário bloqueado: não pode enviar mensagens nem aparecer como sugestão para quem o bloqueou.
- [ ] Dating desativado: não recebe nem aparece em recomendações de namoro.
- [ ] Premium vencido: recursos pagos são negados no backend; não confiar em flags do cliente.
- [ ] OAuth: testar state inválido, callback repetido, token expirado, desconexão e vazamento de credenciais.
- [ ] Eventos reais: fontes e URLs válidas, limites de API e fallback seguro quando fornecedor estiver indisponível.
- [ ] Aplicar políticas RLS e revisar EXECUTE de funções SECURITY DEFINER; executar Supabase security advisors.
- [ ] CodeQL, Gitleaks, testes e npm audit sem falhas altas/críticas não justificadas e tratadas.
- [ ] Confirmar proteção da main, secret scanning/push protection e canal privado de reporte no GitHub.

## Operação
- [ ] Aplicar a migração de avaliações persistentes ao Turso de beta, validar envio/atualização/revogação, acesso administrativo e prazo de retenção.
- [ ] Termos, política de privacidade e canal para exclusão/denúncia disponíveis no teste.
- [ ] Logs sem tokens, coordenadas precisas, dados de verificação ou dados pessoais desnecessários.
- [ ] Plano de rollback, backup/restauração, monitoramento e responsável pela resposta a incidentes.
- [ ] Testar em Android, iOS e navegador móvel; medir erros e latência de Radar, Comunidade e Dating.

**Regra de publicação:** nenhum teste com pessoas reais enquanto qualquer item de identidade, isolamento, RLS, acesso ou privacidade estiver pendente. Este documento é um checklist, não evidência de conclusão.
