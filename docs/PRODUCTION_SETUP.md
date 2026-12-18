# Configura��o e valida��o do ambiente

Infraestrutura provisionada em 18/12/2026:

- Reposit�rio: mslol21/crm-konnexy.
- Vercel: crm-konnexy; fun��es em gru1, Node 24.
- Neon: projeto crm-konnexy, sweet-star-51397697, AWS S�o Paulo, organiza��o Massami no plano Free.
- Banco: crm_konnexy. Branch production: br-delicate-tooth-b6bxemby. Branch de testes isolada validation: br-aged-surf-b6zky4o7.
- Neon Auth habilitado; cadastro p�blico tamb�m bloqueado no provedor. Propriet�rio previamente cadastrado; acesso por c�digo de e-mail ou senha, sem criar senha provis�ria.
- Vari�veis de banco, autentica��o e propriet�rio salvas somente na Vercel. Nenhum segredo pertence a este documento.

## Build e migrations

O postinstall gera o Prisma Client. O script scripts/vercel-build.mjs aplica primeiro as migrations versionadas na branch de valida��o, executa lint, tipos e testes com credenciais de produ��o removidas do processo de testes e, somente ap�s sucesso, aplica as migrations em produ��o e executa o build Next.js.

TEST_DATABASE_URL e TEST_DIRECT_URL devem apontar � branch isolada. O script rejeita host de teste igual ao host de produ��o. Preview sem credenciais continua compilando, sem aplicar migrations ou simular persist�ncia. Produ��o sem banco configurado falha explicitamente.

## IA com pre�o zero

Integra��o OpenAI-compatible preservada, com suporte adicional a Vercel AI Gateway via OIDC. Ambiente configurado para nvidia/nemotron-3.5-lightning-free, conforme cat�logo oficial consultado na data acima, sem compra de cr�ditos, recarga autom�tica ou fallback pago. AI_FREE_ONLY=true faz uma consulta ao cat�logo antes de cada gera��o: indisponibilidade, pre�o n�o zero ou pre�o vari�vel bloqueiam a chamada. A oferta gratuita pode mudar ou exigir habilita��o da conta no Gateway.

Esse provedor n�o oferece garantia de n�o usar dados para treinamento. O painel pede confirma��o de dados p�blicos. No modo gratuito, o servidor bloqueia evid�ncias de mensagens de clientes/observa��es privadas e omite notas internas da empresa. Revisar o texto das evid�ncias e o perfil antes de confirmar. A IA n�o pesquisa a web por conta pr�pria nem envia mensagens a prospects.

Os modelos usados para desenvolver o software n�o s�o os modelos da IA dentro do CRM.

## Primeiro acesso e verifica��es manuais

Abrir /login, informar o e-mail propriet�rio e escolher C�digo por e-mail. O usu�rio solicita e digita o c�digo. Esse passo comprova acesso � caixa postal e n�o deve ser substitu�do por senha provis�ria compartilhada, leitura de OTP no banco ou bypass de autentica��o.

Ap�s o acesso, conferir cadastro, recarga, tarefa, negocia��o, logout e restaura��o de sess�o no navegador. N�o confundir build e testes automatizados com comprova��o do primeiro login real do propriet�rio. O estado do provedor de IA deve ser confirmado no ambiente publicado; autentica��o negada ou cr�ditos gratuitos indispon�veis n�o autorizam ativar cobran�a.
