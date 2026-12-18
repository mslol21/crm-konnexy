# Piloto funcional Konnexy

## Fluxo entregue

Encontrar clientes → selecionar serviço, segmento e região → consultar dados públicos → conferir fontes e hipóteses → salvar empresas selecionadas → ficha com evidência, negociação pesquisada e tarefa de verificação → preparar mensagem → confirmar contato realizado → agendar retorno → acompanhar etapas existentes no funil.

O piloto oferece site/presença digital, Google Perfil, cardápio e vitrine. Segmentos de alimentação são obrigatórios para cardápio; vitrine atende segmentos de produtos. Regiões disponíveis: Guaianases, Itaquera, Tatuapé, Mooca, Suzano e Mogi das Cruzes, por centros aproximados e raio 3 km, sem garantia de limites administrativos.

## Banco e segurança

A migração 20261218010000_discovery adiciona DiscoverySearch para resultados e controle de consumo. Ela é testada no branch Neon de validação antes de produção. Consultas e importações exigem sessão owner, escopo de workspace e CSRF. IDs de resultados são relidos no servidor; o navegador não fornece dados de empresa para importação. A transação e o lock por workspace impedem duas importações concorrentes de criarem os mesmos registros. Duplicatas por fonte, domínio próprio ou telefone são reutilizadas; registros arquivados ou Não contatar não recebem novas tarefas/negociações pela busca. Domínios compartilhados de redes sociais não identificam uma empresa.

O salvamento inicial cria evidência pública, perfil Konnexy correspondente ao serviço, empresa, negociação em Pesquisado e tarefa de verificar os dados. Não existe disparo automático de mensagens. Copiar rascunho não registra contato; o registro depende da confirmação explícita do usuário.

## Fonte gratuita

Endpoint: https://ovp.dresel.systems/api-sa/interpreter. Termos e privacidade: https://ovp.dresel.systems/faq.html. A operadora permite uso comercial sem cadastro/chave. Não são enviados dados de clientes, nomes do usuário ou notas; somente região e categoria fixas. Limite interno de 8 buscas novas por workspace em 24 horas, intervalo de 30 segundos e cache de sete dias. Retorno limitado a 40 objetos. Não há dependência de API paga ou de IA para este fluxo.

Dados © OpenStreetMap contributors, ODbL: https://www.openstreetmap.org/copyright. Atribuição aparece nos resultados e nas notas exportadas. A cobertura é parcial; dados podem estar antigos. Telefone/site ausente na fonte não demonstra ausência na empresa. A triagem organiza a conferência pelos dados disponíveis e não estima chance de compra. Em falhas de rede a tela apresenta erro explícito e acesso a pesquisa manual/CSV; não inventa empresas.

## IA opcional

O provedor de IA continua sujeito à verificação da conta Vercel (403 customer_verification_required). Nenhuma contratação ou recarga automática foi realizada. Rascunhos e triagem funcionam por regras/modelos sem IA. A integração de IA existente mantém a restrição a modelo de preço zero, sem fallback pago.

## Validação

Testes incluem persistência no Neon de validação, cache, controle de ritmo, isolamento entre workspaces, rejeição de IDs adulterados, importação completa, idempotência, opt-out e interações de interface. O build também verifica a conexão real da aplicação com o banco e consulta a disponibilidade da fonte pública. A última etapa prática é o proprietário entrar e realizar sua primeira abordagem comercial.
