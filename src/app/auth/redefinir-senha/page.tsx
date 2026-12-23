"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Lock, CheckCircle2, AlertCircle, ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function RedefinirSenhaPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (password.length < 6) {
      setErrorMsg("A nova senha deve ter pelo menos 6 caracteres.");
      return;
    }
    if (password !== confirm) {
      setErrorMsg("As senhas não conferem.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        throw new Error(error.message);
      }
      setDone(true);
      setTimeout(() => {
        router.push("/admin");
        router.refresh();
      }, 1800);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao redefinir senha."
      );
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-10">
      <Link
        href="/admin/login"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white/60 hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Voltar para Login
      </Link>

      <div className="rounded-3xl border border-white/15 bg-brand-dark/95 p-6 shadow-felt sm:p-8">
        <div className="mb-6 text-center">
          <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40">
            <Lock className="h-7 w-7" />
          </span>
          <h1 className="text-2xl font-extrabold text-white">
            Definir Nova Senha
          </h1>
          <p className="mt-1 text-xs text-white/60">
            Escolha uma nova senha para acessar sua conta.
          </p>
        </div>

        {done ? (
          <div className="rounded-2xl border border-emerald-400/50 bg-emerald-500/15 p-4 text-center text-sm text-emerald-200">
            <CheckCircle2 className="mx-auto mb-2 h-8 w-8 text-emerald-400" />
            Senha atualizada com sucesso! Redirecionando para o painel...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMsg && (
              <div className="flex items-center gap-2 rounded-xl border border-brand-red/60 bg-brand-red/15 px-3.5 py-2.5 text-xs text-red-200">
                <AlertCircle className="h-4 w-4 shrink-0 text-brand-red" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/70">
                Nova Senha
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="w-full rounded-xl border border-white/15 bg-black/50 px-4 py-3 text-sm text-white focus:border-brand-action focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/70">
                Confirmar Nova Senha
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Repita a senha"
                className="w-full rounded-xl border border-white/15 bg-black/50 px-4 py-3 text-sm text-white focus:border-brand-action focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-brand-action py-3 text-sm font-bold text-black shadow-lg transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {saving ? "Salvando..." : "Salvar Nova Senha"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

