"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { SessionStatusDto } from "@/contracts";
import { ApiClientError, apiClient } from "@/lib/api-client";
import { AlertBanner } from "@/components/ui/AlertBanner";
import { LoadingState } from "@/components/ui/StateBlocks";

export default function LoginPage() {
  const router = useRouter();
  const [session, setSession] = useState<SessionStatusDto | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [method, setMethod] = useState<"code" | "password">("code");
  const [otp, setOtp] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [demoSubmitting, setDemoSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function confirmAuthorizedSession() {
    const result = await apiClient.getSession();
    if (!result.data.authenticated) {
      throw new Error("Não foi possível liberar o acesso ao CRM. Verifique a permissão do proprietário e a conexão com o banco.");
    }
    router.replace("/");
    router.refresh();
  }

  async function postAuth(path: string, body: Record<string, string>) {
    const response = await fetch(`/api/auth/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Requested-With": "KonnexyCRM" },
      credentials: "same-origin",
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      throw new Error(response.status === 429
        ? "Muitas tentativas. Aguarde alguns instantes antes de tentar novamente."
        : "Não foi possível autenticar. Confira o e-mail e o código, ou solicite um novo código.");
    }
  }

  async function handleCodeLogin(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      if (!codeSent) {
        await postAuth("email-otp/send-verification-otp", { email: email.trim(), type: "sign-in" });
        setCodeSent(true);
      } else {
        await postAuth("sign-in/email-otp", { email: email.trim(), otp: otp.trim() });
        await confirmAuthorizedSession();
      }
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Falha de comunicação. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await apiClient.getSession();
        if (!active) return;
        setSession(res.data);
        if (res.data.authenticated) {
          router.replace("/");
        }
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiClientError) {
          setSessionError(err.message);
        } else {
          setSessionError("Não foi possível verificar o estado da sessão.");
        }
      } finally {
        if (active) setLoadingSession(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleEmailLogin(event: FormEvent) {
    event.preventDefault();
    setFormError(null);

    if (!email.trim() || !password) {
      setFormError("Informe seu e-mail e sua senha.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/sign-in/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "KonnexyCRM",
        },
        credentials: "same-origin",
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      if (!response.ok) {
        let message = "Credenciais inválidas ou acesso não autorizado.";
        try {
          const parsed = (await response.json()) as {
            error?: { message?: string };
            message?: string;
          };
          if (parsed?.error?.message) {
            message = parsed.error.message;
          } else if (parsed?.message) {
            message = parsed.message;
          }
        } catch {
          // Mantém mensagem padrão
        }
        setFormError(message);
        return;
      }

      await confirmAuthorizedSession();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Erro de comunicação ao tentar autenticar.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemoLogin() {
    setFormError(null);
    setDemoSubmitting(true);
    try {
      await apiClient.demoSession({ action: "login" });
      router.push("/");
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFormError(err.message);
      } else {
        setFormError("Não foi possível iniciar o modo demonstração.");
      }
    } finally {
      setDemoSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-8">
      <section className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-sm">
        <div className="mb-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Konnexy CRM
          </p>
          <h1 className="mt-1 text-xl font-bold text-[var(--text-primary)]">Acesso Interno</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Uso exclusivo do proprietário autorizado. Cadastro público desabilitado.
          </p>
        </div>

        {loadingSession ? (
          <LoadingState message="Verificando sessão..." />
        ) : (
          <div className="space-y-4">
            {sessionError ? (
              <AlertBanner variant="error" title="Erro de conexão" message={sessionError} />
            ) : null}

            {session && !session.authConfigured ? (
              <AlertBanner
                variant="warning"
                title="Autenticação não configurada"
                message="As variáveis de autenticação (Neon Auth) não estão configuradas neste ambiente."
              />
            ) : null}

            {formError ? <AlertBanner variant="error" message={formError} /> : null}

            <div className="flex gap-2" aria-label="Forma de acesso">
              {([ ["code", "Código por e-mail"], ["password", "Senha"] ] as const).map(([value, label]) => (
                <button key={value} type="button" aria-pressed={method === value}
                  disabled={submitting}
                  onClick={() => { setMethod(value); setFormError(null); setOtp(""); setPassword(""); setCodeSent(false); }}
                  className="rounded-md border border-[var(--border-subtle)] px-3 py-2 text-sm aria-pressed:bg-[var(--bg-muted)]">
                  {label}
                </button>
              ))}
            </div>

            <form onSubmit={method === "code" ? handleCodeLogin : handleEmailLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-sm font-medium text-[var(--text-primary)]"
                >
                  E-mail
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  disabled={submitting || !session?.authConfigured}
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setCodeSent(false); setOtp(""); }}
                  placeholder="seu-email@empresa.com.br"
                  className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] disabled:bg-[var(--bg-muted)] disabled:opacity-60"
                />
              </div>

              {method === "password" ? <div>
                <label
                  htmlFor="login-password"
                  className="block text-sm font-medium text-[var(--text-primary)]"
                >
                  Senha
                </label>
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  disabled={submitting || !session?.authConfigured}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] disabled:bg-[var(--bg-muted)] disabled:opacity-60"
                />
              </div> : codeSent ? <div>
                <p role="status" className="mb-3 text-sm text-[var(--text-secondary)]">
                  Código solicitado. Verifique a caixa de entrada e o spam do seu e-mail autorizado.
                </p>
                <label htmlFor="login-code" className="block text-sm font-medium">Código de acesso</label>
                <input id="login-code" type="text" inputMode="numeric" autoComplete="one-time-code"
                  required minLength={6} maxLength={6} pattern="[0-9]{6}" value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  disabled={submitting}
                  className="mt-1 w-full rounded-md border border-[var(--border-subtle)] bg-white px-3 py-2 text-sm" />
                <button type="button" disabled={submitting}
                  onClick={() => { setCodeSent(false); setOtp(""); setFormError(null); }}
                  className="mt-2 text-sm underline">Solicitar outro código</button>
              </div> : <p className="text-sm text-[var(--text-secondary)]">
                Receba um código para entrar sem precisar criar uma senha.
              </p>}

              <button
                type="submit"
                disabled={submitting || !session?.authConfigured}
                className="w-full rounded-md bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? "Aguarde..." : method === "code" && !codeSent ? "Enviar código de acesso" : "Entrar"}
              </button>
            </form>

            {session?.demoMode ? (
              <div className="border-t border-[var(--border-subtle)] pt-4">
                <p className="mb-2 text-xs font-medium text-amber-900">
                  Ambiente local com modo demonstração habilitado:
                </p>
                <button
                  type="button"
                  onClick={handleDemoLogin}
                  disabled={demoSubmitting}
                  className="w-full rounded-md border border-amber-400 bg-amber-100 px-4 py-2 text-sm font-semibold text-amber-950 hover:bg-amber-200 disabled:opacity-50"
                >
                  {demoSubmitting
                    ? "Iniciando demonstração..."
                    : "Entrar em Modo Demonstração Local (Dados Fictícios)"}
                </button>
              </div>
            ) : null}
          </div>
        )}
      </section>
    </main>
  );
}
