# Radar de shows no Brasil

O Radar começa desligado. As agendas oficiais abrem no navegador por escolha do usuário, mesmo sem credenciais. O atalho da Eventim abre a categoria musical para as cidades mapeadas e a página nacional nas demais. A Ingresso.com abre a agenda de eventos. Esses atalhos não consultam inventário de ingressos.

## Como pesquisar

- Por cidade, o app combina os eventos locais da Comunidade e as bilheterias habilitadas. A Ticketmaster recebe a cidade.
- Por distância, o app consulta o CEP informado na [BrasilAPI](https://brasilapi.com.br/docs) depois do toque em Buscar shows. Esse modo não consulta o GPS. O servidor recebe coordenadas arredondadas a duas casas decimais e o raio no cabeçalho X-Radar-Area. A Ticketmaster recebe um geohash desse ponto. Os catálogos parceiros não recebem dados de localização. Não registrar cabeçalhos, URLs ou corpos em logs.
- Por Minha localização, a consulta começa apenas ao tocar em Buscar shows; o Expo pede permissão em primeiro plano e lê uma posição única. O dispositivo arredonda as coordenadas a duas casas decimais antes de enviá-las pelo mesmo cabeçalho. Se a permissão for negada, a localização estiver indisponível ou estiver fora da região brasileira atendida, o usuário pode buscar por cidade ou CEP. Nenhuma coordenada do usuário é gravada no perfil ou exibida no mapa.
- Nesta etapa, 5 e 10 km estão no Free; 25 e 50 km exigem Premium validado pelo gateway (consulte [Planos e acesso 18+](access.md)). Os raios usam distância em linha reta a partir do ponto aproximado. As coordenadas de um CEP podem ser imprecisas. Eventos sem coordenadas e a agenda local sem georreferenciamento ficam disponíveis na busca por cidade.
- O aparelho prioriza artistas e gêneros favoritos, depois distância e data. Mesmo título, cidade, casa e horário formam um cartão com links distintos. Uma fonte indisponível não elimina as outras.

## Acesso e limites

Configure no servidor somente as fontes autorizadas. A rota POST /events exige sessão válida. A consulta direta da [Ticketmaster Discovery](https://developer.ticketmaster.com/products-and-docs/apis/discovery-api/v2/) requer TICKETMASTER_API_KEY. A busca por raio pede um quilômetro adicional para compensar o geohash e reaplica o limite escolhido antes de devolver os resultados. A cobertura brasileira ainda requer validação. O servidor usa a primeira página da Ticketmaster e retorna até 100 ocorrências por fonte. O cache dos catálogos e das consultas por cidade dura cinco minutos. Consultas Ticketmaster por raio não entram no cache. O servidor rejeita coordenadas de busca com mais de duas casas decimais. Se o aparelho informar uma posição com mais de dois minutos ou incerteza acima da metade do raio (limite de 5 km), a busca pede uma nova tentativa ou sugere cidade e CEP. O filtro de pessoas também rejeita posições antigas ou com incerteza acima de 5 km.

Para Eventim e Ingresso.com, o servidor aceita catálogos autorizados previamente convertidos para o formato do WAVIA. Não há conexão direta validada com as APIs dessas duas empresas. A [API de conteúdo da Ingresso.com](https://suporte.ingresso.com/portal/pt-br/kb/articles/integra%C3%A7%C3%A3o-com-a-api-de-conte%C3%BAdo-1-11-2022) requer código de parceiro. Confirmar a disponibilidade de shows ao vivo e os direitos de uso antes da habilitação.

Use EVENTIM_FEED_URL e INGRESSO_FEED_URL para endereços HTTPS confiáveis de catálogos normalizados. EVENTIM_FEED_TOKEN e INGRESSO_FEED_TOKEN são opcionais e enviados apenas ao respectivo catálogo por Bearer. O servidor faz GET sem redirecionamento. Cada resposta deve conter até 10 mil ocorrências. Exemplo fictício do contrato interno:

```json
{"events":[{"id":"sessao-1","country":"BR","category":"music","status":"scheduled","title":"Concerto de exemplo","venue":"Teatro","city":"São Paulo","date":"2030-03-01","time":"19:30","lat":-23.55,"lon":-46.63,"artists":["Artista"],"genres":["Jazz"],"url":"https://www.eventim.com.br/event/exemplo"}]}
```

A data e a hora representam o horário local do evento. O identificador deve ser exclusivo por sessão. O link deve apontar para o domínio oficial da respectiva bilheteria. Remover do catálogo eventos encerrados ou alterados. Antes de liberar, testar com fontes autorizadas, CEP sem coordenadas, falhas parciais, duplicatas e aparelhos Android e iOS.


## WAVIA Geo Engine — primeira etapa

O módulo `src/streaming/geo-engine.js` concentra a obtenção opcional da localização, os pontos públicos dos eventos e os links de trajetos. O aplicativo mantém a descoberta por cidade e CEP. O gateway retorna `venuePosition` apenas para coordenadas válidas recebidas das fontes de eventos: não retorna o ponto de pesquisa. Eventos sem posição continuam disponíveis na lista quando pesquisados por cidade.

O mapa nativo usa Google Maps em Android e iOS por meio de react-native-maps. Ele exibe até 100 locais de eventos filtrados; não há marcadores de usuários nem botão de localização no mapa. Na web ou sem chave configurada para o SDK, a listagem e os botões externos continuam funcionando. O botão Como chegar abre um link universal do Google Maps sem origem (o Google Maps solicita a localização conforme sua própria configuração), sem enviar as coordenadas do usuário do WAVIA.

### Configuração do Google Cloud

1. Crie/selecione um projeto próprio do WAVIA, habilite faturamento e defina alertas de orçamento e limites de uso.
2. Habilite **Maps SDK for Android** e **Maps SDK for iOS**.
3. Defina identificadores de aplicativo estáveis em `app.json` (android.package e ios.bundleIdentifier) antes de configurar as chaves e assinaturas. Não publique com identificadores de teste.
4. Crie duas chaves de SDK: Android, restrita ao pacote e SHA-1 de cada assinatura autorizada; iOS, restrita ao Bundle ID. Restrinja também a API permitida a cada SDK. Use ambientes de teste e produção separados.
5. Defina `WAVIA_MAPS_ANDROID` e `WAVIA_MAPS_IOS` no ambiente de build (ou em .env local ignorado pelo Git). O app.config.js injeta somente as chaves necessárias no SDK; elas são públicas no binário, por isso as restrições são indispensáveis. Não reutilize chaves REST de servidor.
6. Gere um development build e teste em Android e iOS. Verifique a atribuição do Google no mapa e teste sem chave, permissão negada, localização desligada, cancelamento e busca manual. Configure EXPO_PUBLIC_STREAM_ORIGIN e as fontes autorizadas no gateway de staging, sem usar dados de produção.

Referências: [Expo Location SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/location/), [React Native Maps SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/map-view/), [segurança de chaves Google Maps](https://developers.google.com/maps/api-security-best-practices?hl=pt-br).

### Segunda etapa — locais musicais e descoberta regional

A nova aba Locais musicais consulta a [Places API (New)](https://developers.google.com/maps/documentation/places/web-service/text-search) via gateway, com categorias de casas de shows, música ao vivo e clubes noturnos. Locais são estabelecimentos, não eventos confirmados nem ofertas de ingressos. A aba Eventos mantém as fontes anteriores. A busca retorna até dez resultados por consulta; filtros de país, município ou raio podem reduzir esse número. A cobertura e os resultados reais precisam ser validados em staging.

- Habilite Places API (New) no Google Cloud e crie uma chave REST independente, restrita à API e aos IPs de saída do servidor. Configure apenas no gateway `GOOGLE_PLACES_SERVER_KEY` e `WAVIA_GOOGLE_PLACES_ENABLED=1`. Sem isso, a busca integrada fica indisponível e o atalho externo do Maps continua disponível.
- A rota POST /venues usa a mesma autenticação, verificação 18+, consentimento do Radar, limites de raio e limite de requisições por conta que /events. Estabeleça também cotas de API e alertas de orçamento no Google Cloud.
- A consulta por cidade não exige GPS. Na busca por raio, o gateway envia uma área delimitadora ao Places e filtra os resultados pela distância em linha reta. Não envia o token ou o identificador do usuário. O aplicativo não mantém cache persistente dos resultados do Places.
- Os cartões exibem a atribuição Google Maps e as atribuições adicionais fornecidas pelo serviço; no mapa nativo, a atribuição do SDK deve permanecer visível. Preserve a atribuição também na web, conforme as [políticas de Places](https://developers.google.com/maps/documentation/places/web-service/policies). Antes de habilitar, publique os termos de uso e a política de privacidade do WAVIA, incluindo as informações exigidas pelo Google.
- Os links de trajetos usam o destino público e o Place ID, sem origem pessoal.

A descoberta de pessoas é separada do Places. Consulte [descoberta regional privada](access.md#descoberta-regional-privada). O mapa continua mostrando somente pontos públicos: eventos e estabelecimentos musicais.

### Etapas futuras

- Migrar consultas geográficas de eventos licenciados para PostGIS, com índices espaciais e validação da proveniência de coordenadas. Não armazenar conteúdo do Places indiscriminadamente.
- Testar Places com chave restrita e SDKs nativos em staging, verificar atribuição, desempenho, acessibilidade e custos.
- Agendar a limpeza de regiões expiradas e testar as regras com contas distintas em staging antes do lançamento.
- Integrar provedor externo de verificação 18+ e validar compras reais no servidor antes de liberar o app.

### Mapa na web e origem do aplicativo

O aplicativo web completo usa o componente RadarEventMap.web.tsx. O beta simulado e o site institucional permanecem isolados. Com a Maps Embed API habilitada, defina EXPO_PUBLIC_GOOGLE_MAPS_EMBED_KEY para a compilação web com uma chave exclusiva restrita à API e aos domínios HTTPS autorizados. Permita apenas https://www.google.com em frame-src do aplicativo. Mantenha a política restrita do site institucional.

O mapa abre por escolha do usuário. Para um estabelecimento usa o Place ID, para um evento centraliza a visualização nas coordenadas públicas da casa. O quadro não recebe permissão para acessar GPS, câmera ou microfone. O navegador informa ao Google o domínio de origem e o IP. Sem chave, permanecem disponíveis os links externos e os trajetos sem ponto de partida.

Configure WAVIA_WEB_ORIGIN no gateway com a origem HTTPS exata do app, sem caminho ou barra final. O novo cliente usa X-Radar-City com a cidade codificada ou X-Radar-Area com a região aproximada. Não registre esses cabeçalhos. Os clientes anteriores ainda podem consultar por cidade na URL. Remova parâmetros de consulta dos registros do proxy. Para o app completo, configure explicitamente as credenciais públicas do projeto Supabase correspondente e EXPO_PUBLIC_STREAM_ORIGIN. O gateway requer SUPABASE_URL.

Valide em homologação que nenhum quadro é carregado antes do toque, que o local escolhido confere com o cartão, que fechar o mapa remove o quadro e que o modo manual funciona sem GPS. Confira os modos [place e view](https://developers.google.com/maps/documentation/embed/embedding-map) e as [restrições de chaves](https://developers.google.com/maps/api-security-best-practices).

### Demonstração sem faturamento

A função radar-demo aceita apenas o projeto de homologação. Use a [Maps Demo Key](https://developers.google.com/maps/demo-key) para avaliar a Places API (New). Guarde a chave de demonstração somente nos segredos das Edge Functions da homologação como WAVIA_MAPS_DEMO_KEY. Nunca coloque a chave em EXPO_PUBLIC, no repositório ou em uma URL. Não vincule uma conta de faturamento ou use uma chave normal nesse campo. O tipo da chave precisa ser conferido no console do Google.

Rode npm run build:maps-demo para montar dist/radar-demo/index.js com os mesmos filtros do gateway. Implante o arquivo exclusivamente na homologação como radar-demo, com verificação JWT ativa. Configure o aplicativo completo com EXPO_PUBLIC_STAGE=staging, o par de URL e chave pública do Supabase de homologação e EXPO_PUBLIC_MAPS_DEMO=1. Use a origem https://teste.joinwavia.social na web. O protótipo com dados simulados continua isolado.

No Radar, ative Locais musicais com uma conta de teste verificada. A consulta requer uma cidade ou área aproximada. A função aguarda cinco segundos entre consultas na mesma instância. A cota do projeto é controlada pelo Google. Os resultados podem ser abertos pelos links do Google Maps sem chave adicional. A demonstração não habilita a API Embed ou os SDKs nativos. Para encerrar o teste, desative a opção, remova a chave do ambiente de homologação e retire a função de demonstração. Não publique em produção.
### Mapa opcional na beta web fechada
Convidados com idade verificada podem ativar Radar e, ao escolher uma das cidades disponíveis, ativar separadamente o mapa interativo. A página incorpora a busca de locais musicais públicos do Google Maps (não os resultados fictícios do catálogo beta). Nenhuma coordenada do aparelho, CEP, perfil ou gosto musical é enviado. O Google recebe a cidade consultada e o IP da conexão; o aviso aparece antes da ativação. Ao mudar de cidade, área, aba, sair ou desligar Radar, o mapa é removido e exige nova ativação. A prévia local/nativa continua sem conexão externa, com um diagrama ilustrativo opcional.

Para a implantação web, configure EXPO_PUBLIC_GOOGLE_MAPS_EMBED_KEY com uma chave pública exclusiva da Maps Embed API restrita ao domínio teste.joinwavia.social. No aplicativo beta (não na página pública de inscrição), permita https://www.google.com em frame-src. Não reutilize chaves de serviços REST ou de SDK nativo. Sem chave, o botão mostra um link de busca externa e informa a indisponibilidade do mapa integrado. Confirmar carregamento, zoom, seleção de locais e remoção do iframe no navegador de um convidado verificado antes de divulgar.

### Catálogo real na beta web fechada

O painel **Shows reais** aparece somente na área autenticada, na aba Radar → Eventos → Cidade. O catálogo simulado continua separado e identificado. A busca real é acionada por botão, não em segundo plano. O servidor aceita somente São Paulo, Rio de Janeiro ou Curitiba, sem GPS/CEP, favoritos ou identificadores enviados às bilheterias. Os resultados são ordenados localmente por artistas e estilos, podem ser filtrados e mostram os links oficiais. O mapa integrado é opcional, mostra somente o local público escolhido e exige a chave Embed; os links externos continuam disponíveis. A disponibilidade e o preço devem ser conferidos na bilheteria.

**Configuração, exclusivamente na beta:**

1. Aplique `turso/006_beta_radar.sql` no banco dedicado. A tabela registra somente o próximo instante permitido por membro (uma consulta a cada 15 segundos, inclusive em solicitações simultâneas; sem histórico de buscas).
2. No [portal Ticketmaster Developer](https://developer.ticketmaster.com/), obtenha uma Consumer Key da **Discovery API** para descoberta de eventos, confirme cotas e cobertura brasileira. Configure `TICKETMASTER_API_KEY` como segredo do Worker `wavia-beta-api`, nunca no cliente, no GitHub ou em mensagens.
3. Eventim e Ingresso.com: somente configure `EVENTIM_FEED_URL` / `INGRESSO_FEED_URL` (e o respectivo token secreto, quando necessário) após receber um catálogo autorizado com shows reais normalizado no contrato acima. A API de conteúdo da Ingresso.com exige código de parceiro; não presume cobertura de shows. Não raspe páginas nem use endpoints privados.
4. Mantenha Yoti, convites e as verificações 18+ obrigatórias. Implante o Worker e a compilação beta após CI e teste em staging. Só então configure `WAVIA_BETA_RADAR_ENABLED=true` no Worker. A rota POST `/beta/age/radar` exige origem e cookie válidos e verifica a idade antes e depois de consultar as fontes.
5. Teste com conta adulta autorizada e chave real: resultados em cada cidade, eventos cancelados/alterados, horário e casa, links, mapeamento, limites e revogação. Sem credenciais ou flag ativa, não há consulta externa nem promessa de eventos disponíveis.

O catálogo normalizado descarta metadados inválidos, limita o tamanho decodificado das respostas (4 MiB Ticketmaster, 8 MiB catálogos), separa o cache por credencial e limita sua memória estimada a 4 MiB; não armazena buscas por GPS. O gateway nativo revalida a idade/consentimento após a consulta. O mapa nativo também requer uma ativação separada: fechar, mudar o conjunto de locais ou sair do Radar remove a visualização.
