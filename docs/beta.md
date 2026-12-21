# WAVIA — beta privada de interface

Acesse: https://wavia-beta-lf.halvedpaddock64.chatgpt.site

O Site privado exige a conta autorizada do ChatGPT. É um protótipo interativo Web separado do aplicativo nativo. Aplica a ordenação real de eventos do WAVIA e simula os fluxos sociais/localização/streaming/planos com fixtures. Não acessa dados de produção, não solicita GPS, não verifica idade real, não recebe documentos, não envia mensagens, não faz compras nem vende ingressos. Os perfis, nomes de locais e eventos são fictícios. As preferências de teste são locais; não escreva dados pessoais no chat fictício.

## Como testar

1. Abra Comunidade, explore e salve eventos, escolha novos gêneros e verifique a classificação.
2. Na Biblioteca, adicione ou remova artistas e simule uma conexão de streaming.
3. Ative Amizades ou Dating separadamente. Teste curtir, pular, bloquear, filtro regional e conversa simulada.
4. Ative o Radar; pesquise por cidade, CEP fictício 01000-000 ou GPS simulado. Negue a permissão e revise a alternativa manual. O mapa é ilustrativo.
5. No Perfil, troque Free/Premium de teste, altere as permissões e confira o tema adaptável.
6. Veja o Roteiro de teste e reinicie a demonstração quando quiser.

## Reprodução local

```sh
node scripts/build-beta.cjs
python3 -m http.server 4173 -d preview
```

Abra http://localhost:4173. O bundle `preview/engine.js` é gerado a partir dos módulos reais `src/streaming`. O protótipo não usa SDKs nativos nem credenciais.

## Próxima fase

- A [beta nativa 0.3.0](native-beta.md) incorpora os principais padrões de interface e um roteiro de teste para 12 convidados. O protótipo Web não é o APK/AAB/IPA.
- Definir os identificadores de pacote e bundle, criar ambiente de staging isolado, habilitar chaves restritas e verificação de idade real.
- Gerar builds EAS assinadas para distribuição interna, TestFlight e testes da Play Console após validar os bloqueios de lançamento. A publicação nas lojas ainda não ocorreu.

Validação desta versão: sintaxe JavaScript e bundle de recomendação conferidos; navegador desktop: Comunidade, Biblioteca, favoritos, integração simulada, Radar desligado, permissão negada, mapa fictício, Amizades, região, match e limites Premium. Layout responsivo implementado; falta teste em celulares físicos.
