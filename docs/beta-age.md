# Beta web com verificação 18+

A configuração padrão mantém a inscrição e a verificação externa desligadas. O site institucional não autentica ninguém. As compilações nativas e o ambiente local continuam sendo demonstrações isoladas. Nunca distribua a demonstração como se fosse um ambiente verificado.

## Preparação do ambiente de testes

1. No banco exclusivo do beta, após as migrações anteriores, aplique `turso/004_beta_age.sql` e `turso/005_beta_feedback.sql`, nessa ordem. Aprove manualmente a inscrição e associe a conta em `beta_members`. Atribua uma das 12 vagas de `beta_access`. Gere 32 bytes aleatórios em ambiente administrativo protegido e converta para 64 caracteres hexadecimais minúsculos. Guarde em `invite_hash` apenas o SHA-256 em hexadecimal do texto do convite. Defina `expires_at` em segundos Unix até sete dias após a abertura. Entregue o código original por canal privado. Não inclua o código em URL ou log.
2. Configure o Worker da API beta com `WAVIA_ENV=beta`, `WAVIA_BETA_ORIGIN=https://teste.joinwavia.social`, credenciais Turso e os segredos `YOTI_API_KEY` e `YOTI_SDK_ID`. Configure limites de requisições por IP e rota, redija dados sensíveis dos logs e desative o cache para o beta. Valide cobertura, custo, retenção, aviso de privacidade, consentimento e procedimento de contestação junto ao provedor antes de usar documentos reais.
3. Vincule apenas `teste.joinwavia.social/beta/age/*` ao Worker. Publique o pacote web com `WAVIA_APP_VARIANT=beta` e `EXPO_PUBLIC_WAVIA_BETA=1` em ambiente separado. Defina `WAVIA_BETA_AGE_ENABLED=true` apenas na configuração do ambiente de homologação ao testar. Não habilite cadastros automaticamente.
4. Valide com contas próprias autorizadas e credenciais de teste do provedor. Cubra sucesso, reprovação, recusa, expiração, repetição, revogação, custos, retorno em celular e limpeza dos dados ao fim da turma. Remova convites, sessões e referências conforme a política de retenção. Para suspender a verificação, desative a variável e retire o acesso ao ambiente.

## Limites

O convite individual é de uso único e vincula a vaga ao navegador. A sessão usa cookie seguro e o banco guarda apenas seu resumo. O botão de saída invalida a sessão. Um convite perdido requer reemissão administrativa. Não compartilhe o link de verificação.

A [Yoti](https://developers.yoti.com/age-verification/quick-start) processa os documentos e a selfie em sua página. O Worker solicita a modalidade OVER com limite 18 e consulta o [resultado](https://developers.yoti.com/age-verification/results) no servidor. A página de retorno não concede acesso. O banco guarda a decisão, uma referência aleatória e a validade. A confirmação não é copiada para a produção.

A tela após a validação ainda usa perfis e eventos fictícios. O código da interface é público. Qualquer futura API que trate dados reais deve verificar a sessão, a modalidade e a autorização no servidor em cada chamada. Os testes locais simulam o provedor, sem certificar a integração real.


## Avaliações persistentes
A interface web verificada envia a nota (1 a 5) e um comentário opcional de até 1000 caracteres para `POST /beta/age/feedback`. A rota exige o cookie de uma sessão aprovada e idade válida. Uma avaliação por membro pode ser atualizada durante o acesso; o aplicativo só confirma após o servidor salvar. Não são coletados automaticamente dados de perfil, localização, conversas ou preferências. O comentário não deve conter dados pessoais.

Os responsáveis podem consultar os resultados **no console administrativo privado do Turso**, sem expor a tabela ao cliente:
```sql
SELECT rating, count(*) AS evaluations FROM beta_feedback GROUP BY rating ORDER BY rating;
SELECT rating, comment, updated_at FROM beta_feedback ORDER BY updated_at DESC;
```

Não exporte comentários para o GitHub público. Defina o prazo de retenção e exclua os resultados ao encerrar a análise; a exclusão do membro deve excluir sua avaliação (com foreign keys habilitadas). O fluxo local/nativo simulado continua somente com compartilhamento manual. A migração, a rota e os testes locais não comprovam a implantação no Turso.
