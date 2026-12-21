# WAVIA Beta 0.3.0 — teste com 12 convidados

## O que será testado

Aplicativo de demonstração nativo para maiores de 18 anos: Comunidade, Biblioteca, Sintonia (Amizades/Dating), Radar e Perfil. Todas as pessoas, eventos, distâncias e locais são fictícios. Não há autenticação, confirmação externa de idade, conexão de streaming, acesso real ao GPS, mensagens transmitidas, monetização ou dados de produção. O GPS e o mapa são simulações; não há solicitação de permissão. A confirmação 18+ é apenas uma tela demonstrativa. O algoritmo de recomendação de eventos usa os mesmos módulos de ordenação da aplicação principal. O teste é voluntário e restrito a adultos.

Cada convidado deve seguir o roteiro na tela Perfil, experimentar a interface em um aparelho e compartilhar uma nota/comentário pelo menu de compartilhamento do sistema. Não incluir dados pessoais ou capturas com informações sensíveis. O app não envia feedback automaticamente. As escolhas ficam na memória; fechar ou reiniciar a sessão pode apagá-las. 
Objetivo: 12 convidados, com acompanhamento de bugs, sistema/aparelho e versão do app; para o requisito de produção do Google, assegurar 12 inscritos **no teste fechado Android** durante 14 dias consecutivos (conta pessoal criada após 13/11/2023). Participantes exclusivamente no iOS não contam. O cumprimento do requisito permite solicitar acesso à produção, não garante aprovação. Considere suplentes para desistências.

## Executar e validar

Com Node 24 e as dependências instaladas:

```sh
npm ci
npm test
npm run lint
npm run typecheck
WAVIA_APP_VARIANT=beta EXPO_PUBLIC_WAVIA_BETA=1 npx expo start
# verificar os pacotes de JavaScript sem assinatura:
WAVIA_APP_VARIANT=beta EXPO_PUBLIC_WAVIA_BETA=1 npx expo export --platform android --platform ios --platform web --max-workers 2 --output-dir dist/beta
```

As duas variáveis devem estar juntas. Sem elas o ponto de entrada continua usando o app principal; não distribua esse app para a demonstração. O identificador provisório da beta é `social.joinwavia.beta`, distinto do futuro aplicativo de produção. Confirme a estratégia de identificadores antes de criar registros nas lojas (uma beta com outro identificador não é atualizada para uma aplicação de produção de pacote diferente). O ícone é reconstruído de um arquivo textual versionado. O export do Expo não produz APK, AAB ou IPA.

## Distribuição controlada (ainda não realizada)

1. Criar conta Expo e efetuar login na conta do proprietário, sem compartilhar senha ou token:
   ```sh
   npx eas-cli@latest login
   npx eas-cli@latest init
   ```
   Conferir que o projeto EAS pertence ao proprietário do WAVIA.
2. Após aprovar credenciais/assinatura, gerar APK Android para primeiro teste de instalação, se desejado, e verificar permissões e interface em aparelhos físicos:
   ```sh
   npx eas-cli@latest build --profile beta-preview --platform android
   ```
   Distribuir o link somente aos convidados. O acesso direto por APK não substitui os testes fechados da Play Console. A distribuição interna de iOS fora do TestFlight exige registro dos dispositivos e uma conta Apple elegível.
3. Criar [conta Play Console](https://play.google.com/console/signup) (taxa única informada pelo Google: US$ 25) e [Apple Developer Program](https://developer.apple.com/programs/enroll/) (US$ 99 anuais ou moeda local). Concluir verificações das plataformas, aceitar termos e cadastrar os aplicativos com identificadores confirmados.
4. Gerar os pacotes assinados para as lojas e aprovar a lista de participantes:
   ```sh
   npx eas-cli@latest build --profile beta-store --platform android
   npx eas-cli@latest build --profile beta-store --platform ios
   ```
   O primeiro AAB Android deve ser enviado manualmente à Play Console antes da automação via API, conforme documentação Expo. O perfil de envio subsequente Android seleciona o teste interno como rascunho, nunca produção. Para iOS, preparar a ficha no App Store Connect e executar:
   ```sh
   npx eas-cli@latest submit --profile beta-store --platform ios
   ```
5. Play Console: fazer teste interno de instalação, depois criar teste fechado e convidar os 12 adultos Android por email ou grupo, enviar o link de adesão e acompanhar o requisito de 14 dias contínuos, quando aplicável. TestFlight: criar grupo externo de convidados, preencher informações do teste, submeter à revisão beta quando exigida e enviar os convites. Não divulgar links públicos sem autorização do proprietário.
6. Coletar feedback, corrigir bugs, validar acessibilidade, bloqueio 18+ efetivo e integrações reais em staging, revisão de políticas, classificação etária, termos, suporte, exclusão de conta e informações de privacidade. Só então decidir se há condições de enviar o app de produção para revisão das lojas.

## Referências oficiais
- [Expo EAS Build](https://docs.expo.dev/build/introduction/), [distribuição interna](https://docs.expo.dev/build/internal-distribution/) e [EAS Submit Android](https://docs.expo.dev/submit/android/).
- [Google: requisitos para testes de novas contas pessoais](https://support.google.com/googleplay/android-developer/answer/14151465) e [cadastro](https://support.google.com/googleplay/android-developer/answer/6112435).
- [Apple: TestFlight](https://developer.apple.com/testflight/) e [inscrição](https://developer.apple.com/programs/enroll/).

**Status:** código, configuração e testes automatizados preparados; pacotes JavaScript exportados. Ainda não há builds assinadas, teste físico, cadastro de desenvolvedor, revisão de loja, convites enviados ou publicação. A beta isolada é uma demonstração, não o lançamento de produção.
