# Site institucional do WAVIA

Na raiz do repositório, execute `node site/check.cjs` para gerar o site e validar a demonstração. A saída em `site/public` contém apenas os arquivos estáticos. A demonstração usa a classificação do app e oito shows fictícios. Não há formulário, rastreamento, API social ou acesso ao GPS.

Para implantação com Git na Cloudflare, use um projeto exclusivo para o site, com diretório raiz `site`, comando de build `node build.cjs` e saída `public` no Pages. Para Workers Static Assets, use o mesmo build e `npx wrangler deploy` nesse diretório. Não reutilize o Worker da API beta. Vincule apenas `joinwavia.social` ao site depois de verificar a prévia e os registros existentes. Preserve os registros de e-mail e de teste.

Confirme a página inicial, os quatro estilos, a página 404 e a ausência de chamadas ao beta. Para reversão, selecione a versão anterior do site no painel de implantações.
