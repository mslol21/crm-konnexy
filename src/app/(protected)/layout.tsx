import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { getProtectedLayoutContext } from "@/server/auth/session";

export const dynamic = "force-dynamic";

export default async function ProtectedLayout({ children }: { children: ReactNode }) {
  const session = await getProtectedLayoutContext();

  if (!session) {
    redirect("/login");
  }

  return (
    <AppShell
      user={session.user}
      workspace={session.workspace}
      systemStatus={session.systemStatus}
    >
      {children}
    </AppShell>
  );
}
