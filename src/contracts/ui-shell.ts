import type { ReactNode } from "react";
import type { SessionUser, SystemStatus, Workspace } from "./index";

/**
 * Contrato congelado da fronteira entre:
 * - src/app/(protected)/layout.tsx (propriedade do Agente B - Auth/Workspace)
 * - src/components/layout/AppShell.tsx (propriedade do Agente A - Interface)
 */
export interface AppShellProps {
  user: SessionUser;
  workspace: Workspace;
  systemStatus: SystemStatus;
  children: ReactNode;
}
