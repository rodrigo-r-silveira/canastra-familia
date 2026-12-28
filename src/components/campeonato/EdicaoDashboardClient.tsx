"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  PlayCircle,
  Calendar,
  Trophy,
  Users,
  BarChart3,
  ShieldCheck,
  Radio,
} from "lucide-react";
import type { RankingEntry, StatusCampeonato } from "@/types/domain";
import type {
  HallEdicao,
  HallJogador,
  HallRegistro,
} from "@/lib/analytics/hallDaFama";
import { computePlayerProfile } from "@/lib/analytics/playerProfile";
import {
  computeEdicaoDashboard,
  type PartidaGranular,
} from "@/lib/analytics/canastraStats";
import { EdicaoKpiCards } from "@/components/campeonato/EdicaoKpiCards";
import { ClassificacaoPartidasTab } from "@/components/campeonato/ClassificacaoPartidasTab";
import { TriosQuimicaTab } from "@/components/campeonato/TriosQuimicaTab";
import { RaioXPartidasTab } from "@/components/campeonato/RaioXPartidasTab";
import { PlayerProfileModal } from "@/components/jogador/PlayerProfileModal";
import { formatDateBR, formatTeamPlayers } from "@/lib/utils/format";

type EdicaoTab = "classificacao" | "trios" | "raiox";

export interface EdicaoHeaderInfo {
  id: string;
  nome: string;
  ano: number | null;
  data_inicio: string | null;
  data_fim: string | null;
  status: StatusCampeonato;
  min_participacao_ranking: number;
  min_partidas_necessarias: number;
  total_partidas_finalizadas: number;
  is_historic_mode: boolean;
  em_suspense: boolean;
}

interface EdicaoDashboardClientProps {
  campeonato: EdicaoHeaderInfo;
  initialViewMode: "oficial" | "geral";
  rankingGeral: RankingEntry[];
  partidasEdicao: PartidaGranular[];
  partidasTodasApp: PartidaGranular[];
  hallEdicoes: HallEdicao[];
  hallJogadores: HallJogador[];
  hallRegistros: HallRegistro[];
  referenceDateIso: string;
  canViewComments?: boolean;
  canEditComments?: boolean;
}

export function EdicaoDashboardClient({
  campeonato,
  initialViewMode,
  rankingGeral,
  partidasEdicao,
  partidasTodasApp,
  hallEdicoes,
  hallJogadores,
  hallRegistros,
  referenceDateIso,
  canViewComments = false,
  canEditComments = false,
}: EdicaoDashboardClientProps) {
  const [activeTab, setActiveTab] = useState<EdicaoTab>("classificacao");
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);

  const computed = useMemo(
    () =>
      computeEdicaoDashboard(
        partidasEdicao,
        rankingGeral,
        campeonato.total_partidas_finalizadas
      ),
    [partidasEdicao, rankingGeral, campeonato.total_partidas_finalizadas]
  );

  // Mescla partidas da edição atual com as demais partidas do app (deduplicadas por id) para a Ficha do Jogador
  const partidasParaSinergia = useMemo(() => {
    const map = new Map<string, PartidaGranular>();
    partidasTodasApp.forEach((p) => map.set(p.id, p));
    partidasEdicao.forEach((p) => map.set(p.id, p));
    return Array.from(map.values());
  }, [partidasTodasApp, partidasEdicao]);

  const selectedProfile = useMemo(
    () =>
      selectedPlayerId
        ? computePlayerProfile(
            selectedPlayerId,
            hallEdicoes,
            hallJogadores,
            hallRegistros,
            referenceDateIso
          )
        : null,
    [
      selectedPlayerId,
      hallEdicoes,
      hallJogadores,
      hallRegistros,
      referenceDateIso,
    ]
  );

  const liveMatches = useMemo(
    () => partidasEdicao.filter((p) => p.status === "EM_ANDAMENTO"),
    [partidasEdicao]
  );

  return (
    <div className="space-y-6">
      {/* Cabeçalho da Edição */}
      <section className="rounded-3xl border border-white/15 bg-brand-dark/95 p-5 shadow-felt sm:p-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <Link
              href="/"
              className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-white/60 transition hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Voltar para Início
            </Link>

            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-extrabold text-white sm:text-4xl">
                {campeonato.nome}
              </h1>
              {campeonato.ano && (
                <span className="rounded-full bg-white/10 px-2.5 py-1 font-mono text-xs font-bold text-amber-300">
                  {campeonato.ano}
                </span>
              )}
              {campeonato.status === "ATIVO" ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/35">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                  </span>
                  EM ANDAMENTO
                </span>
              ) : (
                <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-white/70">
                  FINALIZADO
                </span>
              )}
              {campeonato.em_suspense && (
                <span className="inline-flex items-center gap-1 rounded-full bg-brand-red/20 px-2.5 py-1 text-[11px] font-bold text-red-200 ring-1 ring-brand-red/40">
                  <ShieldCheck className="h-3.5 w-3.5" /> Visão Admin (Suspense
                  Ativo)
                </span>
              )}
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-white/65 sm:text-sm">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-emerald-400" />
                {formatDateBR(campeonato.data_inicio)} a{" "}
                {formatDateBR(campeonato.data_fim)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Trophy className="h-4 w-4 text-amber-400" />
                Corte de elegibilidade:{" "}
                <strong className="text-white">
                  {campeonato.min_partidas_necessarias} jogo
                  {campeonato.min_partidas_necessarias === 1 ? "" : "s"}
                </strong>
              </span>
            </div>
          </div>

          {campeonato.status === "ATIVO" && (
            <Link
              href={`/campeonato/${campeonato.id}/nova-partida`}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-action px-5 py-3 text-sm font-bold text-black shadow-lg transition hover:bg-emerald-400"
            >
              <PlayCircle className="h-5 w-5" />
              Iniciar Partida
            </Link>
          )}
        </div>

        {/* Mesas ao vivo em destaque no topo */}
        {liveMatches.length > 0 && (
          <div className="mt-5 border-t border-white/10 pt-4">
            <p className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-red">
              <Radio className="h-4 w-4 animate-pulse" />
              Mesas ao vivo agora ({liveMatches.length})
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {liveMatches.map((m) => {
                const t1 = m.times.find((t) => t.numero_time === 1);
                const t2 = m.times.find((t) => t.numero_time === 2);
                const t1Label = formatTeamPlayers(
                  t1?.jogadores,
                  t1?.nome ?? "Equipe 1"
                );
                const t2Label = formatTeamPlayers(
                  t2?.jogadores,
                  t2?.nome ?? "Equipe 2"
                );
                return (
                  <Link
                    key={m.id}
                    href={`/partida/${m.view_key}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-brand-red/40 bg-black/45 px-4 py-3 text-xs transition hover:border-brand-red sm:text-sm"
                  >
                    <span className="min-w-0 font-semibold text-white">
                      {t1Label}{" "}
                      <strong className="font-mono text-emerald-300">
                        {t1?.total_pontos ?? 0}
                      </strong>{" "}
                      ×{" "}
                      <strong className="font-mono text-emerald-300">
                        {t2?.total_pontos ?? 0}
                      </strong>{" "}
                      {t2Label}
                    </span>
                    <span className="ml-2 shrink-0 text-xs font-bold text-brand-red">
                      Assistir →
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 4 KPIs da Edição */}
      <EdicaoKpiCards
        kpis={computed.kpis}
        onSelectPlayer={setSelectedPlayerId}
      />

      {/* Navegação em 3 Abas da Edição */}
      <section className="rounded-3xl border border-white/15 bg-brand-dark/95 p-4 shadow-felt sm:p-6">
        <div className="mb-5 grid grid-cols-1 gap-2 rounded-2xl bg-black/50 p-1.5 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => setActiveTab("classificacao")}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
              activeTab === "classificacao"
                ? "bg-amber-400 text-black shadow-md"
                : "text-white/70 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Trophy className="h-4 w-4" />
            Classificação &amp; Partidas
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("trios")}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
              activeTab === "trios"
                ? "bg-brand-action text-black shadow-md"
                : "text-white/70 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Users className="h-4 w-4" />
            Trios &amp; Química (3×3)
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("raiox")}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
              activeTab === "raiox"
                ? "bg-brand-red text-white shadow-md"
                : "text-white/70 hover:bg-white/10 hover:text-white"
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            Raio-X das Partidas
          </button>
        </div>

        {activeTab === "classificacao" && (
          <ClassificacaoPartidasTab
            rankingGeral={rankingGeral}
            initialViewMode={initialViewMode}
            minPartidasNecessarias={campeonato.min_partidas_necessarias}
            minParticipacaoPct={campeonato.min_participacao_ranking}
            isHistoricMode={campeonato.is_historic_mode}
            evolucaoCompetidores={computed.evolucaoCompetidores}
            evolucaoPctData={computed.evolucaoPctData}
            evolucaoSaldoData={computed.evolucaoSaldoData}
            partidasRecentes={computed.partidasRecentes}
            onSelectPlayer={setSelectedPlayerId}
          />
        )}

        {activeTab === "trios" && (
          <TriosQuimicaTab
            trios={computed.trios}
            onSelectPlayer={setSelectedPlayerId}
          />
        )}

        {activeTab === "raiox" && (
          <RaioXPartidasTab
            margensVitoria={computed.margensVitoria}
            margemResumo={computed.margemResumo}
            duracaoResumo={computed.duracaoResumo}
            cortadoresEdicao={computed.cortadoresEdicao}
            partidasEdicao={computed.partidasRecentes}
            canViewComments={canViewComments}
            canEditComments={canEditComments}
          />
        )}
      </section>

      {/* Modal de Ficha do Jogador com Sinergia (Edição Atual vs Todas no App) */}
      <PlayerProfileModal
        profile={selectedProfile}
        onClose={() => setSelectedPlayerId(null)}
        partidasGranulares={partidasParaSinergia}
        edicaoAtualId={campeonato.id}
        edicaoAtualNome={campeonato.nome}
      />
    </div>
  );
}

