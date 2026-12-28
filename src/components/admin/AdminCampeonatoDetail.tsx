"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  PlayCircle,
  Copy,
  Check,
  EyeOff,
  Eye,
  Calendar,
  Trash2,
  AlertTriangle,
  Radio,
  ExternalLink,
  Lock,
  UserCheck,
  Mail,
  Upload,
  Pencil,
  AlertCircle,
  Search,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type {
  CampeonatoRow,
  ModoElegibilidade,
  RankingEntry,
  SecretarioCampeonato,
} from "@/types/domain";
import {
  formatDateBR,
  formatDuration,
  formatPercent,
  formatPoints,
  formatTeamPlayers,
  isCampeonatoEmSuspenseLocal,
  normalizeText,
} from "@/lib/utils/format";
import { RankingTable } from "@/components/ranking/RankingTable";
import { Modal } from "@/components/ui/Modal";

interface PartidaAdminItem {
  id: string;
  view_key: string;
  status: string;
  data_partida: string;
  duracao_segundos: number | null;
  time_vencedor_numero: number | null;
  comentario_admin?: string | null;
  times_partida: {
    numero_time: number;
    nome: string;
    total_pontos: number;
    time_jogadores?: { jogadores: { nome: string } | null }[];
  }[];
}

interface AdminCampeonatoDetailProps {
  initialCampeonato: CampeonatoRow;
  initialSecretarios: SecretarioCampeonato[];
  partidas: PartidaAdminItem[];
  rankingPreview: RankingEntry[];
  isAdminGeral: boolean;
  canEdit: boolean;
  canEditMetadata: boolean;
  canManageSecretarios: boolean;
  prazoEncerrado: boolean;
}

export function AdminCampeonatoDetail({
  initialCampeonato,
  initialSecretarios,
  partidas,
  rankingPreview,
  isAdminGeral,
  canEdit,
  canEditMetadata,
  canManageSecretarios,
  prazoEncerrado,
}: AdminCampeonatoDetailProps) {
  const router = useRouter();
  const [camp, setCamp] = useState<CampeonatoRow>(initialCampeonato);
  const [secretarios, setSecretarios] =
    useState<SecretarioCampeonato[]>(initialSecretarios);
  const [partidasList, setPartidasList] =
    useState<PartidaAdminItem[]>(partidas);
  const [partidasSearch, setPartidasSearch] = useState("");
  const [deletingPartidaTarget, setDeletingPartidaTarget] =
    useState<PartidaAdminItem | null>(null);
  const [deletingPartidaBusy, setDeletingPartidaBusy] = useState(false);
  const [ranking, setRanking] = useState<RankingEntry[]>(rankingPreview);
  const [secretarioEmail, setSecretarioEmail] = useState("");
  const [minPart, setMinPart] = useState(
    String(initialCampeonato.min_participacao_ranking)
  );
  const [minimoJogos, setMinimoJogos] = useState(
    initialCampeonato.minimo_jogos !== null
      ? String(initialCampeonato.minimo_jogos)
      : ""
  );
  const [modoEleg, setModoEleg] = useState<ModoElegibilidade>(
    initialCampeonato.modo_elegibilidade
  );
  const [dataSuspense, setDataSuspense] = useState(
    initialCampeonato.suspense_mode_data_agendada ?? ""
  );
  const [copiedLink, setCopiedLink] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  // Modal de Edição de Dados do Campeonato (Título, Ano, Datas, Elegibilidade)
  const [editCampOpen, setEditCampOpen] = useState(false);
  const [editNome, setEditNome] = useState(initialCampeonato.nome);
  const [editAno, setEditAno] = useState(
    initialCampeonato.ano !== null ? String(initialCampeonato.ano) : ""
  );
  const [editDataInicio, setEditDataInicio] = useState(
    initialCampeonato.data_inicio ?? ""
  );
  const [editDataFim, setEditDataFim] = useState(
    initialCampeonato.data_fim ?? ""
  );
  const [editCampError, setEditCampError] = useState<string | null>(null);

  // Modal de Exclusão Permanente do Campeonato (EXCLUSIVO ADMIN GERAL)
  const [deleteCampOpen, setDeleteCampOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletingCamp, setDeletingCamp] = useState(false);

  // Modal de Edição de Pontos / Estatísticas Históricas de um Jogador (EXCLUSIVO ADMIN GERAL)
  const [editingScoreEntry, setEditingScoreEntry] =
    useState<RankingEntry | null>(null);
  const [scoreJogos, setScoreJogos] = useState("0");
  const [scoreVitorias, setScoreVitorias] = useState("0");
  const [scorePosicao, setScorePosicao] = useState("");
  const [scorePtsCamp, setScorePtsCamp] = useState("");
  const [scorePtsPartida, setScorePtsPartida] = useState("");
  const [scoreCortes, setScoreCortes] = useState("0");
  const [scoreElegivel, setScoreElegivel] = useState<"" | "true" | "false">("");
  const [scoreError, setScoreError] = useState<string | null>(null);
  const [savingScore, setSavingScore] = useState(false);

  const hasGranularPartidas = partidasList.length > 0;

  const efetivoSuspense = isCampeonatoEmSuspenseLocal(camp);
  const editableNow = isAdminGeral || (canEdit && camp.status === "ATIVO");
  const editableMetadataNow =
    isAdminGeral || (canEditMetadata && camp.status === "ATIVO");

  const filteredPartidas = useMemo(() => {
    const q = normalizeText(partidasSearch);
    if (!q) return partidasList;
    return partidasList.filter((p) => {
      const dateStr = normalizeText(formatDateBR(p.data_partida));
      if (dateStr.includes(q) || normalizeText(p.data_partida).includes(q)) {
        return true;
      }
      if (p.comentario_admin && normalizeText(p.comentario_admin).includes(q)) {
        return true;
      }
      return p.times_partida.some((t) =>
        (t.time_jogadores ?? []).some(
          (tj) =>
            tj.jogadores && normalizeText(tj.jogadores.nome).includes(q)
        )
      );
    });
  }, [partidasList, partidasSearch]);

  async function handleConfirmDeletePartida() {
    if (!deletingPartidaTarget || !editableNow) return;
    setDeletingPartidaBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("excluir_partida", {
        p_partida_id: deletingPartidaTarget.id,
      });
      if (error) {
        throw new Error(error.message);
      }

      const deletedId = deletingPartidaTarget.id;
      setPartidasList((prev) => prev.filter((p) => p.id !== deletedId));
      setDeletingPartidaTarget(null);

      // Recarrega ranking atualizado após remover a partida
      const { data: refreshed } = await supabase.rpc(
        "obter_ranking_campeonato",
        {
          p_campeonato_id: camp.id,
          p_modo: "geral",
        }
      );
      if (refreshed && (refreshed as { ranking?: RankingEntry[] }).ranking) {
        setRanking((refreshed as { ranking: RankingEntry[] }).ranking);
      }

      showMsg("Partida excluída com sucesso! Ranking atualizado.");
      router.refresh();
    } catch (err) {
      showMsg(
        err instanceof Error ? err.message : "Erro ao excluir partida.",
        "error"
      );
    } finally {
      setDeletingPartidaBusy(false);
    }
  }

  function showMsg(text: string, type: "success" | "error" = "success") {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  }

  function openEditCampModal() {
    setEditNome(camp.nome);
    setEditAno(camp.ano !== null ? String(camp.ano) : "");
    setEditDataInicio(camp.data_inicio ?? "");
    setEditDataFim(camp.data_fim ?? "");
    setEditCampError(null);
    setEditCampOpen(true);
  }

  async function handleSaveCampMetadata(e: React.FormEvent) {
    e.preventDefault();
    if (!editableMetadataNow) return;
    setEditCampError(null);

    if (!editNome.trim()) {
      setEditCampError("Informe o título do campeonato.");
      return;
    }
    if (!isAdminGeral && !editDataFim) {
      setEditCampError("A data de fim é obrigatória.");
      return;
    }
    if (editDataInicio && editDataFim && editDataFim < editDataInicio) {
      setEditCampError("A data de fim não pode ser anterior à data de início.");
      return;
    }

    setBusy(true);
    const supabase = createClient();
    const { data, error } = await supabase
      .from("campeonatos")
      .update({
        nome: editNome.trim(),
        ano: editAno.trim() ? Number.parseInt(editAno, 10) : null,
        data_inicio: editDataInicio || null,
        data_fim: editDataFim || null,
      })
      .eq("id", camp.id)
      .select("*")
      .single();
    setBusy(false);

    if (error || !data) {
      setEditCampError(
        error?.message ?? "Não foi possível atualizar o campeonato."
      );
      return;
    }

    setCamp(data as CampeonatoRow);
    setEditCampOpen(false);
    showMsg("Informações do campeonato atualizadas com sucesso!");
    router.refresh();
  }

  async function handleDeleteCampeonato(e: React.FormEvent) {
    e.preventDefault();
    if (!isAdminGeral) return;
    if (deleteConfirmText.trim().toLowerCase() !== "excluir") {
      return;
    }

    setDeletingCamp(true);
    const supabase = createClient();
    const { error } = await supabase.rpc("excluir_campeonato_completo", {
      p_campeonato_id: camp.id,
    });

    if (error) {
      setDeletingCamp(false);
      showMsg(error.message, "error");
      setDeleteCampOpen(false);
      return;
    }

    router.push("/admin");
    router.refresh();
  }

  function openEditScoreModal(entry: RankingEntry) {
    setEditingScoreEntry(entry);
    setScoreJogos(String(entry.jogos));
    setScoreVitorias(String(entry.vitorias));
    setScorePosicao(
      entry.posicao !== null && entry.posicao !== undefined
        ? String(entry.posicao)
        : ""
    );
    setScorePtsCamp(
      entry.pontos_campeonato !== null && entry.pontos_campeonato !== undefined
        ? String(entry.pontos_campeonato)
        : ""
    );
    setScorePtsPartida(
      entry.pontos !== null && entry.pontos !== undefined
        ? String(entry.pontos)
        : ""
    );
    setScoreCortes(String(entry.cortes));
    setScoreElegivel(
      entry.elegivel_ranking === true
        ? "true"
        : entry.elegivel_ranking === false
        ? "false"
        : ""
    );
    setScoreError(null);
  }

  async function handleSaveScoreEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!isAdminGeral || !editingScoreEntry) return;
    setScoreError(null);

    const posVal =
      scorePosicao.trim() === "" ? null : Number.parseInt(scorePosicao, 10);
    const ptsCampVal =
      scorePtsCamp.trim() === "" ? null : Number.parseInt(scorePtsCamp, 10);
    const elegVal =
      scoreElegivel === "true"
        ? true
        : scoreElegivel === "false"
        ? false
        : null;

    if (posVal !== null && (Number.isNaN(posVal) || posVal < 1)) {
      setScoreError("Posição deve ser >= 1 ou ficar vazia.");
      return;
    }

    // Quando o campeonato possui partidas granulares gravadas em `partidas`,
    // jogos/vitórias/cortes/pontos de cartas já vêm das partidas — gravá-los
    // em `estatisticas_historicas` duplicaria os totais na view de ranking!
    let jogosVal = 0;
    let vitVal = 0;
    let cortesVal = 0;
    let ptsPartVal: number | null = null;

    if (!hasGranularPartidas) {
      jogosVal = Number.parseInt(scoreJogos, 10);
      vitVal = Number.parseInt(scoreVitorias, 10);
      cortesVal = Number.parseInt(scoreCortes, 10) || 0;
      ptsPartVal =
        scorePtsPartida.trim() === ""
          ? null
          : Number.parseInt(scorePtsPartida, 10);

      if (Number.isNaN(jogosVal) || jogosVal < 0) {
        setScoreError("Jogos deve ser >= 0.");
        return;
      }
      if (Number.isNaN(vitVal) || vitVal < 0 || vitVal > jogosVal) {
        setScoreError("Vitórias deve estar entre 0 e o total de jogos.");
        return;
      }
    }

    setSavingScore(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("estatisticas_historicas")
        .upsert(
          {
            campeonato_id: camp.id,
            jogador_id: editingScoreEntry.jogador_id,
            jogos: jogosVal,
            vitorias: vitVal,
            posicao: posVal,
            pontos_campeonato: ptsCampVal,
            pontos: ptsPartVal,
            cortes: Math.max(0, cortesVal),
            elegivel_ranking: elegVal,
          },
          { onConflict: "campeonato_id,jogador_id" }
        );

      if (error) {
        throw new Error(error.message);
      }

      // Recarrega ranking atualizado do servidor
      const { data: refreshed } = await supabase.rpc(
        "obter_ranking_campeonato",
        {
          p_campeonato_id: camp.id,
          p_modo: "geral",
        }
      );

      if (refreshed && (refreshed as { ranking?: RankingEntry[] }).ranking) {
        setRanking((refreshed as { ranking: RankingEntry[] }).ranking);
      }

      setEditingScoreEntry(null);
      showMsg(`Pontuação de "${editingScoreEntry.nome}" atualizada!`);
      router.refresh();
    } catch (err) {
      setScoreError(
        err instanceof Error ? err.message : "Erro ao salvar pontuação."
      );
    } finally {
      setSavingScore(false);
    }
  }

  async function handleCopyPublic() {
    const url = `${window.location.origin}/campeonato/${camp.id}`;
    await navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  }

  async function handleSaveRankingRules(e: React.FormEvent) {
    e.preventDefault();
    if (!editableNow) return;
    setBusy(true);
    const supabase = createClient();
    const parsedVal = Math.max(0, Number.parseInt(minPart, 10) || 0);
    const parsedMinJogos =
      minimoJogos.trim() === ""
        ? null
        : Math.max(0, Number.parseInt(minimoJogos, 10) || 0);
    const { data, error } = await supabase
      .from("campeonatos")
      .update({
        min_participacao_ranking: parsedVal,
        minimo_jogos: parsedMinJogos,
        modo_elegibilidade: modoEleg,
      })
      .eq("id", camp.id)
      .select("*")
      .single();

    setBusy(false);
    if (error || !data) {
      showMsg(error?.message ?? "Falha ao salvar regras.", "error");
      return;
    }
    setCamp(data as CampeonatoRow);
    showMsg("Regras de elegibilidade do ranking atualizadas!");
    router.refresh();
  }

  async function handleToggleSuspense() {
    if (!editableNow) return;
    setBusy(true);
    const supabase = createClient();
    const { data, error } = await supabase
      .from("campeonatos")
      .update({ suspense_mode: !camp.suspense_mode })
      .eq("id", camp.id)
      .select("*")
      .single();
    setBusy(false);
    if (error || !data) {
      showMsg(
        error?.message ?? "Sem permissão para alterar Modo Suspense.",
        "error"
      );
      return;
    }
    setCamp(data as CampeonatoRow);
    showMsg(
      (data as CampeonatoRow).suspense_mode
        ? "Modo Suspense ATIVADO! Ranking ocultado do público."
        : "Modo Suspense desativado manualmente."
    );
    router.refresh();
  }

  async function handleScheduleSuspense(clear = false) {
    if (!editableNow) return;
    setBusy(true);
    const supabase = createClient();
    const nextDate = clear ? null : dataSuspense || null;
    const { data, error } = await supabase
      .from("campeonatos")
      .update({ suspense_mode_data_agendada: nextDate })
      .eq("id", camp.id)
      .select("*")
      .single();
    setBusy(false);
    if (error || !data) {
      showMsg(error?.message ?? "Erro ao agendar Modo Suspense.", "error");
      return;
    }
    setCamp(data as CampeonatoRow);
    if (clear) setDataSuspense("");
    showMsg(
      nextDate
        ? `Modo Suspense agendado para ${formatDateBR(nextDate)}.`
        : "Agendamento do Modo Suspense removido."
    );
    router.refresh();
  }

  async function handleDelegarSecretario(e: React.FormEvent) {
    e.preventDefault();
    if (!secretarioEmail.trim() || !canManageSecretarios) return;
    setBusy(true);
    const supabase = createClient();
    const { data, error } = await supabase.rpc("delegar_secretario", {
      p_campeonato_id: camp.id,
      p_email: secretarioEmail.trim(),
    });
    setBusy(false);

    if (error || !data) {
      showMsg(error?.message ?? "Não foi possível delegar secretário.", "error");
      return;
    }

    const novo = data as {
      campeonato_id: string;
      user_id: string;
      email: string;
      nome: string | null;
    };

    setSecretarios((prev) => {
      if (prev.some((s) => s.user_id === novo.user_id)) return prev;
      return [
        ...prev,
        {
          campeonato_id: novo.campeonato_id,
          user_id: novo.user_id,
          email: novo.email,
          nome: novo.nome,
          delegado_por: null,
          criado_em: new Date().toISOString(),
        },
      ];
    });
    setSecretarioEmail("");
    showMsg(`Secretário "${novo.email}" delegado com sucesso!`);
    router.refresh();
  }

  async function handleRemoverSecretario(sec: SecretarioCampeonato) {
    if (!canManageSecretarios) return;
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase.rpc("remover_secretario", {
      p_campeonato_id: camp.id,
      p_user_id: sec.user_id,
    });
    setBusy(false);

    if (error) {
      showMsg(error.message, "error");
      return;
    }

    setSecretarios((prev) => prev.filter((s) => s.user_id !== sec.user_id));
    showMsg(`Secretário "${sec.email}" removido.`);
    router.refresh();
  }

  async function handleToggleStatusCampeonato() {
    const isAtivo = camp.status === "ATIVO";
    if (!isAtivo && !isAdminGeral) {
      showMsg(
        "Apenas o Administrador Geral pode reabrir um campeonato finalizado.",
        "error"
      );
      return;
    }
    if (
      isAtivo &&
      !confirm(
        `Finalizar "${camp.nome}"? Após finalizar, apenas o Administrador Geral poderá alterá-lo.`
      )
    ) {
      return;
    }
    setBusy(true);
    const supabase = createClient();
    const updatePayload = isAtivo
      ? {
          status: "FINALIZADO" as const,
          data_fim: camp.data_fim ?? new Date().toISOString().slice(0, 10),
        }
      : { status: "ATIVO" as const };

    const { data, error } = await supabase
      .from("campeonatos")
      .update(updatePayload)
      .eq("id", camp.id)
      .select("*")
      .single();
    setBusy(false);
    if (error || !data) {
      showMsg(error?.message ?? "Sem permissão para alterar status.", "error");
      return;
    }
    setCamp(data as CampeonatoRow);
    showMsg(
      isAtivo
        ? "Campeonato finalizado com sucesso!"
        : "Campeonato reaberto para novas partidas."
    );
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="rounded-3xl border border-white/15 bg-brand-dark/95 p-6 shadow-felt">
        <Link
          href="/admin"
          className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-white/60 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Voltar aos Campeonatos
        </Link>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
                {camp.nome}
              </h1>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  camp.status === "ATIVO"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-white/10 text-white/70"
                }`}
              >
                {camp.status}
              </span>
              {camp.ano && (
                <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-white/75">
                  {camp.ano}
                </span>
              )}
            </div>
            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-white/60">
              <Calendar className="h-3.5 w-3.5" />
              Período: {formatDateBR(camp.data_inicio)} a{" "}
              {formatDateBR(camp.data_fim)}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {editableMetadataNow && (
              <button
                type="button"
                onClick={openEditCampModal}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/15 px-4 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-400/25"
              >
                <Pencil className="h-4 w-4" /> Editar Dados
              </button>
            )}

            <button
              type="button"
              onClick={handleCopyPublic}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/15"
            >
              {copiedLink ? (
                <>
                  <Check className="h-4 w-4 text-emerald-400" /> Link Copiado
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" /> Link Público
                </>
              )}
            </button>

            {editableNow && (
              <Link
                href="/admin/importar"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/15"
              >
                <Upload className="h-4 w-4 text-amber-300" /> Importar Partidas
              </Link>
            )}

            {camp.status === "ATIVO" && (
              <Link
                href={`/campeonato/${camp.id}/nova-partida`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-action px-4 py-2.5 text-xs font-bold text-black hover:bg-emerald-400"
              >
                <PlayCircle className="h-4 w-4" /> Iniciar Partida
              </Link>
            )}
          </div>
        </div>

        {/* Banner de Bloqueio após Data Fim ou Encerramento */}
        {!editableNow && (
          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-400/40 bg-amber-500/15 px-4 py-3 text-xs text-amber-100">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <span>
              <strong>Modo Somente Leitura:</strong>{" "}
              {prazoEncerrado
                ? `Este campeonato atingiu a data de encerramento estipulada (${formatDateBR(
                    camp.data_fim
                  )}).`
                : "Este campeonato foi finalizado."}{" "}
              Apenas o <strong>Administrador Geral</strong> pode realizar
              alterações pós-encerramento.
            </span>
          </div>
        )}

        {feedback && (
          <div
            className={`mt-4 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
              feedback.type === "error"
                ? "border-brand-red/60 bg-brand-red/15 text-red-200"
                : "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
            }`}
          >
            {feedback.text}
          </div>
        )}
      </div>

      {/* Grid de Configurações + Elenco */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Coluna Esquerda: Modo Suspense + Elegibilidade */}
        <div className="space-y-6">
          {/* Modo Suspense */}
          <div className="rounded-2xl border border-white/15 bg-brand-dark/95 p-5 shadow-card">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                {efetivoSuspense ? (
                  <EyeOff className="h-5 w-5 text-brand-red" />
                ) : (
                  <Eye className="h-5 w-5 text-emerald-400" />
                )}
                Modo Suspense
              </h2>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                  efetivoSuspense
                    ? "bg-brand-red/20 text-red-300"
                    : "bg-emerald-500/20 text-emerald-300"
                }`}
              >
                {efetivoSuspense ? "ATIVO (Público Oculto)" : "Inativo"}
              </span>
            </div>

            <p className="mt-3 text-xs text-white/65">
              Quando ativo (manual ou agendado), o ranking e as partidas
              finalizadas ficam mascarados no banco para o público geral.
            </p>

            <div className="mt-4 space-y-3">
              <button
                type="button"
                disabled={busy || !editableNow}
                onClick={handleToggleSuspense}
                className={`w-full rounded-xl py-2.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  camp.suspense_mode
                    ? "bg-emerald-500 text-black hover:bg-emerald-400"
                    : "bg-brand-red text-white hover:bg-brand-red-dark"
                }`}
              >
                {camp.suspense_mode
                  ? "Desativar Modo Suspense Manual"
                  : "Ativar Modo Suspense Agora"}
              </button>

              <div className="rounded-xl border border-white/10 bg-black/35 p-3">
                <label className="mb-1.5 block text-xs font-semibold text-white/75">
                  Agendamento Automático (ativa a partir desta data):
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="date"
                    disabled={!editableNow}
                    value={dataSuspense}
                    onChange={(e) => setDataSuspense(e.target.value)}
                    className="flex-1 rounded-lg border border-white/15 bg-brand-dark px-3 py-2 text-xs text-white disabled:opacity-50"
                  />
                  <button
                    type="button"
                    disabled={busy || !editableNow}
                    onClick={() => handleScheduleSuspense(false)}
                    className="rounded-lg bg-white/15 px-3 py-2 text-xs font-bold text-white hover:bg-white/25 disabled:opacity-40"
                  >
                    Agendar
                  </button>
                  {camp.suspense_mode_data_agendada && (
                    <button
                      type="button"
                      disabled={busy || !editableNow}
                      onClick={() => handleScheduleSuspense(true)}
                      className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-white/70 hover:bg-white/10 disabled:opacity-40"
                    >
                      Limpar
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Regras de Elegibilidade */}
          <form
            onSubmit={handleSaveRankingRules}
            className="rounded-2xl border border-white/15 bg-brand-dark/95 p-5 shadow-card"
          >
            <h2 className="border-b border-white/10 pb-3 text-base font-bold text-white">
              Regra de Elegibilidade (Ranking Oficial)
            </h2>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs text-white/70">
                  Critério
                </label>
                <select
                  disabled={!editableNow}
                  value={modoEleg}
                  onChange={(e) =>
                    setModoEleg(e.target.value as ModoElegibilidade)
                  }
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white disabled:opacity-50"
                >
                  <option value="PERCENTUAL">Percentual (%)</option>
                  <option value="ABSOLUTO">Jogos fixos</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-white/70">
                  Participação ({modoEleg === "PERCENTUAL" ? "%" : "jogos"})
                </label>
                <input
                  type="number"
                  disabled={!editableNow}
                  min={0}
                  max={modoEleg === "PERCENTUAL" ? 100 : 999}
                  value={minPart}
                  onChange={(e) => setMinPart(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white disabled:opacity-50"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-white/70">
                  Mínimo Jogos (corte fixo)
                </label>
                <input
                  type="number"
                  disabled={!editableNow}
                  min={0}
                  max={999}
                  value={minimoJogos}
                  onChange={(e) => setMinimoJogos(e.target.value)}
                  placeholder="Ex: 32 (opcional)"
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white placeholder:text-white/35 disabled:opacity-50"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy || !editableNow}
              className="mt-4 w-full rounded-xl bg-white/15 py-2.5 text-sm font-bold text-white transition hover:bg-white/25 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Salvar Regra do Ranking
            </button>
          </form>
        </div>

        {/* Coluna Direita: Secretários Delegados + Elenco */}
        <div className="space-y-6">
          {/* Secretários Delegados */}
          <div className="rounded-2xl border border-sky-400/25 bg-brand-dark/95 p-5 shadow-card">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                <UserCheck className="h-5 w-5 text-sky-400" />
                Secretários Delegados ({secretarios.length})
              </h2>
            </div>

            <p className="mt-2.5 text-xs text-white/60">
              Secretários fazem login com sua própria conta e recebem permissões
              de gestão <strong>neste campeonato</strong> enquanto estiver
              dentro do prazo.
            </p>

            {canManageSecretarios && (
              <form
                onSubmit={handleDelegarSecretario}
                className="mt-3 flex gap-2"
              >
                <div className="relative flex-1">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
                  <input
                    type="email"
                    required
                    value={secretarioEmail}
                    onChange={(e) => setSecretarioEmail(e.target.value)}
                    placeholder="E-mail da conta do secretário..."
                    className="w-full rounded-xl border border-white/15 bg-black/50 py-2 pl-9 pr-3 text-sm text-white placeholder:text-white/35"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-black hover:bg-sky-400 disabled:opacity-50"
                >
                  Delegar
                </button>
              </form>
            )}

            <ul className="mt-3 space-y-2">
              {secretarios.map((s) => (
                <li
                  key={s.user_id}
                  className="flex items-center justify-between rounded-xl bg-black/40 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-bold text-white">{s.nome ?? s.email}</p>
                    <p className="text-white/55">{s.email}</p>
                  </div>
                  {canManageSecretarios && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRemoverSecretario(s)}
                      className="rounded-lg p-1.5 text-white/40 hover:bg-brand-red/20 hover:text-brand-red"
                      aria-label={`Remover secretário ${s.email}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </li>
              ))}
              {secretarios.length === 0 && (
                <li className="py-3 text-center text-xs text-white/45">
                  Nenhum secretário delegado neste campeonato.
                </li>
              )}
            </ul>
          </div>
        </div>
      </div>

      {/* Partidas do Campeonato */}
      <div className="rounded-2xl border border-white/15 bg-brand-dark/95 p-5 shadow-card">
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-bold text-white">
              Partidas Registradas ({partidasList.length})
            </h2>
            {editableNow && partidasList.length > 0 && (
              <p className="mt-0.5 text-xs text-white/55">
                Clique em uma partida para abrir os detalhes ou use o ícone da
                lixeira para excluí-la individualmente.
              </p>
            )}
          </div>

          {partidasList.length > 6 && (
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/45" />
              <input
                type="text"
                value={partidasSearch}
                onChange={(e) => setPartidasSearch(e.target.value)}
                placeholder="Filtrar por jogador ou data..."
                className="w-full rounded-xl border border-white/15 bg-black/45 py-2 pl-8 pr-3 text-xs text-white placeholder:text-white/40 focus:border-brand-action focus:outline-none"
              />
            </div>
          )}
        </div>

        {partidasList.length === 0 ? (
          <p className="text-sm text-white/50">
            Nenhuma partida registrada neste campeonato.
          </p>
        ) : filteredPartidas.length === 0 ? (
          <p className="text-sm text-white/50">
            Nenhuma partida encontrada para &ldquo;{partidasSearch}&rdquo;.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {filteredPartidas.map((p) => {
              const t1 = p.times_partida.find((t) => t.numero_time === 1);
              const t2 = p.times_partida.find((t) => t.numero_time === 2);
              const t1Label = formatTeamPlayers(
                (t1?.time_jogadores ?? [])
                  .map((tj) => tj.jogadores)
                  .filter((j): j is { nome: string } => j !== null),
                t1?.nome ?? "Equipe 1"
              );
              const t2Label = formatTeamPlayers(
                (t2?.time_jogadores ?? [])
                  .map((tj) => tj.jogadores)
                  .filter((j): j is { nome: string } => j !== null),
                t2?.nome ?? "Equipe 2"
              );
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/40 p-3.5 transition hover:border-white/25"
                >
                  <Link
                    href={`/partida/${p.view_key}`}
                    className="min-w-0 flex-1"
                  >
                    <div className="flex items-center gap-2 text-xs">
                      {p.status === "EM_ANDAMENTO" ? (
                        <span className="inline-flex items-center gap-1 font-bold text-brand-red">
                          <Radio className="h-3 w-3 animate-pulse" /> AO VIVO
                        </span>
                      ) : (
                        <span className="font-semibold text-white/55">
                          Finalizada
                        </span>
                      )}
                      <span className="text-white/45">
                        · {formatDateBR(p.data_partida)}
                        {p.duracao_segundos !== null &&
                        p.duracao_segundos !== undefined &&
                        p.duracao_segundos > 0
                          ? ` · ${formatDuration(p.duracao_segundos)}`
                          : ""}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-bold text-white">
                      {t1Label} ({t1?.total_pontos ?? 0}) × (
                      {t2?.total_pontos ?? 0}) {t2Label}
                    </p>
                    {p.comentario_admin && (
                      <p className="mt-1 line-clamp-1 text-xs italic text-sky-300/85">
                        💬 {p.comentario_admin}
                      </p>
                    )}
                  </Link>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <Link
                      href={`/partida/${p.view_key}`}
                      className="rounded-lg p-2 text-white/50 transition hover:bg-white/10 hover:text-white"
                      title="Abrir partida"
                      aria-label="Abrir partida"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </Link>
                    {editableNow && (
                      <button
                        type="button"
                        onClick={() => setDeletingPartidaTarget(p)}
                        className="rounded-lg p-2 text-white/45 transition hover:bg-brand-red/20 hover:text-brand-red"
                        title="Excluir partida"
                        aria-label={`Excluir partida de ${formatDateBR(p.data_partida)}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Ranking Geral + Edição de Pontos Históricos (Exclusivo Admin Geral) */}
      <div className="rounded-2xl border border-white/15 bg-brand-dark/95 p-5 shadow-card">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">
              Ranking Geral (Visão de Gestão)
            </h2>
            {isAdminGeral && (
              <p className="text-xs text-white/55">
                Como Administrador Geral, você pode ajustar pontuações e
                estatísticas consolidadas de qualquer jogador abaixo.
              </p>
            )}
          </div>
          {efetivoSuspense && (
            <span className="text-xs font-bold text-brand-red">
              Oculto para o público
            </span>
          )}
        </div>

        {isAdminGeral && ranking.length > 0 ? (
          <div className="overflow-x-auto rounded-xl border border-white/10 bg-black/35">
            <table className="min-w-full divide-y divide-white/10 text-left text-xs sm:text-sm">
              <thead className="bg-black/60 text-xs uppercase text-white/65">
                <tr>
                  <th className="px-3 py-3">#</th>
                  <th className="px-3 py-3">Jogador</th>
                  <th className="px-3 py-3 text-center">% Vit.</th>
                  <th className="px-3 py-3 text-center">V / PJ</th>
                  <th className="px-3 py-3 text-center">Pts Camp.</th>
                  <th className="px-3 py-3 text-center">Cortes</th>
                  <th className="px-3 py-3 text-right">Pts Partida</th>
                  <th className="px-3 py-3 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-white/90">
                {ranking.map((r, idx) => (
                  <tr key={r.jogador_id} className="hover:bg-white/5">
                    <td className="px-3 py-2.5 font-bold text-white/60">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-white">
                      {r.nome}
                    </td>
                    <td className="px-3 py-2.5 text-center font-bold text-emerald-300">
                      {formatPercent(r.percentual_vitorias)}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      {r.vitorias} / {r.jogos}
                    </td>
                    <td className="px-3 py-2.5 text-center font-mono font-bold text-amber-300">
                      {r.pontos_campeonato ?? "—"}
                    </td>
                    <td className="px-3 py-2.5 text-center">{r.cortes}</td>
                    <td className="px-3 py-2.5 text-right font-mono">
                      {r.pontos !== null ? formatPoints(r.pontos) : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => openEditScoreModal(r)}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-bold text-amber-200 hover:bg-white/15"
                      >
                        <Pencil className="h-3 w-3" /> Editar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <RankingTable ranking={ranking} showSearch={false} />
        )}
      </div>

      {/* Zona de Perigo: Finalizar / Reabrir + Excluir Campeonato (Admin Geral) */}
      {(editableNow || isAdminGeral) && (
        <div className="rounded-2xl border border-brand-red/50 bg-brand-red/10 p-5">
          <h3 className="flex items-center gap-2 text-base font-bold text-red-200">
            <AlertTriangle className="h-5 w-5 text-brand-red" />
            Zona de Perigo
          </h3>
          <p className="mt-1.5 text-xs text-red-200/80">
            {camp.status === "ATIVO"
              ? "Ao finalizar, o campeonato move para o Arquivo e bloqueia novas partidas e edições por Administradores de Campeonato/Secretários."
              : "Este campeonato está arquivado como FINALIZADO."}
          </p>

          <div className="mt-4 flex flex-wrap gap-3">
            {(camp.status === "ATIVO" || isAdminGeral) && (
              <button
                type="button"
                disabled={busy}
                onClick={handleToggleStatusCampeonato}
                className={`rounded-xl px-5 py-2.5 text-sm font-bold transition ${
                  camp.status === "ATIVO"
                    ? "bg-amber-500 text-black hover:bg-amber-400"
                    : "bg-white/15 text-white hover:bg-white/25"
                }`}
              >
                {camp.status === "ATIVO"
                  ? "Finalizar Campeonato"
                  : "Reabrir Campeonato (Admin Geral)"}
              </button>
            )}

            {isAdminGeral && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setDeleteConfirmText("");
                  setDeleteCampOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-red px-5 py-2.5 text-sm font-bold text-white transition hover:bg-brand-red-dark"
              >
                <Trash2 className="h-4 w-4" />
                Excluir Campeonato Permanentemente
              </button>
            )}
          </div>
        </div>
      )}

      {/* Modal: Editar Dados do Campeonato (Título, Ano, Datas) */}
      <Modal
        open={editCampOpen}
        onClose={() => setEditCampOpen(false)}
        title="Editar Dados do Campeonato"
        subtitle="Altere o título, ano ou período de vigência do torneio."
      >
        <form onSubmit={handleSaveCampMetadata} className="space-y-4">
          {editCampError && (
            <div className="flex items-center gap-2 rounded-xl border border-brand-red/60 bg-brand-red/15 px-3 py-2.5 text-xs text-red-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-brand-red" />
              <span>{editCampError}</span>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-white/70">
              Título do Campeonato *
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
              Ano
            </label>
            <input
              type="number"
              min={1990}
              max={2100}
              value={editAno}
              onChange={(e) => setEditAno(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-brand-action focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-white/70">
                Data de Início
              </label>
              <input
                type="date"
                value={editDataInicio}
                onChange={(e) => setEditDataInicio(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-brand-action focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-white/70">
                Data de Fim {!isAdminGeral && "*"}
              </label>
              <input
                type="date"
                required={!isAdminGeral}
                value={editDataFim}
                onChange={(e) => setEditDataFim(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-brand-action focus:outline-none"
              />
            </div>
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setEditCampOpen(false)}
              className="flex-1 rounded-xl border border-white/15 py-2.5 text-sm font-semibold text-white/80 hover:bg-white/10"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={busy}
              className="flex-1 rounded-xl bg-brand-action py-2.5 text-sm font-bold text-black hover:bg-emerald-400 disabled:opacity-50"
            >
              {busy ? "Salvando..." : "Salvar Alterações"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Editar Pontos / Estatísticas do Jogador (Exclusivo Admin Geral) */}
      <Modal
        open={Boolean(editingScoreEntry)}
        onClose={() => setEditingScoreEntry(null)}
        title={`Editar Pontuação — ${editingScoreEntry?.nome ?? ""}`}
        subtitle={
          hasGranularPartidas
            ? "Este campeonato possui partidas registradas: jogos, vitórias e cortes vêm das partidas automaticamente. Ajuste aqui apenas Pontos de Campeonato, Posição e Elegibilidade."
            : "Ajusta os registros históricos/consolidados deste jogador neste campeonato."
        }
      >
        <form onSubmit={handleSaveScoreEdit} className="space-y-4">
          {scoreError && (
            <div className="flex items-center gap-2 rounded-xl border border-brand-red/60 bg-brand-red/15 px-3 py-2.5 text-xs text-red-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-brand-red" />
              <span>{scoreError}</span>
            </div>
          )}

          {hasGranularPartidas ? (
            <>
              <div className="grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-black/35 p-3 text-center text-xs">
                <div>
                  <span className="block text-[10px] uppercase text-white/50">
                    Jogos (Partidas)
                  </span>
                  <span className="font-mono text-sm font-bold text-white">
                    {editingScoreEntry?.jogos ?? 0}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-white/50">
                    Vitórias
                  </span>
                  <span className="font-mono text-sm font-bold text-emerald-300">
                    {editingScoreEntry?.vitorias ?? 0}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase text-white/50">
                    Cortes
                  </span>
                  <span className="font-mono text-sm font-bold text-amber-300">
                    {editingScoreEntry?.cortes ?? 0}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-amber-300">
                    Pts Camp. (Ranking Anual)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={scorePtsCamp}
                    onChange={(e) => setScorePtsCamp(e.target.value)}
                    placeholder="Ex: 20"
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-white/70">
                    Posição Final (opcional)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={scorePosicao}
                    onChange={(e) => setScorePosicao(e.target.value)}
                    placeholder="Ex: 1, 2, 3..."
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-white/70">
                    Jogos (PJ)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={scoreJogos}
                    onChange={(e) => setScoreJogos(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-white/70">
                    Vitórias (V)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={scoreVitorias}
                    onChange={(e) => setScoreVitorias(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-amber-300">
                    Pts Camp.
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={scorePtsCamp}
                    onChange={(e) => setScorePtsCamp(e.target.value)}
                    placeholder="Ex: 20"
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-white/70">
                    Cortes
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={scoreCortes}
                    onChange={(e) => setScoreCortes(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-white/70">
                    Pts Partida
                  </label>
                  <input
                    type="number"
                    value={scorePtsPartida}
                    onChange={(e) => setScorePtsPartida(e.target.value)}
                    placeholder="Vazio = null"
                    className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="mb-1 block text-xs text-white/70">
              Elegibilidade no Ranking Oficial
            </label>
            <select
              value={scoreElegivel}
              onChange={(e) =>
                setScoreElegivel(e.target.value as "" | "true" | "false")
              }
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white"
            >
              <option value="">Automático (pela regra do campeonato)</option>
              <option value="true">Elegível (Sim)</option>
              <option value="false">Não elegível (Não)</option>
            </select>
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setEditingScoreEntry(null)}
              className="flex-1 rounded-xl border border-white/15 py-2.5 text-sm font-semibold text-white/80 hover:bg-white/10"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingScore}
              className="flex-1 rounded-xl bg-brand-action py-2.5 text-sm font-bold text-black hover:bg-emerald-400 disabled:opacity-50"
            >
              {savingScore ? "Salvando..." : "Salvar Pontuação"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Confirmação de Exclusão de Partida Individual */}
      <Modal
        open={Boolean(deletingPartidaTarget)}
        onClose={() => {
          if (!deletingPartidaBusy) setDeletingPartidaTarget(null);
        }}
        title="Excluir Partida"
        subtitle="Esta ação remove a partida, suas rodadas e cortes, e recalcula o ranking."
        maxWidthClass="max-w-md"
      >
        {deletingPartidaTarget && (() => {
          const t1 = deletingPartidaTarget.times_partida.find(
            (t) => t.numero_time === 1
          );
          const t2 = deletingPartidaTarget.times_partida.find(
            (t) => t.numero_time === 2
          );
          const t1Label = formatTeamPlayers(
            (t1?.time_jogadores ?? [])
              .map((tj) => tj.jogadores)
              .filter((j): j is { nome: string } => j !== null),
            t1?.nome ?? "Equipe 1"
          );
          const t2Label = formatTeamPlayers(
            (t2?.time_jogadores ?? [])
              .map((tj) => tj.jogadores)
              .filter((j): j is { nome: string } => j !== null),
            t2?.nome ?? "Equipe 2"
          );
          return (
            <div className="space-y-4">
              <div className="rounded-xl border border-brand-red/60 bg-brand-red/15 p-3.5 text-xs text-red-100">
                <p className="font-bold text-red-200">
                  Data: {formatDateBR(deletingPartidaTarget.data_partida)}
                </p>
                <p className="mt-1.5 text-sm font-bold text-white">
                  {t1Label} ({t1?.total_pontos ?? 0}) × (
                  {t2?.total_pontos ?? 0}) {t2Label}
                </p>
                <p className="mt-2 text-red-200/80">
                  A exclusão é permanente e será registrada no Log de Auditoria.
                </p>
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={deletingPartidaBusy}
                  onClick={() => setDeletingPartidaTarget(null)}
                  className="flex-1 rounded-xl border border-white/15 py-2.5 text-sm font-semibold text-white/80 hover:bg-white/10 disabled:opacity-40"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={deletingPartidaBusy}
                  onClick={handleConfirmDeletePartida}
                  className="flex-1 rounded-xl bg-brand-red py-2.5 text-sm font-bold text-white hover:bg-brand-red-dark disabled:opacity-40"
                >
                  {deletingPartidaBusy ? "Excluindo..." : "Confirmar Exclusão"}
                </button>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Modal: Confirmação de Exclusão Permanente (Exclusivo Admin Geral) */}
      <Modal
        open={deleteCampOpen}
        onClose={() => setDeleteCampOpen(false)}
        title="Excluir Campeonato Permanentemente"
        subtitle="Esta ação não pode ser desfeita."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleDeleteCampeonato} className="space-y-4">
          <div className="rounded-xl border border-brand-red/60 bg-brand-red/15 p-3.5 text-xs text-red-200">
            Você está prestes a apagar <strong>{camp.nome}</strong> junto com
            todas as suas partidas, rodadas, estatísticas históricas e
            secretários vinculados. Os jogadores continuam no cadastro global.
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-white/80">
              Digite <strong className="text-brand-red">EXCLUIR</strong> para
              confirmar:
            </label>
            <input
              type="text"
              required
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="EXCLUIR"
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm font-bold uppercase text-white focus:border-brand-red focus:outline-none"
            />
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setDeleteCampOpen(false)}
              className="flex-1 rounded-xl border border-white/15 py-2.5 text-sm font-semibold text-white/80 hover:bg-white/10"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={
                deletingCamp ||
                deleteConfirmText.trim().toLowerCase() !== "excluir"
              }
              className="flex-1 rounded-xl bg-brand-red py-2.5 text-sm font-bold text-white hover:bg-brand-red-dark disabled:cursor-not-allowed disabled:opacity-40"
            >
              {deletingCamp ? "Excluindo..." : "Confirmar Exclusão"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
