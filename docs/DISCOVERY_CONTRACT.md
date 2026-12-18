# Prospecção gratuita — contrato integrado

Integração de contrato realizada antes de iniciar o trabalho paralelo. Tipos em src/contracts/discovery.ts e cliente em src/lib/discovery-client.ts ficam congelados durante a implementação de frontend e backend.

POST /api/discovery/search: região, segmento e serviço selecionados dentre as opções fixas. Resposta com sessão de pesquisa persistida, empresas reais e fonte OpenStreetMap. Sem dados simulados em produção. Candidatos são hipóteses a validar; ausência de site na fonte não prova ausência de site na empresa.

POST /api/discovery/save: IDs da sessão e dos candidatos. O servidor relê os candidatos persistidos, valida workspace e evita duplicação por fonte e contato. Ao salvar cria empresa, evidência, negociação na etapa pesquisada e tarefa de verificação. Nenhum envio de mensagem.

O uso interno piloto limita consultas novas por workspace, reaproveita resultados por sete dias e usa uma região aproximada de raio 3 km. Sem contratação de serviço ou consumo de IA paga. Fonte pública pode ficar indisponível e não tem cobertura completa. Dados OSM sob ODbL com atribuição em interface, evidência e exportação.
