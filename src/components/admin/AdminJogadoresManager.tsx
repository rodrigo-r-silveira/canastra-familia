"use client";

import { useMemo, useState } from "react";
import {
  Search,
  UserPlus,
  Trash2,
  Check,
  X,
  AlertCircle,
  Pencil,
  Calendar,
  ShieldCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { JogadorRow, SexoJogador, StatusJogador } from "@/types/domain";
import {
  calculateAge,
  formatDateBR,
  formatSexo,
  normalizeText,
} from "@/lib/utils/format";
import { Modal } from "@/components/ui/Modal";
import { LendaBadge } from "@/components/ui/LendaBadge";

function resolveStatus(j: JogadorRow): StatusJogador {
  if (j.status === "ATIVO" || j.status === "LENDA" || j.status === "INATIVO") {
    return j.status;
  }
  return j.ativo ? "ATIVO" : "INATIVO";
}

interface AdminJogadoresManagerProps {
  initialJogadores: JogadorRow[];
}

export function AdminJogadoresManager({
  initialJogadores,
}: AdminJogadoresManagerProps) {
  const [jogadores, setJogadores] = useState<JogadorRow[]>(initialJogadores);
  const [nome, setNome] = useState("");
  const [apelido, setApelido] = useState("");
  const [sexo, setSexo] = useState<"" | SexoJogador>("");
  const [dataNascimento, setDataNascimento] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"TODOS" | StatusJogador>(
    "TODOS"
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "error" | "success";
    text: string;
  } | null>(null);

  // Estado do Modal de Edição (exclusivo Admin Geral)
  const [editingJogador, setEditingJogador] = useState<JogadorRow | null>(null);
  const [editNome, setEditNome] = useState("");
  const [editApelido, setEditApelido] = useState("");
  const [editSexo, setEditSexo] = useState<"" | SexoJogador>("");
  const [editDataNasc, setEditDataNasc] = useState("");
  const [editStatus, setEditStatus] = useState<StatusJogador>("ATIVO");
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = normalizeText(search);
    const sorted = [...jogadores].sort((a, b) =>
      a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" })
    );
    return sorted.filter((j) => {
      if (statusFilter !== "TODOS" && resolveStatus(j) !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        normalizeText(j.nome).includes(q) ||
        (j.apelido ? normalizeText(j.apelido).includes(q) : false)
      );
    });
  }, [jogadores, search, statusFilter]);

  const statsDemografia = useMemo(() => {
    const comSexo = jogadores.filter((j) => j.sexo !== null).length;
    const comNasc = jogadores.filter((j) => j.data_nascimento !== null).length;
    const ativos = jogadores.filter((j) => resolveStatus(j) === "ATIVO").length;
    const lendas = jogadores.filter((j) => resolveStatus(j) === "LENDA").length;
    const inativos = jogadores.filter(
      (j) => resolveStatus(j) === "INATIVO"
    ).length;
    return { comSexo, comNasc, ativos, lendas, inativos };
  }, [jogadores]);

  function openEditModal(j: JogadorRow) {
    setEditingJogador(j);
    setEditNome(j.nome);
    setEditApelido(j.apelido ?? "");
    setEditSexo(j.sexo ?? "");
    setEditDataNasc(j.data_nascimento ?? "");
    setEditStatus(resolveStatus(j));
    setEditError(null);
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!nome.trim()) return;
    setFeedback(null);
    setSaving(true);

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("jogadores")
        .insert({
          nome: nome.trim(),
          apelido: apelido.trim() || null,
          sexo: sexo || null,
          data_nascimento: dataNascimento || null,
        })
        .select("*")
        .single();

      if (error || !data) {
        throw new Error(
          error?.code === "23505"
            ? "Já existe um jogador com este nome."
            : error?.message ?? "Erro ao cadastrar jogador."
        );
      }

      setJogadores((prev) => [...prev, data as JogadorRow]);
      setNome("");
      setApelido("");
      setSexo("");
      setDataNascimento("");
      setFeedback({
        type: "success",
        text: `Jogador "${(data as JogadorRow).nome}" cadastrado!`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Erro ao cadastrar.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingJogador || !editNome.trim()) return;
    setEditError(null);
    setSavingEdit(true);

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("jogadores")
        .update({
          nome: editNome.trim(),
          apelido: editApelido.trim() || null,
          sexo: editSexo || null,
          data_nascimento: editDataNasc || null,
          status: editStatus,
          ativo: editStatus === "ATIVO",
        })
        .eq("id", editingJogador.id)
        .select("*")
        .single();

      if (error || !data) {
        throw new Error(
          error?.code === "23505"
            ? "Já existe outro jogador cadastrado com este nome."
            : error?.message ?? "Erro ao salvar alterações."
        );
      }

      const updated = data as JogadorRow;
      setJogadores((prev) =>
        prev.map((j) => (j.id === updated.id ? updated : j))
      );
      setEditingJogador(null);
      setFeedback({
        type: "success",
        text: `Dados de "${updated.nome}" atualizados com sucesso.`,
      });
    } catch (err) {
      setEditError(
        err instanceof Error ? err.message : "Erro ao atualizar jogador."
      );
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleChangeStatus(
    jogador: JogadorRow,
    nextStatus: StatusJogador
  ) {
    if (resolveStatus(jogador) === nextStatus) return;
    setFeedback(null);
    const supabase = createClient();
    const { error } = await supabase
      .from("jogadores")
      .update({ status: nextStatus, ativo: nextStatus === "ATIVO" })
      .eq("id", jogador.id);

    if (error) {
      setFeedback({ type: "error", text: error.message });
      return;
    }

    setJogadores((prev) =>
      prev.map((j) =>
        j.id === jogador.id
          ? { ...j, status: nextStatus, ativo: nextStatus === "ATIVO" }
          : j
      )
    );
    const labelMap: Record<StatusJogador, string> = {
      ATIVO: "Ativo",
      LENDA: "★ LENDA ★",
      INATIVO: "Inativo",
    };
    setFeedback({
      type: "success",
      text: `Status de "${jogador.nome}" atualizado para ${labelMap[nextStatus]}.`,
    });
  }

  async function handleDelete(jogador: JogadorRow) {
    if (!confirm(`Remover "${jogador.nome}" permanentemente?`)) return;
    setFeedback(null);
    const supabase = createClient();
    const { error } = await supabase
      .from("jogadores")
      .delete()
      .eq("id", jogador.id);

    if (error) {
      setFeedback({
        type: "error",
        text: "Este jogador possui histórico de partidas. Desative-o em vez de excluir.",
      });
      return;
    }

    setJogadores((prev) => prev.filter((j) => j.id !== jogador.id));
    setFeedback({
      type: "success",
      text: `Jogador "${jogador.nome}" removido.`,
    });
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-white/15 bg-brand-dark/95 p-6 shadow-felt">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
              Jogadores da Família ({jogadores.length})
            </h1>
            <p className="mt-1 text-xs text-white/65 sm:text-sm">
              Cadastro e edição exclusivos do Administrador Geral ·{" "}
              <span className="text-emerald-300">
                {statsDemografia.comSexo}/{jogadores.length} com sexo
              </span>{" "}
              ·{" "}
              <span className="text-amber-300">
                {statsDemografia.comNasc}/{jogadores.length} com nascimento
              </span>
            </p>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" /> Exclusivo Admin Geral
          </span>
        </div>

        {feedback && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium ${feedback.type === "error"
                ? "border-brand-red/60 bg-brand-red/15 text-red-200"
                : "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
              }`}
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
        )}

        <form
          onSubmit={handleAdd}
          className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-12"
        >
          <input
            type="text"
            required
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Nome completo ou principal *"
            className="rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-brand-action focus:outline-none sm:col-span-3"
          />
          <input
            type="text"
            value={apelido}
            onChange={(e) => setApelido(e.target.value)}
            placeholder="Apelido (opcional)"
            className="rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-brand-action focus:outline-none sm:col-span-3"
          />
          <select
            value={sexo}
            onChange={(e) => setSexo(e.target.value as "" | SexoJogador)}
            aria-label="Sexo"
            className="rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white focus:border-brand-action focus:outline-none sm:col-span-2"
          >
            <option value="">Sexo (opcional)</option>
            <option value="M">Masculino</option>
            <option value="F">Feminino</option>
            <option value="OUTRO">Outro</option>
          </select>
          <input
            type="date"
            value={dataNascimento}
            onChange={(e) => setDataNascimento(e.target.value)}
            aria-label="Data de nascimento"
            title="Data de nascimento (opcional)"
            className="rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white focus:border-brand-action focus:outline-none sm:col-span-2"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-action px-4 py-2.5 text-sm font-bold text-black transition hover:bg-emerald-400 disabled:opacity-50 sm:col-span-2"
          >
            <UserPlus className="h-4 w-4" />
            {saving ? "Salvando..." : "Adicionar"}
          </button>
        </form>
      </div>

      <div className="rounded-3xl border border-white/15 bg-brand-dark/95 p-5 shadow-card sm:p-6">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar jogadores em ordem alfabética..."
              className="w-full rounded-xl border border-white/15 bg-black/45 py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-white/40 focus:border-brand-action focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap gap-1.5 text-xs font-bold">
            {(
              [
                { key: "TODOS", label: `Todos (${jogadores.length})` },
                { key: "ATIVO", label: `Ativos (${statsDemografia.ativos})` },
                {
                  key: "LENDA",
                  label: `★ Lendas (${statsDemografia.lendas})`,
                },
                {
                  key: "INATIVO",
                  label: `Inativos (${statsDemografia.inativos})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`rounded-xl border px-3 py-2 transition ${
                  statusFilter === tab.key
                    ? tab.key === "LENDA"
                      ? "border-amber-400/60 bg-amber-400/20 text-amber-200"
                      : "border-brand-action/60 bg-brand-action/20 text-emerald-200"
                    : "border-white/10 bg-black/40 text-white/65 hover:border-white/25 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((j) => {
            const st = resolveStatus(j);
            const idade =
              st === "ATIVO" ? calculateAge(j.data_nascimento) : null;
            return (
              <div
                key={j.id}
                className={`flex flex-col justify-between gap-3 rounded-2xl border p-3.5 ${
                  st === "LENDA"
                    ? "border-amber-400/40 bg-gradient-to-br from-amber-500/10 to-black/50"
                    : st === "ATIVO"
                    ? "border-white/10 bg-black/40"
                    : "border-white/5 bg-black/20 opacity-60"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-bold text-white">
                        {j.nome}
                      </p>
                      {st === "LENDA" && <LendaBadge compact />}
                    </div>
                    {j.apelido && (
                      <p className="truncate text-xs text-white/55">
                        Apelido: {j.apelido}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => openEditModal(j)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-bold text-white hover:bg-white/15"
                    title={`Editar ${j.nome}`}
                  >
                    <Pencil className="h-3 w-3 text-amber-300" />
                    Editar
                  </button>
                </div>

                {/* Metadados analíticos (Sexo e Nascimento) */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span
                    className={`rounded-md px-2 py-0.5 font-semibold ${
                      j.sexo
                        ? "bg-sky-500/15 text-sky-300"
                        : "bg-white/5 text-white/40"
                    }`}
                  >
                    {j.sexo ? formatSexo(j.sexo) : "Sexo: —"}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold ${
                      j.data_nascimento
                        ? "bg-amber-400/15 text-amber-300"
                        : "bg-white/5 text-white/40"
                    }`}
                  >
                    <Calendar className="h-3 w-3" />
                    {j.data_nascimento
                      ? `${formatDateBR(j.data_nascimento)}${
                          idade !== null ? ` (${idade}a)` : ""
                        }`
                      : "Nasc: —"}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
                  {/* Seletor rápido de 3 estados: Ativo | ★ LENDA ★ | Inativo */}
                  <div className="inline-flex rounded-lg border border-white/10 bg-black/50 p-0.5 text-[10px] font-bold">
                    <button
                      type="button"
                      onClick={() => handleChangeStatus(j, "ATIVO")}
                      className={`inline-flex items-center gap-0.5 rounded-md px-2 py-1 transition ${
                        st === "ATIVO"
                          ? "bg-emerald-500/25 text-emerald-300"
                          : "text-white/45 hover:text-white"
                      }`}
                    >
                      <Check className="h-3 w-3" /> Ativo
                    </button>
                    <button
                      type="button"
                      onClick={() => handleChangeStatus(j, "LENDA")}
                      className={`rounded-md px-2 py-1 transition ${
                        st === "LENDA"
                          ? "bg-amber-400/25 text-amber-300"
                          : "text-white/45 hover:text-amber-200"
                      }`}
                    >
                      ★ Lenda
                    </button>
                    <button
                      type="button"
                      onClick={() => handleChangeStatus(j, "INATIVO")}
                      className={`inline-flex items-center gap-0.5 rounded-md px-2 py-1 transition ${
                        st === "INATIVO"
                          ? "bg-white/15 text-white/80"
                          : "text-white/45 hover:text-white"
                      }`}
                    >
                      <X className="h-3 w-3" /> Inativo
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDelete(j)}
                    aria-label={`Excluir ${j.nome}`}
                    className="rounded-lg p-1 text-white/40 hover:bg-brand-red/20 hover:text-brand-red"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal de Edição Completa do Jogador (Exclusivo Admin Geral) */}
      <Modal
        open={Boolean(editingJogador)}
        onClose={() => setEditingJogador(null)}
        title={`Editar Jogador — ${editingJogador?.nome ?? ""}`}
        subtitle="Alterações salvas diretamente no cadastro global da família."
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          {editError && (
            <div className="flex items-center gap-2 rounded-xl border border-brand-red/60 bg-brand-red/15 px-3 py-2.5 text-xs text-red-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-brand-red" />
              <span>{editError}</span>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-white/70">
              Nome Completo / Principal *
            </label>
            <input
              type="text"
              required
              value={editNome}
              onChange={(e) => setEditNome(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-brand-action focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-white/70">
              Apelido (usado também no matching de importação)
            </label>
            <input
              type="text"
              value={editApelido}
              onChange={(e) => setEditApelido(e.target.value)}
              placeholder="Ex: Luciano L."
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-brand-action focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-white/70">
                Sexo
              </label>
              <select
                value={editSexo}
                onChange={(e) =>
                  setEditSexo(e.target.value as "" | SexoJogador)
                }
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white focus:border-brand-action focus:outline-none"
              >
                <option value="">Não informado</option>
                <option value="M">Masculino</option>
                <option value="F">Feminino</option>
                <option value="OUTRO">Outro</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-white/70">
                Data de Nascimento
              </label>
              <input
                type="date"
                value={editDataNasc}
                onChange={(e) => setEditDataNasc(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white focus:border-brand-action focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/70">
              Situação do Jogador
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {
                    value: "ATIVO" as const,
                    label: "Ativo",
                    desc: "Jogos, rankings e aniversários",
                    activeCls:
                      "border-emerald-400/60 bg-emerald-500/20 text-emerald-200",
                  },
                  {
                    value: "LENDA" as const,
                    label: "★ LENDA ★",
                    desc: "Entra nos rankings; fora de jogos e aniversários",
                    activeCls:
                      "border-amber-400/60 bg-amber-400/20 text-amber-200",
                  },
                  {
                    value: "INATIVO" as const,
                    label: "Inativo",
                    desc: "Oculto de rankings, jogos e aniversários",
                    activeCls: "border-white/35 bg-white/15 text-white",
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setEditStatus(opt.value)}
                  className={`rounded-xl border p-2.5 text-left transition ${
                    editStatus === opt.value
                      ? opt.activeCls
                      : "border-white/10 bg-black/35 text-white/60 hover:border-white/25 hover:text-white"
                  }`}
                >
                  <div className="text-xs font-extrabold">{opt.label}</div>
                  <div className="mt-0.5 text-[10px] leading-tight opacity-75">
                    {opt.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setEditingJogador(null)}
              className="flex-1 rounded-xl border border-white/15 py-2.5 text-sm font-semibold text-white/80 hover:bg-white/10"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="flex-1 rounded-xl bg-brand-action py-2.5 text-sm font-bold text-black hover:bg-emerald-400 disabled:opacity-50"
            >
              {savingEdit ? "Salvando..." : "Salvar Alterações"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
