# Contrato integrado após a etapa paralela

18/12/2026: CreateAnalysisInput recebeu o campo opcional publicDataConfirmed:boolean. O campo preserva compatibilidade de chamadas existentes. O servidor exige true quando AI_FREE_ONLY=true antes de enviar dados ao provedor gratuito. Interface e validação do contrato foram atualizadas juntas na integração; nenhuma worktree paralela foi alterada.

18/12/2026 (Playbooks MIT):
- Adicionado `src/contracts/playbooks.ts` com `AnalysisPlaybookIdSchema`, `ProspectingBranchSchema`, `AuditControlFindingSchema` e catálogo `ANALYSIS_PLAYBOOKS` (baseado em `marketingskills` e `claude-ads` sob licença MIT).
- `CreateAnalysisInputSchema` recebeu `playbookId` com default `"full_diagnostic"` (retrocompatível).
- `AnalysisOutputSchema` recebeu campos opcionais `playbookId`, `prospectingBranch`, `auditChecklist`, `quickWins` e `outreachAngles`, preservando 100% de compatibilidade com análises já gravadas no banco.
