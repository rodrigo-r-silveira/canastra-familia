"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Trophy,
  EyeOff,
  Calendar,
  ArrowRight,
  AlertCircle,
  Lock,
  UserCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { CampeonatoRow, PortalUser } from "@/types/domain";
import { formatDateBR, isCampeonatoEmSuspenseLocal } from "@/lib/utils/format";
import { Modal } from "@/components/ui/Modal";

interface AdminCampeonatosManagerProps {
  initialCampeonatos: CampeonatoRow[];
  user: PortalUser;
  defaultMinParticipacao?: number;
}

export function AdminCampeonatosManager({
  initialCampeonatos,
  user,
  defaultMinParticipacao = 20,
}: AdminCampeonatosManagerProps) {
  const router = useRouter();
  const [campeonatos, setCampeonatos] =
    useState<CampeonatoRow[]>(initialCampeonatos);
  const [createOpen, setCreateOpen] = useState(false);
  const [nome, setNome] = useState("");
  const [ano, setAno] = useState(String(new Date().getFullYear()));
  const [dataInicio, setDataInicio] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [dataFim, setDataFim] = useState(
    () => `${new Date().getFullYear()}-12-24`
  );
  const [minPart, setMinPart] = useState(String(defaultMinParticipacao));
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!user.isAdminGeral && !dataFim) {
      setErrorMsg(
        "Informe a Data de Fim estipulada para o campeonato."
      );
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("campeonatos")
        .insert({
          nome: nome.trim(),
          ano: ano ? Number.parseInt(ano, 10) : null,
          admin_id: user.id,
          data_inicio: dataInicio || null,
          data_fim: dataFim || null,
          min_participacao_ranking:
            Number.isNaN(Number.parseInt(minPart, 10))
              ? defaultMinParticipacao
              : Math.max(0, Math.min(100, Number.parseInt(minPart, 10))),
          status: "ATIVO",
        })
        .select("*")
        .single();

      if (error || !data) {
        throw new Error(error?.message ?? "Erro ao criar campeonato.");
      }

      const novo = data as CampeonatoRow;
      setCampeonatos((prev) => [novo, ...prev]);
      setCreateOpen(false);
      setNome("");
      router.push(`/admin/campeonatos/${novo.id}`);
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao criar campeonato."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-white/15 bg-brand-dark/95 p-6 shadow-felt sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
            {user.isAdminGeral
              ? "Gestão de Campeonatos"
              : user.role === "ADMIN_CAMPEONATO"
              ? "Meus Campeonatos"
              : "Campeonatos Delegados (Secretário)"}
          </h1>
          <p className="mt-1 text-xs text-white/65 sm:text-sm">
            {user.isAdminGeral
              ? "Acesso total a todos os campeonatos, jogadores, usuários e parâmetros."
              : user.role === "ADMIN_CAMPEONATO"
              ? "Você pode criar campeonatos, delegar secretários e gerir seus torneios até a data de encerramento."
              : "Você atua como secretário nos campeonatos delegados abaixo enquanto estiverem dentro do prazo."}
          </p>
        </div>

        {user.canCreateCampeonato && (
          <button
            type="button"
            onClick={() => {
              setMinPart(String(defaultMinParticipacao));
              setErrorMsg(null);
              setCreateOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-action px-5 py-3 text-sm font-bold text-black shadow-lg transition hover:bg-emerald-400"
          >
            <Plus className="h-5 w-5" />
            Novo Campeonato
          </button>
        )}
      </div>

      {campeonatos.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-brand-dark/70 p-10 text-center text-sm text-white/60">
          {user.canCreateCampeonato
            ? "Você ainda não possui campeonatos vinculados. Clique em \"Novo Campeonato\" acima para criar o torneio deste ano."
            : "Nenhum campeonato delegado a você no momento."}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {campeonatos.map((camp) => {
            const suspense = isCampeonatoEmSuspenseLocal(camp);
            const prazoExpirado =
              Boolean(camp.data_fim) && todayIso > (camp.data_fim ?? "");
            const isSecretarioAqui =
              !user.isAdminGeral &&
              camp.admin_id !== user.id &&
              user.secretarioCampeonatoIds.includes(camp.id);
            const lockedForNonGeral =
              !user.isAdminGeral &&
              (camp.status !== "ATIVO" || prazoExpirado);

            return (
              <Link
                key={camp.id}
                href={`/admin/campeonatos/${camp.id}`}
                className="group flex flex-col justify-between rounded-2xl border border-white/15 bg-brand-dark/90 p-5 shadow-card transition hover:-translate-y-0.5 hover:border-white/35"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                      <Trophy className="h-4 w-4 shrink-0 text-amber-400" />
                      {camp.nome}
                    </h2>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      {isSecretarioAqui && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/20 px-2 py-0.5 text-[11px] font-bold text-sky-300">
                          <UserCheck className="h-3 w-3" /> Secretário
                        </span>
                      )}
                      {suspense && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-brand-red/20 px-2 py-0.5 text-[11px] font-bold text-red-300">
                          <EyeOff className="h-3 w-3" /> Suspense
                        </span>
                      )}
                      {lockedForNonGeral ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-bold text-white/65">
                          <Lock className="h-3 w-3" /> Somente leitura
                        </span>
                      ) : (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            camp.status === "ATIVO"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : "bg-white/10 text-white/60"
                          }`}
                        >
                          {camp.status === "ATIVO" ? "Ativo" : "Finalizado"}
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="mt-2 flex items-center gap-1.5 text-xs text-white/60">
                    <Calendar className="h-3.5 w-3.5" />
                    {formatDateBR(camp.data_inicio)} a{" "}
                    {formatDateBR(camp.data_fim)}
                    {camp.origem === "IMPORTADO" && " · Importado"}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs font-bold text-emerald-300">
                  <span>
                    Corte:{" "}
                    {camp.minimo_jogos !== null
                      ? `${camp.minimo_jogos} jogos`
                      : `${camp.min_participacao_ranking}${
                          camp.modo_elegibilidade === "PERCENTUAL"
                            ? "%"
                            : " jogos"
                        }`}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    {lockedForNonGeral ? "Visualizar" : "Gerenciar"}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Criar Novo Campeonato"
        subtitle={
          user.isAdminGeral
            ? "Configure o período e o percentual mínimo de participação no ranking."
            : "A Data de Fim define até quando você e seus secretários poderão editar este campeonato."
        }
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {errorMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-brand-red/60 bg-brand-red/15 px-3 py-2.5 text-xs text-red-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-brand-red" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-white/70">
              Nome do Campeonato *
            </label>
            <input
              type="text"
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex: 19º Torneio de Canastra - Família Silveira"
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-brand-action focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-white/70">
                Ano
              </label>
              <input
                type="number"
                value={ano}
                onChange={(e) => setAno(e.target.value)}
                min={1990}
                max={2100}
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-brand-action focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-white/70">
                Participação Mín. (%)
              </label>
              <input
                type="number"
                value={minPart}
                onChange={(e) => setMinPart(e.target.value)}
                min={0}
                max={100}
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-brand-action focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-white/70">
                Data de Início
              </label>
              <input
                type="date"
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-brand-action focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-white/70">
                Data de Fim {!user.isAdminGeral && "*"}
              </label>
              <input
                type="date"
                required={!user.isAdminGeral}
                value={dataFim}
                onChange={(e) => setDataFim(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-brand-action focus:outline-none"
              />
            </div>
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="flex-1 rounded-xl border border-white/15 py-2.5 text-sm font-semibold text-white/80 hover:bg-white/10"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 rounded-xl bg-brand-action py-2.5 text-sm font-bold text-black hover:bg-emerald-400 disabled:opacity-50"
            >
              {saving ? "Criando..." : "Criar Campeonato"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
