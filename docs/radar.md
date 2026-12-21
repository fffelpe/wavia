# Radar de shows no Brasil

O Radar começa desligado. As agendas oficiais abrem no navegador por escolha do usuário, mesmo sem credenciais. O atalho da Eventim abre a categoria musical para as cidades mapeadas e a página nacional nas demais. A Ingresso.com abre a agenda de eventos. Esses atalhos não consultam inventário de ingressos.

## Como pesquisar

- Por cidade, o app combina os eventos locais da Comunidade e as bilheterias habilitadas. A Ticketmaster recebe a cidade.
- Por distância, o app consulta o CEP informado na [BrasilAPI](https://brasilapi.com.br/docs) depois do toque em Buscar shows. Não consulta o GPS. O servidor recebe coordenadas arredondadas a duas casas decimais e o raio no cabeçalho X-Radar-Area. A Ticketmaster recebe um geohash desse ponto. Os catálogos parceiros não recebem dados de localização. Não registrar cabeçalhos, URLs ou corpos em logs.
- Os raios de 5, 10, 25 e 50 km usam distância em linha reta a partir do ponto aproximado. As coordenadas de um CEP podem ser imprecisas. Eventos sem coordenadas e a agenda local sem georreferenciamento ficam disponíveis na busca por cidade.
- O aparelho prioriza artistas e gêneros favoritos, depois distância e data. Mesmo título, cidade, casa e horário formam um cartão com links distintos. Uma fonte indisponível não elimina as outras.

## Acesso e limites

Configure no servidor somente as fontes autorizadas. A rota POST /events exige sessão válida. A consulta direta da [Ticketmaster Discovery](https://developer.ticketmaster.com/products-and-docs/apis/discovery-api/v2/) requer TICKETMASTER_API_KEY. A busca por raio pede um quilômetro adicional para compensar o geohash e reaplica o limite escolhido antes de devolver os resultados. A cobertura brasileira ainda requer validação. O servidor usa a primeira página da Ticketmaster e retorna até 100 ocorrências por fonte. O cache em memória dura cinco minutos.

Para Eventim e Ingresso.com, o servidor aceita catálogos autorizados previamente convertidos para o formato do WAVIA. Não há conexão direta validada com as APIs dessas duas empresas. A [API de conteúdo da Ingresso.com](https://suporte.ingresso.com/portal/pt-br/kb/articles/integra%C3%A7%C3%A3o-com-a-api-de-conte%C3%BAdo-1-11-2022) requer código de parceiro. Confirmar a disponibilidade de shows ao vivo e os direitos de uso antes da habilitação.

Use EVENTIM_FEED_URL e INGRESSO_FEED_URL para endereços HTTPS confiáveis de catálogos normalizados. EVENTIM_FEED_TOKEN e INGRESSO_FEED_TOKEN são opcionais e enviados apenas ao respectivo catálogo por Bearer. O servidor faz GET sem redirecionamento. Cada resposta deve conter até 10 mil ocorrências. Exemplo fictício do contrato interno:

```json
{"events":[{"id":"sessao-1","country":"BR","category":"music","status":"scheduled","title":"Concerto de exemplo","venue":"Teatro","city":"São Paulo","date":"2030-03-01","time":"19:30","lat":-23.55,"lon":-46.63,"artists":["Artista"],"genres":["Jazz"],"url":"https://www.eventim.com.br/event/exemplo"}]}
```

A data e a hora representam o horário local do evento. O identificador deve ser exclusivo por sessão. O link deve apontar para o domínio oficial da respectiva bilheteria. Remover do catálogo eventos encerrados ou alterados. Antes de liberar, testar com fontes autorizadas, CEP sem coordenadas, falhas parciais, duplicatas e aparelhos Android e iOS.
