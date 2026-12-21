# Teste local do WAVIA

## Prévia sem instalação

Baixe [WAVIA-Teste.html](WAVIA-Teste.html) pelo botão de download do GitHub e abra o arquivo no navegador. O roteiro integrado tem cinco etapas. A prévia tem interface própria e incorpora a lógica local desta revisão. Perfis e shows são fictícios. Nenhum dado sai do navegador.

## Telas do aplicativo

Na raiz do projeto, instale as dependências com `npm ci` e execute `npm run demo -- --web`. Para um emulador local, execute `npm run demo` e escolha a plataforma no terminal. O modo exige desenvolvimento e EXPO_PUBLIC_WAVIA_DEMO=1. O comando limita o servidor ao computador local. Para voltar ao login normal, pare o processo e use `npm start` sem a variável.

A faixa MODO DE TESTE identifica a sessão. Se aparecer o login, interrompa o teste. Use apenas dados inventados. O modo usa as telas do app com respostas locais, sem conta, GPS, fotos, servidores de música, compra ou envio de mensagens reais. O botão Reiniciar teste descarta as alterações.

| Onde testar | O que observar |
|---|---|
| Comunidade e Música | Remova Lua Nobre, altere os gêneros do perfil para Rock e confira Guitarras da Serra na Comunidade. |
| Privacidade e Radar | Ative o Radar, busque São Paulo e confira três eventos. A primeira apresentação reúne duas bilheterias. Por CEP fictício, os raios de 5, 10, 25 e 50 km retornam 1, 2, 4 e 5 shows. |
| Match e Namoro | Ative o modo com os filtros iniciais e curta Lia. A conexão é recíproca. Caio não retribui. Uma idade mínima abaixo de 18 deve ser recusada. |
| Amizades | Ative separadamente. A conversa com a mesma pessoa é independente da de Namoro. |
| Chat | Envie um texto fictício, pause o modo e confira se a conversa desaparece. Ao reativar, verifique o histórico. Bloquear remove as duas conexões. |
| Privacidade | Desbloqueie o perfil e confira que a conversa anterior continua apagada. Reinicie o teste. |

O percentual simulado usa a proporção de gostos em comum. A ordenação dos eventos usa a função do aplicativo. A simulação não valida o cálculo SQL, as regras de acesso no servidor, notificações remotas, conexões reais ou desempenho em aparelhos.
