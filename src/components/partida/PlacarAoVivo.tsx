"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Radio,
  Share2,
  Scissors,
  Users,
  KeyRound,
  ShieldCheck,
  Eye,
  Check,
  AlertTriangle,
  Trophy,
  ArrowLeft,
  Clock,
  Layers,
  Spade,
  MessageSquareLock,
  Save,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type {
  EtapaRodada,
  JogadorSimplificado,
  PartidaCompleta,
  RegistrarRodadaResult,
  RodadaPartida,
  TimePartidaCompleto,
  TransferirMarcadorResult,
  ValidarMarkerKeyResult,
} from "@/types/domain";
import { usePartidaRealtime } from "@/hooks/usePartidaRealtime";
import { EquipeCard } from "@/components/partida/EquipeCard";
import { RodadaModal } from "@/components/partida/RodadaModal";
import { RodadaEtapaModal } from "@/components/partida/RodadaEtapaModal";
import { CorteModal } from "@/components/partida/CorteModal";
import { EditarJogadoresModal } from "@/components/partida/EditarJogadoresModal";
import { ChavesTransferenciaModal } from "@/components/partida/ChavesTransferenciaModal";
import { VitoriaModal } from "@/components/partida/VitoriaModal";
import { Modal } from "@/components/ui/Modal";
import {
  formatDateBR,
  formatDuration,
  formatPoints,
  formatStopwatch,
  formatTeamPlayers,
} from "@/lib/utils/format";

interface PlacarAoVivoProps {
  initialPartida: PartidaCompleta;
  jogadoresCampeonato: JogadorSimplificado[];
  isAdminInitial: boolean;
  initialTransferCode?: string;
  isNewlyCreated?: boolean;
}

export function PlacarAoVivo({
  initialPartida,
  jogadoresCampeonato,
  isAdminInitial,
  initialTransferCode = "",
  isNewlyCreated = false,
}: PlacarAoVivoProps) {
  const {
    partida,
    realtimeStatus,
    markerSession,
    isMarker,
    isAdmin,
    canEdit,
    demotedNotice,
    dismissDemotedNotice,
    refreshPartida,
    notifySpectators,
    activateMarkerSession,
  } = usePartidaRealtime({ initialPartida, isAdminInitial });

  const [rodadaModalState, setRodadaModalState] = useState<{
    open: boolean;
    time: TimePartidaCompleto | null;
    numeroRodada: number;
    rodadaExistente: RodadaPartida | null;
  }>({ open: false, time: null, numeroRodada: 1, rodadaExistente: null });

  const [etapaModalOpen, setEtapaModalOpen] = useState(false);
  const [corteOpen, setCorteOpen] = useState(false);
  const [editarTimesOpen, setEditarTimesOpen] = useState(false);
  const [chavesOpen, setChavesOpen] = useState(Boolean(initialTransferCode));
  const [vitoriaOpen, setVitoriaOpen] = useState(
    initialPartida.status === "FINALIZADA"
  );
  const [confirmEarlyWinTeam, setConfirmEarlyWinTeam] =
    useState<TimePartidaCompleto | null>(null);
  const [comentarioDraft, setComentarioDraft] = useState(
    initialPartida.comentario_admin ?? ""
  );
  const [savingComentario, setSavingComentario] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "info" | "error";
    text: string;
  } | null>(
    isNewlyCreated
      ? {
          type: "success",
          text: "Partida criada! Você é o marcador neste dispositivo. Compartilhe o link público com a família.",
        }
      : null
  );
  const [copiedLink, setCopiedLink] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(() => {
    if (initialPartida.duracao_segundos !== null && initialPartida.duracao_segundos !== undefined) {
      return initialPartida.duracao_segundos;
    }
    const startMs = Date.parse(initialPartida.iniciada_em);
    if (Number.isNaN(startMs)) return 0;
    return Math.max(0, Math.floor((Date.now() - startMs) / 1000));
  });

  // Cronômetro ao vivo enquanto a partida estiver em andamento
  useEffect(() => {
    if (partida.status !== "EM_ANDAMENTO") {
      if (partida.duracao_segundos !== null && partida.duracao_segundos !== undefined) {
        setElapsedSeconds(partida.duracao_segundos);
      }
      return;
    }
    const startMs = Date.parse(partida.iniciada_em);
    if (Number.isNaN(startMs)) return;

    const tick = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [partida.status, partida.iniciada_em, partida.duracao_segundos]);

  const pontosCorteRegra = partida.regra_pontos_corte ?? 300;
  const metaVitoriaRegra = partida.regra_meta_vitoria ?? 10000;
  const minVitoriaAntecipadaRegra = partida.regra_min_vitoria_antecipada ?? 2000;

  // Abre modal de vitória automaticamente quando a partida finaliza em tempo real
  useEffect(() => {
    if (partida.status === "FINALIZADA") {
      setVitoriaOpen(true);
    }
  }, [partida.status]);

  // Sincroniza rascunho de comentário quando chegar atualização do banco
  useEffect(() => {
    setComentarioDraft(partida.comentario_admin ?? "");
  }, [partida.comentario_admin]);

  const time1 = partida.times.find((t) => t.numero_time === 1);
  const time2 = partida.times.find((t) => t.numero_time === 2);

  // Calcula rodada e etapa atual (2 tempos: CANASTRAS -> CARTAS para ambas as equipes)
  const rodadaEtapaAtual = useMemo<{
    numeroRodada: number;
    etapa: EtapaRodada;
  }>(() => {
    if (!time1 || !time2) {
      return { numeroRodada: 1, etapa: "CANASTRAS" };
    }

    const r1ByNum = new Map(time1.rodadas.map((r) => [r.numero_rodada, r]));
    const r2ByNum = new Map(time2.rodadas.map((r) => [r.numero_rodada, r]));
    const maxNum = Math.max(
      0,
      ...time1.rodadas.map((r) => r.numero_rodada),
      ...time2.rodadas.map((r) => r.numero_rodada)
    );

    for (let n = 1; n <= maxNum; n++) {
      const a = r1ByNum.get(n);
      const b = r2ByNum.get(n);
      const aCartas = Boolean(a && (a.cartas_lancadas ?? a.pontuacao_lancada));
      const bCartas = Boolean(b && (b.cartas_lancadas ?? b.pontuacao_lancada));
      if (!aCartas || !bCartas) {
        const aCanastra = Boolean(
          a && (a.canastra_lancada ?? a.pontuacao_lancada)
        );
        const bCanastra = Boolean(
          b && (b.canastra_lancada ?? b.pontuacao_lancada)
        );
        return {
          numeroRodada: n,
          etapa: aCanastra && bCanastra ? "CARTAS" : "CANASTRAS",
        };
      }
    }

    return { numeroRodada: maxNum + 1, etapa: "CANASTRAS" };
  }, [time1, time2]);

  const rodadaAtualCorte = rodadaEtapaAtual.numeroRodada;

  // Verifica se o outro time já tem corte na rodada que está sendo aberta no RodadaModal
  const corteUsadoNoOutroTime = useMemo(() => {
    if (!rodadaModalState.time || !time1 || !time2) return false;
    const outro = rodadaModalState.time.numero_time === 1 ? time2 : time1;
    return outro.rodadas.some(
      (r) =>
        r.numero_rodada === rodadaModalState.numeroRodada && r.pontos_corte > 0
    );
  }, [rodadaModalState, time1, time2]);

  if (!time1 || !time2) {
    return (
      <div className="rounded-2xl bg-brand-dark p-8 text-center text-white/70">
        Estrutura das equipes indisponível para esta partida.
      </div>
    );
  }

  const time1Label = formatTeamPlayers(time1.jogadores, time1.nome);
  const time2Label = formatTeamPlayers(time2.jogadores, time2.nome);

  function flash(type: "success" | "info" | "error", text: string) {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  }

  async function handleSharePublicLink() {
    const url = `${window.location.origin}/partida/${partida.view_key}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `Canastra Ao Vivo — ${partida.campeonato_nome}`,
          text: `Acompanhe ao vivo: ${time1Label} vs ${time2Label}`,
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2200);
      }
    } catch {
      // Usuário cancelou o share nativo
    }
  }

  async function handleSaveRodada(payload: {
    numero_time: 1 | 2;
    numero_rodada: number;
    pontos_canastra: number;
    pontos_cartas: number;
    pontos_corte: number | null;
    corte_jogador_id: string | null;
  }) {
    const supabase = createClient();
    const { data, error } = await supabase.rpc("registrar_ou_editar_rodada", {
      p_view_key: partida.view_key,
      p_marker_key: markerSession?.marker_key ?? "",
      p_numero_time: payload.numero_time,
      p_numero_rodada: payload.numero_rodada,
      p_pontos_canastra: payload.pontos_canastra,
      p_pontos_cartas: payload.pontos_cartas,
      p_pontos_corte: payload.pontos_corte,
      p_corte_jogador_id: payload.corte_jogador_id,
    });

    if (error) {
      throw new Error(error.message);
    }

    const res = data as RegistrarRodadaResult;
    await refreshPartida();
    void notifySpectators();

    if (res.empate_acima_10000) {
      flash(
        "info",
        `Empate acima de ${formatPoints(metaVitoriaRegra)} pontos! Joguem uma rodada de desempate.`
      );
    } else if (res.partida_finalizada) {
      flash(
        "success",
        `Meta de ${formatPoints(metaVitoriaRegra)} pontos atingida! Partida encerrada.`
      );
    } else {
      flash("success", `Rodada ${payload.numero_rodada} salva com sucesso.`);
    }
  }

  async function handleSaveEtapa(payload: {
    numero_rodada: number;
    etapa: EtapaRodada;
    valor_time1: number;
    valor_time2: number;
  }) {
    const supabase = createClient();
    const { data, error } = await supabase.rpc("registrar_etapa_rodada", {
      p_view_key: partida.view_key,
      p_marker_key: markerSession?.marker_key ?? "",
      p_numero_rodada: payload.numero_rodada,
      p_etapa: payload.etapa,
      p_valor_time1: payload.valor_time1,
      p_valor_time2: payload.valor_time2,
    });

    if (error) {
      throw new Error(error.message);
    }

    const res = data as RegistrarRodadaResult;
    await refreshPartida();
    void notifySpectators();

    if (payload.etapa === "CANASTRAS") {
      flash(
        "success",
        `Canastras da Rodada ${payload.numero_rodada} salvas! Agora lance os pontos de cartas para fechar a rodada.`
      );
    } else if (res.empate_acima_10000) {
      flash(
        "info",
        `Empate acima de ${formatPoints(metaVitoriaRegra)} pontos! Joguem uma rodada de desempate.`
      );
    } else if (res.partida_finalizada) {
      flash(
        "success",
        `Meta de ${formatPoints(metaVitoriaRegra)} pontos atingida! Partida encerrada.`
      );
    } else {
      flash(
        "success",
        `Cartas da Rodada ${payload.numero_rodada} salvas! Rodada concluída.`
      );
    }
  }

  async function handleSaveComentario(e: React.FormEvent) {
    e.preventDefault();
    if (!isAdmin) return;
    setSavingComentario(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("salvar_comentario_partida", {
        p_partida_id: partida.id,
        p_comentario: comentarioDraft,
      });
      if (error) {
        throw new Error(error.message);
      }
      await refreshPartida();
      flash("success", "Comentário privado da partida salvo.");
    } catch (err) {
      flash(
        "error",
        err instanceof Error ? err.message : "Erro ao salvar comentário."
      );
    } finally {
      setSavingComentario(false);
    }
  }

  async function handleConfirmCorte(
    numeroTime: 1 | 2,
    numeroRodada: number,
    jogadorId: string
  ) {
    const supabase = createClient();
    const { error } = await supabase.rpc("registrar_corte", {
      p_view_key: partida.view_key,
      p_marker_key: markerSession?.marker_key ?? "",
      p_numero_time: numeroTime,
      p_numero_rodada: numeroRodada,
      p_corte_jogador_id: jogadorId,
    });

    if (error) {
      throw new Error(error.message);
    }

    await refreshPartida();
    void notifySpectators();
    flash(
      "success",
      `Corte (+${pontosCorteRegra} pts) registrado na rodada ${numeroRodada}!`
    );
  }

  async function handleSaveJogadores(payload: {
    time1Ids: string[];
    time2Ids: string[];
    time1Nome: string;
    time2Nome: string;
  }) {
    const supabase = createClient();
    const { error } = await supabase.rpc("editar_jogadores_partida", {
      p_view_key: partida.view_key,
      p_marker_key: markerSession?.marker_key ?? "",
      p_time1_jogadores: payload.time1Ids,
      p_time2_jogadores: payload.time2Ids,
      p_time1_nome: payload.time1Nome,
      p_time2_nome: payload.time2Nome,
    });

    if (error) {
      throw new Error(error.message);
    }

    await refreshPartida();
    void notifySpectators();
    flash("success", "Escalação das equipes atualizada.");
  }

  async function handleEarlyWinConfirm() {
    if (!confirmEarlyWinTeam) return;
    const supabase = createClient();
    const { error } = await supabase.rpc("encerrar_partida", {
      p_view_key: partida.view_key,
      p_marker_key: markerSession?.marker_key ?? "",
      p_time_vencedor_numero: confirmEarlyWinTeam.numero_time,
      p_vitoria_antecipada: true,
    });

    if (error) {
      flash("error", error.message);
      setConfirmEarlyWinTeam(null);
      return;
    }

    setConfirmEarlyWinTeam(null);
    await refreshPartida();
    void notifySpectators();
  }

  async function handleRotateTransferKey(): Promise<string> {
    const supabase = createClient();
    const { data, error } = await supabase.rpc("rotacionar_transfer_key", {
      p_view_key: partida.view_key,
      p_marker_key: markerSession?.marker_key ?? null,
    });
    if (error || !data) {
      throw new Error(error?.message ?? "Erro ao gerar nova chave.");
    }
    const transferKey = (data as { transfer_key: string }).transfer_key;
    if (markerSession) {
      activateMarkerSession({
        ...markerSession,
        transfer_key: transferKey,
      });
    }
    return transferKey;
  }

  async function handleClaimTransfer(transferKey: string) {
    const supabase = createClient();
    const { data, error } = await supabase.rpc("transferir_marcador", {
      p_view_key: partida.view_key,
      p_transfer_key: transferKey,
    });
    if (error || !data) {
      throw new Error(error?.message ?? "Chave de transferência inválida.");
    }
    const res = data as TransferirMarcadorResult;
    activateMarkerSession({
      view_key: res.view_key,
      marker_key: res.marker_key,
      transfer_key: res.transfer_key,
      marker_version: res.marker_version,
      saved_at: new Date().toISOString(),
    });
    await refreshPartida();
    void notifySpectators();
    flash(
      "success",
      "Você assumiu o controle da mesa! O marcador anterior agora está em modo observador."
    );
  }

  async function handleRestoreMarkerKey(markerKey: string) {
    const supabase = createClient();
    const { data, error } = await supabase.rpc("validar_marker_key", {
      p_view_key: partida.view_key,
      p_marker_key: markerKey,
    });
    if (error || !data) {
      throw new Error("Não foi possível validar a chave.");
    }
    const res = data as ValidarMarkerKeyResult;
    if (!res.valida) {
      throw new Error("Chave de marcador inválida ou expirada.");
    }
    activateMarkerSession({
      view_key: partida.view_key,
      marker_key: markerKey.trim(),
      marker_version: res.marker_version ?? partida.marker_version,
      saved_at: new Date().toISOString(),
    });
    flash("success", "Chave de marcador restaurada neste dispositivo.");
  }

  const isMatchLive = partida.status === "EM_ANDAMENTO";
  const t1LeadState: "leading" | "trailing" | "tied" =
    time1.total_pontos > time2.total_pontos
      ? "leading"
      : time1.total_pontos < time2.total_pontos
      ? "trailing"
      : "tied";
  const t2LeadState: "leading" | "trailing" | "tied" =
    time2.total_pontos > time1.total_pontos
      ? "leading"
      : time2.total_pontos < time1.total_pontos
      ? "trailing"
      : "tied";

  return (
    <div className="space-y-5">
      {/* Barra superior da partida */}
      <div className="rounded-3xl border border-white/15 bg-brand-dark/95 p-4 shadow-card sm:p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <Link
              href={`/campeonato/${partida.campeonato_id}`}
              className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-white/55 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {partida.campeonato_nome}
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              {isMatchLive ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-red/20 px-2.5 py-1 text-xs font-bold text-red-300 ring-1 ring-brand-red/40">
                  <Radio
                    className={`h-3.5 w-3.5 ${
                      realtimeStatus === "connected" ? "animate-pulse" : ""
                    }`}
                  />
                  {realtimeStatus === "connected"
                    ? "AO VIVO · Tempo Real"
                    : "Conectando..."}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-2.5 py-1 text-xs font-bold text-amber-300">
                  <Trophy className="h-3.5 w-3.5" /> Finalizada
                </span>
              )}

              {isMarker ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-300">
                  <KeyRound className="h-3 w-3" /> Marcador Ativo
                </span>
              ) : isAdmin ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/20 px-2.5 py-1 text-xs font-bold text-sky-300">
                  <ShieldCheck className="h-3 w-3" /> Administrador Geral
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-white/75">
                  <Eye className="h-3 w-3" /> Modo Observador
                </span>
              )}

              <span className="text-xs text-white/50">
                {formatDateBR(partida.data_partida)}
              </span>

              {isMatchLive ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 font-mono text-xs font-bold text-emerald-300">
                  <Clock className="h-3.5 w-3.5" />
                  {formatStopwatch(elapsedSeconds)}
                </span>
              ) : (
                partida.duracao_segundos !== null &&
                partida.duracao_segundos !== undefined && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-white/75">
                    <Clock className="h-3.5 w-3.5 text-emerald-400" />
                    Duração: {formatDuration(partida.duracao_segundos)}
                  </span>
                )
              )}
            </div>
          </div>

          {/* Botões rápidos de mesa */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSharePublicLink}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-white/20"
            >
              {copiedLink ? (
                <>
                  <Check className="h-4 w-4 text-emerald-400" /> Link Copiado!
                </>
              ) : (
                <>
                  <Share2 className="h-4 w-4" /> Compartilhar
                </>
              )}
            </button>

            {canEdit && isMatchLive && (
              <>
                <button
                  type="button"
                  onClick={() => setCorteOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-black transition hover:bg-amber-300"
                >
                  <Scissors className="h-4 w-4" /> Marcar Corte
                </button>
                <button
                  type="button"
                  onClick={() => setEditarTimesOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/40 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-white/10"
                >
                  <Users className="h-4 w-4" /> Editar Times
                </button>
              </>
            )}

            {isMatchLive && (
              <button
                type="button"
                onClick={() => setChavesOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/40 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-white/10"
              >
                <KeyRound className="h-4 w-4 text-amber-300" />
                {isMarker || isAdmin ? "Transferir" : "Assumir Mesa"}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Aviso de rebaixamento automático quando outro dispositivo assumiu */}
      {demotedNotice && (
        <div className="flex items-start justify-between gap-3 rounded-2xl border border-amber-400/50 bg-amber-500/15 px-4 py-3 text-sm text-amber-200">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />
            <span>{demotedNotice}</span>
          </div>
          <button
            type="button"
            onClick={dismissDemotedNotice}
            className="text-xs font-bold underline"
          >
            OK
          </button>
        </div>
      )}

      {/* Feedback de ações */}
      {feedback && (
        <div
          className={`rounded-2xl border px-4 py-3 text-sm font-medium ${
            feedback.type === "error"
              ? "border-brand-red/60 bg-brand-red/15 text-red-200"
              : feedback.type === "info"
              ? "border-amber-400/50 bg-amber-500/15 text-amber-200"
              : "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Botão principal de marcação em 2 tempos (Canastras -> Cartas para ambas as equipes) */}
      {canEdit && isMatchLive && (
        <div className="rounded-3xl border border-white/15 bg-black/45 p-4 shadow-card">
          <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
            <div className="text-center sm:text-left">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                  rodadaEtapaAtual.etapa === "CANASTRAS"
                    ? "bg-amber-400/20 text-amber-300"
                    : "bg-emerald-500/20 text-emerald-300"
                }`}
              >
                {rodadaEtapaAtual.etapa === "CANASTRAS"
                  ? "Etapa 1 de 2 · Canastras"
                  : "Etapa 2 de 2 · Cartas"}
              </span>
              <p className="mt-1 text-xs text-white/70">
                {rodadaEtapaAtual.etapa === "CANASTRAS"
                  ? `Lance os pontos de canastra das duas equipes na Rodada ${rodadaEtapaAtual.numeroRodada}.`
                  : `Canastras da Rodada ${rodadaEtapaAtual.numeroRodada} registradas! Lance agora os pontos de cartas das duas equipes para encerrar a rodada.`}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setEtapaModalOpen(true)}
              className={`inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-extrabold text-black shadow-lg transition active:scale-[0.99] sm:w-auto sm:text-base ${
                rodadaEtapaAtual.etapa === "CANASTRAS"
                  ? "bg-amber-400 hover:bg-amber-300"
                  : "bg-brand-action hover:bg-emerald-400"
              }`}
            >
              {rodadaEtapaAtual.etapa === "CANASTRAS" ? (
                <>
                  <Layers className="h-5 w-5" />
                  Marcar Canastras (Rodada {rodadaEtapaAtual.numeroRodada})
                </>
              ) : (
                <>
                  <Spade className="h-5 w-5" />
                  Marcar Cartas (Rodada {rodadaEtapaAtual.numeroRodada})
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Placar das duas equipes */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <EquipeCard
          time={time1}
          leadState={t1LeadState}
          isWinner={
            partida.status === "FINALIZADA" &&
            partida.time_vencedor_numero === 1
          }
          isMatchLive={isMatchLive}
          canEdit={canEdit}
          metaVitoria={metaVitoriaRegra}
          minVitoriaAntecipada={minVitoriaAntecipadaRegra}
          onEditRodada={(rodada) =>
            setRodadaModalState({
              open: true,
              time: time1,
              numeroRodada: rodada.numero_rodada,
              rodadaExistente: rodada,
            })
          }
          onDeclareEarlyWinner={() => setConfirmEarlyWinTeam(time1)}
        />

        <EquipeCard
          time={time2}
          leadState={t2LeadState}
          isWinner={
            partida.status === "FINALIZADA" &&
            partida.time_vencedor_numero === 2
          }
          isMatchLive={isMatchLive}
          canEdit={canEdit}
          metaVitoria={metaVitoriaRegra}
          minVitoriaAntecipada={minVitoriaAntecipadaRegra}
          onEditRodada={(rodada) =>
            setRodadaModalState({
              open: true,
              time: time2,
              numeroRodada: rodada.numero_rodada,
              rodadaExistente: rodada,
            })
          }
          onDeclareEarlyWinner={() => setConfirmEarlyWinTeam(time2)}
        />
      </div>

      {/* Comentário Privado da Partida (Exclusivo para Administradores e Secretários) */}
      {isAdmin && (
        <form
          onSubmit={handleSaveComentario}
          className="rounded-3xl border border-sky-400/30 bg-brand-dark/95 p-5 shadow-card"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-white sm:text-base">
              <MessageSquareLock className="h-4 w-4 text-sky-400" />
              Comentário da Partida (Privado)
            </h3>
            <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-bold text-sky-300">
              Visível apenas para Admins e Secretários
            </span>
          </div>

          <textarea
            rows={3}
            value={comentarioDraft}
            onChange={(e) => setComentarioDraft(e.target.value)}
            placeholder="Registre observações internas sobre esta partida (ex.: correção de pontos, ocorrência na mesa, substituição)..."
            className="w-full rounded-xl border border-white/15 bg-black/50 p-3.5 text-sm text-white placeholder:text-white/35 focus:border-sky-400 focus:outline-none"
          />

          <div className="mt-3 flex justify-end">
            <button
              type="submit"
              disabled={savingComentario}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-xs font-extrabold text-black transition hover:bg-sky-400 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {savingComentario ? "Salvando..." : "Salvar Comentário"}
            </button>
          </div>
        </form>
      )}

      {/* Modais */}
      <RodadaEtapaModal
        open={etapaModalOpen}
        onClose={() => setEtapaModalOpen(false)}
        etapa={rodadaEtapaAtual.etapa}
        numeroRodada={rodadaEtapaAtual.numeroRodada}
        time1={time1}
        time2={time2}
        metaVitoria={metaVitoriaRegra}
        onSaveEtapa={handleSaveEtapa}
      />

      <RodadaModal
        open={rodadaModalState.open}
        onClose={() =>
          setRodadaModalState((s) => ({ ...s, open: false }))
        }
        time={rodadaModalState.time}
        numeroRodada={rodadaModalState.numeroRodada}
        rodadaExistente={rodadaModalState.rodadaExistente}
        corteJaUsadoNoOutroTime={corteUsadoNoOutroTime}
        pontosCorteRegra={pontosCorteRegra}
        onSave={handleSaveRodada}
      />

      <CorteModal
        open={corteOpen}
        onClose={() => setCorteOpen(false)}
        time1={time1}
        time2={time2}
        todosJogadores={jogadoresCampeonato}
        rodadaSugerida={rodadaAtualCorte}
        onConfirmCorte={handleConfirmCorte}
      />

      <EditarJogadoresModal
        open={editarTimesOpen}
        onClose={() => setEditarTimesOpen(false)}
        jogadoresDisponiveis={jogadoresCampeonato}
        time1={time1}
        time2={time2}
        onSave={handleSaveJogadores}
      />

      <ChavesTransferenciaModal
        open={chavesOpen}
        onClose={() => setChavesOpen(false)}
        viewKey={partida.view_key}
        isMarker={isMarker}
        isAdmin={isAdmin}
        markerSession={markerSession}
        initialTransferCode={initialTransferCode}
        onRotateTransferKey={handleRotateTransferKey}
        onClaimTransfer={handleClaimTransfer}
        onRestoreMarkerKey={handleRestoreMarkerKey}
      />

      <VitoriaModal
        open={vitoriaOpen}
        onClose={() => setVitoriaOpen(false)}
        partida={partida}
      />

      {/* Confirmação de Vitória Antecipada */}
      <Modal
        open={Boolean(confirmEarlyWinTeam)}
        onClose={() => setConfirmEarlyWinTeam(null)}
        title="Confirmar Vitória Antecipada"
        maxWidthClass="max-w-md"
      >
        {confirmEarlyWinTeam && (
          <div className="space-y-4">
            <p className="text-sm text-white/80">
              Deseja encerrar a partida agora e declarar{" "}
              <strong className="text-amber-300">
                {formatTeamPlayers(
                  confirmEarlyWinTeam.jogadores,
                  confirmEarlyWinTeam.nome
                )}
              </strong>{" "}
              como vencedores com os pontos atuais?
            </p>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmEarlyWinTeam(null)}
                className="flex-1 rounded-xl border border-white/15 py-2.5 text-sm font-semibold text-white/80 hover:bg-white/10"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleEarlyWinConfirm}
                className="flex-1 rounded-xl bg-amber-400 py-2.5 text-sm font-bold text-black hover:bg-amber-300"
              >
                Confirmar Vitória
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
