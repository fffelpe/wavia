# WAVIA — checklist de desenvolvimento

Atualização desta sprint: beta privada Web, beta nativa isolada 0.3.0 para 12 convidados, recomendações explicáveis e revisão das integrações. Este checklist separa **código implementado**, **validação local** e **liberação real**. Uma integração preparada não é uma integração ativa.

## 1. Base do aplicativo
- [x] Estrutura Expo Router, React Native e cliente Supabase.
- [x] Interface da Comunidade, biblioteca, Amizades, Dating, Radar e chat.
- [x] Preferências independentes por modalidade, tema por gênero, Radar e Dating desligados inicialmente.
- [x] Testes de componentes com mocks, tipos e lint.
- [x] Publicar [beta privada de interface](beta.md), com dados fictícios e roteiro de teste; validação dos fluxos principais em navegador desktop.
- [x] Implementar interface de beta nativa isolada e roteiro de feedback para 12 convidados; validar modelos e exportar pacotes JS.
- [ ] Testar fluxos completos com usuários e dados fictícios no ambiente separado, incluindo o aplicativo nativo e aparelhos físicos.
- [ ] Validar acessibilidade, fontes ampliadas, conexão instável, Android/iOS físicos e catálogo de erros.

## 2. Música e recomendação
- [x] Pesquisa e identificação de artistas, álbuns e faixas via MusicBrainz, cache e fluxo de importação.
- [x] Conectores preparados para YouTube, Spotify, Apple Music e Deezer; filtros da categoria Música do YouTube.
- [x] Classificação de eventos por artista, gênero, família musical e opções de ordenação.
- [x] Sugestões sociais com afinidade ponderada e família musical em baixa confiança; regras de acesso preservadas.
- [x] Motivos de classificação visíveis ao usuário; sem histórico de GPS.
- [ ] Integrar credenciais OAuth reais, aprovações e limitações de cada plataforma; testar conexão, revogação, sincronização e cotas.
- [ ] Testar MusicBrainz e o algoritmo com volume real autorizado; ampliar a taxonomia e calibrar pesos com feedback.
- [ ] Aprimorar descoberta, comunidades temáticas e notificações opt-in (após validação das preferências).

## 3. Localização e eventos
- [x] Radar por cidade, CEP e GPS opcional, raio e mapa de locais públicos.
- [x] Rota Google Places separada dos eventos; categorias, atribuições e links externos.
- [x] Região aproximada e privada para Amizades e Dating, independente por modalidade.
- [x] Preparação da Ticketmaster Discovery e contrato de catálogos autorizados Eventim/Ingresso.com; atalhos externos.
- [ ] Criar/configurar projeto Google Cloud, faturamento, cotas, alertas, chaves restritas dos SDKs e chave REST do Places.
- [ ] Validar Places e Ticketmaster com credenciais limitadas em staging.
- [ ] Confirmar acesso e direitos de uso dos catálogos Eventim e Ingresso.com; não há integração direta validada.
- [ ] Aplicar migrações em staging, agendar expiração de células, testar consentimento e revogação com contas distintas.
- [ ] Avaliar PostGIS para agenda licenciada e desempenho geográfico em escala.

## 4. Segurança e acesso 18+
- [x] Cadastro com idade declarada, estados de verificação, bloqueio de funcionalidades sociais sem confirmação externa, controles no servidor.
- [x] Bloqueio, denúncia e permissões de chat existentes.
- [x] Regras de segurança da região: nenhum mapa pessoal, células privadas, expiração e exclusão.
- [ ] Selecionar e contratar provedor de verificação de idade com suporte ao Brasil (avaliar Persona e alternativas).
- [ ] Implementar fluxo real do provedor, webhooks autenticados, revogação, reavaliação e política de retenção mínima.
- [ ] Revisar privacidade/LGPD, exclusão de conta, moderação, segurança e políticas de abuso; testar RLS e funções no schema real.

## 5. Monetização
- [x] Modelo inicial Free/Premium, limites no Radar e filtro avançado de Dating no servidor.
- [ ] Definir preço e benefícios finais; validar custos dos provedores e infraestrutura.
- [ ] Compras, assinaturas, restauração, webhooks/recibos das lojas, cancelamento e expiração.
- [ ] Anúncios somente na versão Free, consentimento e testes de assinatura. Segurança e privacidade nunca condicionadas a pagamento.

## 6. Infraestrutura e lançamento
- [x] GitHub Actions para validação do pacote e testes SQL descartáveis.
- [x] Sprint de recomendações e beta Web integradas à main (PR #11).
- [x] Preparar perfis EAS de distribuição da beta 0.3.0 ([guia](native-beta.md)).
- [ ] Criar contas Expo, Play Console e Apple Developer; confirmar identificadores, assinar e testar pacotes em dispositivos reais.
- [ ] Recrutar 12 adultos, manter 12 inscritos no teste fechado Android por 14 dias contínuos quando exigido, organizar TestFlight e coletar feedback.
- [ ] Configurar gateway HTTPS e Supabase de staging; testar CI, migrações, observabilidade sem dados sensíveis e recuperação de falhas.
- [ ] Beta restrito após verificação 18+ efetiva e validações de fontes.
- [ ] Site joinwavia.social, política de privacidade, termos e suporte. Começar conteúdo do site próximo da meta de 75% de prontidão funcional; não estimar percentual sem teste de aceitação.
- [ ] Desenvolvimento de builds assinados, checklist das lojas e publicação Google Play / App Store.

## Próxima ação recomendada

Gerar APK de demonstração e builds assinadas após abertura das contas, colher feedback de 12 convidados; seguir com ativação controlada de Google Maps/Places no ambiente de teste, eventos reais Ticketmaster e homologação da verificação 18+. Credenciais só em configuração privada, nunca no Git. As atividades de produção, pagamentos e publicação aguardam testes e aprovação.
