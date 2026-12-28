# Recomendação musical — WAVIA

## Radar e Comunidade

Os resultados de eventos autorizados são processados no dispositivo. O algoritmo usa favoritos explícitos de artistas e gêneros escolhidos no perfil. Não coleta histórico de localização, não deduz características pessoais e não transmite preferências musicais ao Google Maps.

- Artista favorito identificado por igualdade de nome normalizado tem prioridade sobre gênero exato. Gênero exato tem prioridade sobre uma família musical relacionada (por exemplo, Deep House e Soulful House).
- Metadados de artista e gênero não se confundem. Motivos sem tipo vindos da Comunidade têm peso reduzido.
- Os pesos são regras de ordenação, não porcentagens de compatibilidade, probabilidades ou garantias. Cada evento mostra até seis motivos verificáveis.
- A taxonomia inicial cobre House, Techno, Jazz, Rock, Soul, Hip-hop, Samba e Música brasileira. Os demais gêneros ainda podem coincidir exatamente. Ela é deliberadamente conservadora; não é uma classificação completa de música.
- Cartões duplicados mesclam artistas, gêneros e links das fontes; metadados repetidos não aumentam a pontuação. Eventos com horários diferentes permanecem separados.
- O usuário pode escolher **Para você**, **Em breve**, ou **Mais próximos** (nas consultas por CEP/GPS). Eventos sem distância não são apresentados como próximos. Sem favoritos, usa distância quando disponível e data.
- **Ver shows parecidos** compara os artistas e gêneros de um evento com os demais resultados da busca atual. Prioriza o mesmo artista, depois o mesmo gênero e depois uma família relacionada. Os favoritos desempatam sugestões com a mesma pontuação de semelhança. A comparação não usa motivos sem tipo, não faz novas consultas e termina ao voltar à lista ou mudar a busca.
- A Comunidade aplica a mesma classificação aos eventos retornados pela RPC existente. Não solicita GPS. Não altera a cobertura das fontes.

## Amizades e Dating

As sugestões usam o algoritmo simétrico anterior (artistas, gravações, álbuns, gêneros, famílias e décadas, com pesos por categoria e confiança pelo volume de coincidências). A migração permite que uma família musical em comum gere uma sugestão inicial, limitada a 18 pontos quando não existe coincidência direta; década em comum, isoladamente, não gera sugestão. O percentual da interface é afinidade musical, não probabilidade de interesse romântico.

O banco verifica idade adulta comprovada de ambos, modalidade ativa, intervalos etários mutuamente compatíveis, bloqueios, região aproximada opcional e filtro de sintonia antes de calcular preferências de candidatos. Mantém a regra de Premium no Dating. As rotas de descoberta existentes permanecem; não há nova exposição de dados pessoais ou células de localização. A família musical é retornada como motivo relacionado, não como artista ou faixa compartilhada.

A migração substitui apenas a função interna do PR de localização (a função pública continua a mesma). As permissões de execução continuam privadas. A taxonomia do SQL deve permanecer alinhada com o JavaScript; os testes verificam essa correspondência. Ainda é necessário medir o desempenho com volumes reais em staging e revisar a taxonomia com usuários.

## Validação e próximos testes

- Testes locais de ordenação, acentos, duplicatas, famílias, motivos sem tipo, metadados ausentes e ordenação manual.
- Testes SQL com fixtures de idade, bloqueios, preferências, região e limiar de afinidade.
- Antes de liberar, aplicar as migrações em um projeto Supabase separado, executar os testes com contas de teste, validar a RPC de descoberta existente e medir o tempo da consulta com bibliotecas grandes.
- Validar eventos reais autorizados, diferenças de horário, ausência de metadados e a interface Android/iOS. Nenhum provedor foi habilitado nesta etapa.

Em empates de artista ou gênero exato, famílias relacionadas adicionais desempatam antes da distância. Cada família conta uma vez, com limite de quatro. Sessões com o mesmo instante em fusos explícitos são agrupadas. Horários locais sem fuso permanecem separados dos horários UTC.