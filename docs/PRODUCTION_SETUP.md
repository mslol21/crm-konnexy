# Configuração e validação do ambiente

Infraestrutura provisionada em 18/12/2026:

- Repositório: mslol21/crm-konnexy.
- Vercel: crm-konnexy; funções em gru1, Node 24.
- Neon: projeto crm-konnexy, sweet-star-51397697, AWS São Paulo, organização Massami no plano Free.
- Banco: crm_konnexy. Branch production: br-delicate-tooth-b6bxemby. Branch de testes isolada validation: br-aged-surf-b6zky4o7.
- Neon Auth habilitado; cadastro público também bloqueado no provedor. Proprietário previamente cadastrado; acesso por código de e-mail ou senha, sem criar senha provisória.
- Variáveis de banco, autenticação e proprietário salvas somente na Vercel. Nenhum segredo pertence a este documento.

## Build e migrations

O postinstall gera o Prisma Client. O script scripts/vercel-build.mjs aplica primeiro as migrations versionadas na branch de validação, executa lint, tipos e testes com credenciais de produção removidas do processo de testes e, somente após sucesso, aplica as migrations em produção e executa o build Next.js.

TEST_DATABASE_URL e TEST_DIRECT_URL devem apontar à branch isolada. O script rejeita host de teste igual ao host de produção. Preview sem credenciais continua compilando, sem aplicar migrations ou simular persistência. Produção sem banco configurado falha explicitamente.

## IA com preço zero

Integração OpenAI-compatible preservada, com suporte adicional a Vercel AI Gateway via OIDC. Ambiente configurado para nvidia/nemotron-3.5-lightning-free, conforme catálogo oficial consultado na data acima, sem compra de créditos, recarga automática ou fallback pago. AI_FREE_ONLY=true faz uma consulta ao catálogo antes de cada geração: indisponibilidade, preço não zero ou preço variável bloqueiam a chamada. A oferta gratuita pode mudar ou exigir habilitação da conta no Gateway.

Esse provedor não oferece garantia de não usar dados para treinamento. O painel pede confirmação de dados públicos. No modo gratuito, o servidor bloqueia evidências de mensagens de clientes/observações privadas e omite notas internas da empresa. Revisar o texto das evidências e o perfil antes de confirmar. A IA não pesquisa a web por conta própria nem envia mensagens a prospects.

Os modelos usados para desenvolver o software não são os modelos da IA dentro do CRM.

## Primeiro acesso e verificações manuais

## Resultado observado em produção

A migration 20261218000000_init foi aplicada em production e validation. O deploy 8180d12 passou nos 46 testes da suíte original desta configuração e ficou READY. /api/session confirmou banco e Neon Auth configurados; /api/companies retornou 401 sem sessão.

O preflight real da IA retornou HTTP 403 customer_verification_required: a Vercel exige verificação da conta antes de liberar o Gateway. Nenhum crédito foi comprado e nenhuma recarga foi ativada. A aplicação trata esse bloqueio com uma mensagem específica. O token OIDC é lido do cabeçalho da Function em cada pedido, sem cache global de credenciais. O primeiro login do proprietário continua dependendo de sua ação e do código recebido na caixa postal.

Abrir /login, informar o e-mail proprietário e escolher Código por e-mail. O usuário solicita e digita o código. Esse passo comprova acesso à caixa postal e não deve ser substituído por senha provisória compartilhada, leitura de OTP no banco ou bypass de autenticação.

Após o acesso, conferir cadastro, recarga, tarefa, negociação, logout e restauração de sessão no navegador. Não confundir build e testes automatizados com comprovação do primeiro login real do proprietário. O estado do provedor de IA deve ser confirmado no ambiente publicado; autenticação negada ou créditos gratuitos indisponíveis não autorizam ativar cobrança.
