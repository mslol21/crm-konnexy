import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell
      user={{
        id: "base-stub",
        email: "proprietario@konnexy.local",
        name: "Proprietário (Stub Base)",
      }}
      workspace={{
        id: "11111111-1111-4111-8111-111111111111",
        name: "Konnexy Interno",
      }}
      systemStatus={{
        demoMode: false,
        authConfigured: false,
        dbConfigured: false,
        aiConfigured: false,
        blockers: ["Integração de autenticação do servidor pendente (Agente B)."],
      }}
    >
      {children}
    </AppShell>
  );
}
