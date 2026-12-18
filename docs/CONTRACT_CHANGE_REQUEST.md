# Contrato integrado ap�s a etapa paralela

18/12/2026: CreateAnalysisInput recebeu o campo opcional publicDataConfirmed:boolean. O campo preserva compatibilidade de chamadas existentes. O servidor exige true quando AI_FREE_ONLY=true antes de enviar dados ao provedor gratuito. Interface e valida��o do contrato foram atualizadas juntas na integra��o; nenhuma worktree paralela foi alterada.
