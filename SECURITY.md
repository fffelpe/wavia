# Segurança do WAVIA

## Comunicação responsável

Não publique vulnerabilidades, dados pessoais, tokens, senhas ou provas de exploração em Issues ou Pull Requests.

Use **Security → Advisories → Report a vulnerability** neste repositório para um relato privado. Se o canal não estiver habilitado, solicite sua ativação ao mantenedor sem divulgar detalhes da falha publicamente.

Inclua passos mínimos de reprodução, impacto e versão afetada. Não teste contra contas ou dados de terceiros sem autorização.

## Escopo prioritário

Autenticação, autorização, Supabase RLS, verificação 18+, consentimento de localização, mensagens, perfis, OAuth, gateway e fluxos de CI.

## Política de segredos

Credenciais ficam exclusivamente em ambientes protegidos do servidor e nos secrets do provedor de implantação. Valores EXPO_PUBLIC_ são públicos. Não faça commit de arquivos .env, tokens, certificados privados ou documentos de verificação de idade.

Em caso de vazamento, revogue e substitua a credencial no provedor, investigue acessos e trate o histórico Git como potencialmente exposto. Apagar o arquivo atual não revoga o segredo.

## Observação

A presença destes controles no código não certifica a segurança da implantação. Configurações do GitHub e do Supabase devem ser auditadas separadamente.
