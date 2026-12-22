<p align="center">
  <img src="docs/images/wavia.svg" width="100%" alt="WAVIA — Find your frequency.">
</p>

<p align="center"><strong>Uma rede social musical para maiores de 18 anos.</strong><br>
Em desenvolvimento para Android e iOS.</p>

<p align="center">
  <a href="#premissa">Premissa</a> ·
  <a href="#telas">Telas</a> ·
  <a href="#privacidade">Privacidade</a> ·
  <a href="#desenvolvimento">Desenvolvimento</a>
</p>

## Premissa

Uma faixa pode ser o começo de uma conversa. No **WAVIA**, você escolhe os artistas, álbuns e músicas que fazem parte da sua história. Essas escolhas ajudam a encontrar pessoas com gostos em comum e a descobrir shows que combinam com você.

Imagine que você favoritou Chic e escolheu disco e deep house entre seus estilos preferidos. Na Comunidade, pode aparecer uma festa com esses estilos. Se ativar Amizades, você também pode conhecer alguém que curte a mesma banda e ver o que vocês têm em comum antes de iniciar uma conversa.

## Telas

Prévias ilustrativas com dados simulados. Toque em uma tela para ampliar.

| [Comunidade](docs/images/comunidade.svg) | [Biblioteca](docs/images/biblioteca.svg) | [Sintonia](docs/images/sintonia.svg) | [Radar](docs/images/radar.svg) |
|:---:|:---:|:---:|:---:|
| [![Eventos sugeridos por estilo](docs/images/comunidade.svg)](docs/images/comunidade.svg) | [![Busca de artistas e favoritos](docs/images/biblioteca.svg)](docs/images/biblioteca.svg) | [![Afinidade e interesses em comum](docs/images/sintonia.svg)](docs/images/sintonia.svg) | [![Conceito de busca de shows por cidade](docs/images/radar.svg)](docs/images/radar.svg) |
| Eventos que combinam com seu gosto | Artistas, álbuns e faixas favoritos | Afinidade para amizade ou namoro | Busca por cidade, CEP ou localização autorizada |

## Privacidade

- A Comunidade começa ativa. Amizades e Namoro são opcionais e têm preferências próprias.
- A data de nascimento é privada. O aplicativo exige idade mínima de 18 anos.
- O Radar começa desativado. Para pesquisar por cidade, ative-o em Privacidade. A busca por cidade ou CEP de referência não solicita GPS. O modo Minha localização é opcional e usa somente uma posição aproximada durante a busca. Consulte as [fontes e limites do Radar](docs/radar.md). A abertura do Google Maps é opcional. O Radar separa eventos de locais musicais, com Google Places disponível quando o gateway habilitar a integração.
- Amizades e Dating podem usar região aproximada com consentimento independente. Nenhuma localização pessoal aparece no mapa. Consulte [privacidade regional](docs/access.md#descoberta-regional-privada).
- O app permite bloquear e denunciar perfis. A conversa fica disponível após o interesse mútuo.

## Música e afinidade

Em Privacidade, você pode adaptar as cores aos gêneros do perfil durante a sessão.

A Biblioteca usa o **MusicBrainz** para identificar artistas, álbuns e gravações. A sintonia considera os favoritos em comum e o tamanho das duas bibliotecas. Um único artista compartilhado tem menos peso do que várias coincidências. O percentual descreve afinidade musical.

Os conectores de **YouTube, Spotify, Apple Music e Deezer** estão em validação. A leitura acontece por sessão e depende de autorização. No YouTube, a busca considera vídeos curtidos da categoria Música. O usuário escolhe quais gravações identificadas entram nos favoritos.

Consulte os [limites de leitura e requisitos de autenticação](STREAMING.md) antes de testar com contas reais.

Experimente a [beta privada de interface](docs/beta.md). A [WAVIA Beta nativa 0.3.0](docs/native-beta.md) está preparada para uma rodada controlada com 12 convidados, com dados simulados e feedback; ainda não tem build assinada nem publicação nas lojas. Consulte a [recomendação musical](docs/recommendations.md) e o [checklist de desenvolvimento](docs/roadmap.md).

## Site institucional

A página de apresentação tem uma demonstração do Radar com dados fictícios. Rode `npm run test:site` para gerar e verificar os arquivos estáticos. Consulte a [configuração de publicação](site/README.md).

## Desenvolvimento

O aplicativo usa React Native, Expo Router e Supabase. Use Node.js 24 e npm.

```sh
git clone https://github.com/fffelpe/wavia.git
cd wavia
npm ci
npm start
```

Para abrir o projeto, use `npm run android`, `npm run ios` ou `npm run web`. Para testar o retorno da autorização de streaming, use uma compilação nativa com o esquema `wavia`.

### Configuração

| Componente | Onde configurar |
| --- | --- |
| Aplicativo | Copie [`.env.example`](.env.example) para `.env.local`. A URL de streaming é opcional para abrir a interface. |
| Servidor de música | Copie [`gateway/.env.example`](gateway/.env.example) para `gateway/.env` no servidor. Siga o [guia de conexão](STREAMING.md) e execute `node --env-file=gateway/.env gateway/server.cjs` na raiz. |
| Supabase | O [cliente](src/components/Wavia.js) e o [servidor](gateway/server.cjs) usam o projeto WAVIA por padrão. Confira o [guia do ambiente de testes](docs/validation.md) antes de usar dados de teste. Uma instalação independente exige configurar os dois e provisionar as funções e tabelas. |
| Autenticação | O retorno do Supabase usa `wavia://auth`. O servidor recebe o retorno OAuth em `/callback` e redireciona para `wavia://stream-done`. |

Mantenha as credenciais dos provedores no servidor. Variáveis com prefixo `EXPO_PUBLIC_` são visíveis no aplicativo.

### Verificações

```sh
npm test
npm run typecheck
npm run lint
```

Os testes locais usam respostas simuladas. A [validação no GitHub Actions](.github/workflows/streaming.yml) também exporta os pacotes JavaScript para Android e iOS.

## Planos e verificação de idade

A próxima etapa de pré-lançamento estabelece o controle de acesso 18+, Free e Premium no servidor. Consulte [Planos e acesso 18+](docs/access.md). Nenhuma cobrança real ou confirmação externa de idade está habilitada nesta etapa.
