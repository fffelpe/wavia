# WAVIA — Beta privada de interface

Demonstração isolada, estática e responsiva. Os eventos, locais, perfis, conversas, planos, conexões de streaming e autorizações são fictícios. Nenhum pedido ao GPS, Google Maps, Supabase ou serviço de streaming; nenhuma senha ou cartão é solicitado.

- `dist/index.html`, `dist/style.css` e `dist/app.js`: interface e fluxo de teste.
- `dist/engine.js`: módulos reais de recomendação e ordenação do WAVIA (sprint de recomendações), empacotados localmente.
- `dist/club.webp`: arte original gerada para esta interface.
- Preferências, favoritos, checklist e estados de simulação ficam no navegador. Texto de conversas só fica em memória durante a sessão. O botão Reiniciar demonstração restaura os dados fictícios.

Não substitui o aplicativo React Native, a verificação real de idade, staging com credenciais restritas ou os testes nas lojas. A versão pública depende de homologação das funcionalidades e das políticas de privacidade e segurança.

## Teste manual
Acesse a Comunidade, altere gêneros/favoritos, simule conexão musical, ative/desative Radar e Sintonia, teste permissão negada e planos, navegue entre eventos/locais e marque tarefas no roteiro.

Para a cópia no GitHub WAVIA, execute `node scripts/build-beta.cjs` na raiz do repositório antes de iniciar o servidor estático; o script também recompõe as imagens a partir dos arquivos base64 versionados.
