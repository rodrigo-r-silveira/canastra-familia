"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ShieldCheck,
  Lock,
  Mail,
  User,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type AuthTab = "login" | "signup" | "recovery";

export default function AdminLoginPage() {
  const router = useRouter();
  const [tab, setTab] = useState<AuthTab>("login");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  function switchTab(next: AuthTab) {
    setTab(next);
    setErrorMsg(null);
    setSuccessMsg(null);
  }

  async function handleGoogleOAuth() {
    setErrorMsg(null);
    setOauthLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=/admin`,
        },
      });
      if (error) {
        throw new Error(error.message);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Não foi possível iniciar login com Google. Verifique se o provedor Google está ativo no Supabase."
      );
      setOauthLoading(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error || !data.user) {
        throw new Error("E-mail ou senha inválidos.");
      }

      router.push("/admin");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro ao autenticar.");
      setLoading(false);
    }
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (password.length < 6) {
      setErrorMsg("A senha deve ter no mínimo 6 caracteres.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("As senhas informadas não conferem.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: nome.trim(),
            nome: nome.trim(),
          },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/admin`,
        },
      });

      if (error) {
        throw new Error(error.message);
      }

      if (data.session) {
        router.push("/admin");
        router.refresh();
        return;
      }

      setSuccessMsg(
        "Conta criada com sucesso! Verifique sua caixa de entrada para confirmar o e-mail (se a confirmação estiver ativa) e depois faça login."
      );
      setTab("login");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Não foi possível criar a conta."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleRecovery(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: `${window.location.origin}/auth/callback?next=/auth/redefinir-senha`,
        }
      );

      if (error) {
        throw new Error(error.message);
      }

      setSuccessMsg(
        "Se este e-mail estiver cadastrado, enviamos um link de recuperação de senha para a sua caixa de entrada."
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Erro ao solicitar recuperação de senha."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-6">
      <Link
        href="/"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white/60 hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Voltar para Início
      </Link>

      <div className="rounded-3xl border border-white/15 bg-brand-dark/95 p-6 shadow-felt sm:p-8">
        <div className="mb-5 text-center">
          <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-red/20 text-brand-red ring-1 ring-brand-red/40">
            <ShieldCheck className="h-7 w-7" />
          </span>
          <h1 className="text-2xl font-extrabold text-white">
            Área de Gestão
          </h1>
          <p className="mt-1 text-xs text-white/60">
            Bem-vindo a ferramenta de gestão de jogos de canastra
          </p>
        </div>

        {/* Abas Entrar / Criar Conta / Recuperar */}
        <div className="mb-5 grid grid-cols-3 gap-1 rounded-xl bg-black/50 p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => switchTab("login")}
            className={`rounded-lg py-2 transition ${
              tab === "login"
                ? "bg-brand-red text-white"
                : "text-white/60 hover:text-white"
            }`}
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={() => switchTab("signup")}
            className={`rounded-lg py-2 transition ${
              tab === "signup"
                ? "bg-brand-action text-black"
                : "text-white/60 hover:text-white"
            }`}
          >
            Criar Conta
          </button>
          <button
            type="button"
            onClick={() => switchTab("recovery")}
            className={`rounded-lg py-2 transition ${
              tab === "recovery"
                ? "bg-white/20 text-white"
                : "text-white/60 hover:text-white"
            }`}
          >
            Recuperar
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-brand-red/60 bg-brand-red/15 px-3.5 py-2.5 text-xs font-medium text-red-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-brand-red" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-medium text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Botão Google OAuth (disponível em Entrar e Criar Conta) */}
        {tab !== "recovery" && (
          <div className="mb-5">
            <button
              type="button"
              disabled={oauthLoading}
              onClick={handleGoogleOAuth}
              className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-white/20 bg-white px-4 py-2.5 text-sm font-bold text-black shadow transition hover:bg-gray-100 disabled:opacity-50"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.44a5.51 5.51 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.95 6.72-4.95z"
                />
              </svg>
              {oauthLoading ? "Conectando ao Google..." : "Continuar com Google"}
            </button>

            <div className="my-4 flex items-center gap-3">
              <div className="h-px flex-1 bg-white/10" />
              <span className="text-[11px] uppercase tracking-wider text-white/40">
                ou com e-mail
              </span>
              <div className="h-px flex-1 bg-white/10" />
            </div>
          </div>
        )}

        {/* Formulário de Login */}
        {tab === "login" && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/70">
                E-mail
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu-email@familia.com"
                  className="w-full rounded-xl border border-white/15 bg-black/50 py-3 pl-10 pr-4 text-sm text-white placeholder:text-white/30 focus:border-brand-red focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wider text-white/70">
                  Senha
                </label>
                <button
                  type="button"
                  onClick={() => switchTab("recovery")}
                  className="text-xs font-semibold text-emerald-300 hover:underline"
                >
                  Esqueci a senha
                </button>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-white/15 bg-black/50 py-3 pl-10 pr-4 text-sm text-white placeholder:text-white/30 focus:border-brand-red focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-brand-red py-3 text-sm font-bold text-white shadow-lg transition hover:bg-brand-red-dark disabled:opacity-50"
            >
              {loading ? "Entrando..." : "Entrar no Painel"}
            </button>
          </form>
        )}

        {/* Formulário de Criação de Conta */}
        {tab === "signup" && (
          <form onSubmit={handleSignup} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/70">
                Seu Nome
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
                <input
                  type="text"
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Emerson Silveira"
                  className="w-full rounded-xl border border-white/15 bg-black/50 py-3 pl-10 pr-4 text-sm text-white placeholder:text-white/30 focus:border-brand-action focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/70">
                E-mail
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu-email@familia.com"
                  className="w-full rounded-xl border border-white/15 bg-black/50 py-3 pl-10 pr-4 text-sm text-white placeholder:text-white/30 focus:border-brand-action focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/70">
                  Senha
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mín. 6 chars"
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-3 text-sm text-white placeholder:text-white/30 focus:border-brand-action focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/70">
                  Confirmar
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repita"
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-3 text-sm text-white placeholder:text-white/30 focus:border-brand-action focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-brand-action py-3 text-sm font-bold text-black shadow-lg transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {loading ? "Criando conta..." : "Criar Minha Conta"}
            </button>
          </form>
        )}

        {/* Formulário de Recuperação de Senha */}
        {tab === "recovery" && (
          <form onSubmit={handleRecovery} className="space-y-4">
            <p className="text-xs text-white/65">
              Informe o e-mail da sua conta para receber um link seguro de
              redefinição de senha.
            </p>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/70">
                E-mail cadastrado
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu-email@familia.com"
                  className="w-full rounded-xl border border-white/15 bg-black/50 py-3 pl-10 pr-4 text-sm text-white placeholder:text-white/30 focus:border-brand-action focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-white/15 py-3 text-sm font-bold text-white transition hover:bg-white/25 disabled:opacity-50"
            >
              {loading ? "Enviando..." : "Enviar Link de Recuperação"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
