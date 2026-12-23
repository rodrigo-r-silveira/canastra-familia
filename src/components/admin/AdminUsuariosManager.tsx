"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  UserCog,
  ShieldCheck,
  Award,
  UserX,
  AlertCircle,
  CheckCircle2,
  Mail,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { AdminRole, UsuarioSistemaRow } from "@/types/domain";
import { formatDateTimeBR } from "@/lib/utils/format";

interface AdminUsuariosManagerProps {
  initialUsuarios: UsuarioSistemaRow[];
  currentUserId: string;
}

export function AdminUsuariosManager({
  initialUsuarios,
  currentUserId,
}: AdminUsuariosManagerProps) {
  const router = useRouter();
  const [usuarios, setUsuarios] =
    useState<UsuarioSistemaRow[]>(initialUsuarios);
  const [emailInput, setEmailInput] = useState("");
  const [roleInput, setRoleInput] = useState<AdminRole>("ADMIN_CAMPEONATO");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function applyRole(email: string, role: AdminRole | null, key: string) {
    setFeedback(null);
    setBusyId(key);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("gerenciar_admin_usuario", {
        p_email: email,
        p_role: role,
      });

      if (error || !data) {
        throw new Error(error?.message ?? "Erro ao atualizar perfil.");
      }

      const res = data as {
        user_id: string;
        email: string;
        nome?: string | null;
        role: AdminRole | null;
      };

      setUsuarios((prev) => {
        const exists = prev.some((u) => u.user_id === res.user_id);
        if (exists) {
          return prev.map((u) =>
            u.user_id === res.user_id ? { ...u, admin_role: res.role } : u
          );
        }
        return [
          {
            user_id: res.user_id,
            email: res.email,
            nome: res.nome ?? null,
            criado_em: new Date().toISOString(),
            admin_role: res.role,
          },
          ...prev,
        ];
      });

      setEmailInput("");
      setFeedback({
        type: "success",
        text: role
          ? `Perfil "${
              role === "ADMIN_GERAL"
                ? "Administrador Geral"
                : "Administrador de Campeonato"
            }" atribuído para ${res.email}.`
          : `Permissão administrativa removida de ${res.email}.`,
      });
      router.refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Erro ao atualizar usuário.",
      });
    } finally {
      setBusyId(null);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!emailInput.trim()) return;
    void applyRole(emailInput.trim(), roleInput, "form");
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-white/15 bg-brand-dark/95 p-6 shadow-felt">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-extrabold text-white sm:text-3xl">
              <UserCog className="h-6 w-6 text-emerald-400" />
              Usuários e Perfis Administrativos
            </h1>
            <p className="mt-1 text-xs text-white/65 sm:text-sm">
              Promova familiares cadastrados para{" "}
              <strong className="text-amber-300">
                Administrador de Campeonato
              </strong>{" "}
              (rotativo anual) ou revogue acessos.
            </p>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" /> Exclusivo Admin Geral
          </span>
        </div>

        {feedback && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium ${
              feedback.type === "error"
                ? "border-brand-red/60 bg-brand-red/15 text-red-200"
                : "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
            }`}
          >
            {feedback.type === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0 text-brand-red" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <form
          onSubmit={handleFormSubmit}
          className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-12"
        >
          <div className="relative sm:col-span-6">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
            <input
              type="email"
              required
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="E-mail da conta já criada no app..."
              className="w-full rounded-xl border border-white/15 bg-black/50 py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-white/35 focus:border-brand-action focus:outline-none"
            />
          </div>
          <select
            value={roleInput}
            onChange={(e) => setRoleInput(e.target.value as AdminRole)}
            className="rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white sm:col-span-3"
          >
            <option value="ADMIN_CAMPEONATO">Admin de Campeonato</option>
            <option value="ADMIN_GERAL">Administrador Geral</option>
          </select>
          <button
            type="submit"
            disabled={busyId === "form"}
            className="rounded-xl bg-brand-action px-4 py-2.5 text-sm font-bold text-black transition hover:bg-emerald-400 disabled:opacity-50 sm:col-span-3"
          >
            {busyId === "form" ? "Salvando..." : "Atribuir Perfil"}
          </button>
        </form>
      </div>

      {/* Lista de contas cadastradas */}
      <div className="rounded-3xl border border-white/15 bg-brand-dark/95 p-5 shadow-card sm:p-6">
        <h2 className="mb-4 text-base font-bold text-white">
          Contas Registradas ({usuarios.length})
        </h2>

        <div className="space-y-2.5">
          {usuarios.map((u) => {
            const isSelf = u.user_id === currentUserId;
            return (
              <div
                key={u.user_id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-black/40 p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold text-white">
                      {u.nome ?? u.email}
                      {isSelf && (
                        <span className="ml-1.5 text-xs text-white/45">
                          (você)
                        </span>
                      )}
                    </p>
                    {u.admin_role === "ADMIN_GERAL" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                        <ShieldCheck className="h-3 w-3" /> Admin Geral
                      </span>
                    ) : u.admin_role === "ADMIN_CAMPEONATO" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                        <Award className="h-3 w-3" /> Admin de Campeonato
                      </span>
                    ) : (
                      <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] text-white/60">
                        Conta Comum / Secretário
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-white/55">
                    {u.email} · Cadastrado em {formatDateTimeBR(u.criado_em)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {u.admin_role !== "ADMIN_CAMPEONATO" && !isSelf && (
                    <button
                      type="button"
                      disabled={busyId === u.user_id}
                      onClick={() =>
                        void applyRole(u.email, "ADMIN_CAMPEONATO", u.user_id)
                      }
                      className="rounded-lg bg-amber-400/20 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-400/30 disabled:opacity-50"
                    >
                      Tornar Admin de Campeonato
                    </button>
                  )}
                  {u.admin_role !== "ADMIN_GERAL" && (
                    <button
                      type="button"
                      disabled={busyId === u.user_id}
                      onClick={() =>
                        void applyRole(u.email, "ADMIN_GERAL", u.user_id)
                      }
                      className="rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-50"
                    >
                      Tornar Admin Geral
                    </button>
                  )}
                  {u.admin_role !== null && !isSelf && (
                    <button
                      type="button"
                      disabled={busyId === u.user_id}
                      onClick={() => void applyRole(u.email, null, u.user_id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-brand-red/20 px-3 py-1.5 text-xs font-bold text-red-300 hover:bg-brand-red/35 disabled:opacity-50"
                    >
                      <UserX className="h-3.5 w-3.5" /> Revogar
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

