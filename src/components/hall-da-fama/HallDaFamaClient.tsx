"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Award,
  ArrowLeft,
  TrendingUp,
  Crosshair,
  Grid3X3,
  Swords,
  Users,
  Calendar,
  Info,
} from "lucide-react";
import {
  computeHallDaFama,
  type HallEdicao,
  type HallJogador,
  type HallRegistro,
  type PeriodoFiltro,
} from "@/lib/analytics/hallDaFama";
import { computeDemografiaDuelos } from "@/lib/analytics/demografiaDuelos";
import { computePlayerProfile } from "@/lib/analytics/playerProfile";
import type { PartidaGranular } from "@/lib/analytics/canastraStats";
import { KpiCards } from "@/components/hall-da-fama/KpiCards";
import { EvolucaoPodiosTab } from "@/components/hall-da-fama/EvolucaoPodiosTab";
import { EficienciaCortesTab } from "@/components/hall-da-fama/EficienciaCortesTab";
import { MapaParticipacaoHeatmap } from "@/components/hall-da-fama/MapaParticipacaoHeatmap";
import { FunilBinomialChart } from "@/components/hall-da-fama/FunilBinomialChart";
import { DemografiaDuelosTab } from "@/components/hall-da-fama/DemografiaDuelosTab";
import { TabelaoConsolidado } from "@/components/hall-da-fama/TabelaoConsolidado";
import { PlayerProfileModal } from "@/components/jogador/PlayerProfileModal";

type ActiveTab = "evolucao" | "eficiencia" | "heatmap" | "demografia";

interface HallDaFamaClientProps {
  edicoes: HallEdicao[];
  jogadores: HallJogador[];
  registros: HallRegistro[];
  referenceDateIso: string;
  partidasGranulares?: PartidaGranular[];
}

export function HallDaFamaClient({
  edicoes,
  jogadores,
  registros,
  referenceDateIso,
  partidasGranulares = [],
}: HallDaFamaClientProps) {
  const [apenasAtivos, setApenasAtivos] = useState(false);
  const [periodo, setPeriodo] = useState<PeriodoFiltro>("all");
  const [activeTab, setActiveTab] = useState<ActiveTab>("evolucao");
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);

  const computed = useMemo(
    () =>
      computeHallDaFama(edicoes, jogadores, registros, periodo, apenasAtivos),
    [edicoes, jogadores, registros, periodo, apenasAtivos]
  );

  const demografia = useMemo(
    () =>
      computeDemografiaDuelos(
        computed.edicoesFiltradas,
        jogadores,
        computed.jogadores,
        apenasAtivos,
        referenceDateIso
      ),
    [
      computed.edicoesFiltradas,
      jogadores,
      computed.jogadores,
      apenasAtivos,
      referenceDateIso,
    ]
  );

  // Reaproveita os dados já carregados em memória (zero queries extras ao Supabase)
  const selectedProfile = useMemo(
    () =>
      selectedPlayerId
        ? computePlayerProfile(
            selectedPlayerId,
            edicoes,
            jogadores,
            registros,
            referenceDateIso
          )
        : null,
    [selectedPlayerId, edicoes, jogadores, registros, referenceDateIso]
  );

  return (
    <div className="space-y-6">
      {/* Cabeçalho & Filtros Globais */}
      <section className="rounded-3xl border border-white/15 bg-brand-dark/95 p-5 shadow-felt sm:p-8">
        <Link
          href="/"
          className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-white/60 transition hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Voltar para Início
        </Link>

        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="flex items-center gap-3.5">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-amber-400/20 text-amber-300 ring-2 ring-amber-400/40">
              <Award className="h-7 w-7" />
            </span>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-amber-300">
                ♠ ♥ ♦ ♣ Família Silveira
              </span>
              <h1 className="text-2xl font-extrabold text-white sm:text-4xl">
                Hall da Fama Histórico
              </h1>
              <p className="mt-0.5 text-xs text-white/65 sm:text-sm">
                Estatísticas consolidadas de todas as edições públicas desde
                2005.
              </p>
            </div>
          </div>

          {/* Filtros Globais */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            {/* Toggle Todos vs Apenas Ativos */}
            <div className="inline-flex rounded-xl border border-white/15 bg-black/50 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setApenasAtivos(false)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 transition ${
                  !apenasAtivos
                    ? "bg-brand-red text-white shadow"
                    : "text-white/65 hover:text-white"
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                Todos
              </button>
              <button
                type="button"
                onClick={() => setApenasAtivos(true)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 transition ${
                  apenasAtivos
                    ? "bg-brand-action text-black shadow"
                    : "text-white/65 hover:text-white"
                }`}
              >
                Apenas Ativos
              </button>
            </div>

            {/* Seletor de Período */}
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-amber-300" />
              <select
                value={periodo}
                onChange={(e) => setPeriodo(e.target.value as PeriodoFiltro)}
                aria-label="Selecionar período histórico"
                className="w-full rounded-xl border border-white/15 bg-black/55 py-2.5 pl-9 pr-4 text-xs font-bold text-white focus:border-amber-400 focus:outline-none sm:w-auto"
              >
                <option value="all">Toda a História (2005–Atual)</option>
                <option value="modern">
                  Era Moderna com Jogos (2009–Atual)
                </option>
                <option value="cortes">Era dos Cortes (2014–Atual)</option>
              </select>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl border border-white/10 bg-black/30 px-3.5 py-2 text-[11px] text-white/65">
          <Info className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
          <span>
            Campeonatos em <strong>Modo Suspense</strong> ficam ocultos até a
            final. Edições 2005–2008 não distorcem o % de vitórias, e cortes são
            computados a partir de 2014.
          </span>
        </div>
      </section>

      {/* 4 Cards de KPIs */}
      <KpiCards kpis={computed.kpis} onSelectPlayer={setSelectedPlayerId} />

      {/* Painel Gráfico em 4 Abas */}
      <section className="rounded-3xl border border-white/15 bg-brand-dark/95 p-4 shadow-felt sm:p-6">
        <div className="mb-5 grid grid-cols-1 gap-2 rounded-2xl bg-black/50 p-1.5 sm:grid-cols-2 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => setActiveTab("evolucao")}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
              activeTab === "evolucao"
                ? "bg-amber-400 text-black shadow-md"
                : "text-white/70 hover:bg-white/10 hover:text-white"
            }`}
          >
            <TrendingUp className="h-4 w-4" />
            Evolução &amp; Pódios
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("eficiencia")}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
              activeTab === "eficiencia"
                ? "bg-brand-action text-black shadow-md"
                : "text-white/70 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Crosshair className="h-4 w-4" />
            Eficiência &amp; Cortes
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("heatmap")}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
              activeTab === "heatmap"
                ? "bg-brand-red text-white shadow-md"
                : "text-white/70 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Grid3X3 className="h-4 w-4" />
            Mapa de Participação
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("demografia")}
            className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition sm:text-sm ${
              activeTab === "demografia"
                ? "bg-white text-black shadow-md"
                : "text-white/70 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Swords className="h-4 w-4" />
            Demografia &amp; Duelos
          </button>
        </div>

        {activeTab === "evolucao" && (
          <EvolucaoPodiosTab
            jogadores={computed.jogadores}
            corridaData={computed.corridaData}
            medalhasData={computed.medalhasData}
          />
        )}

        {activeTab === "eficiencia" && (
          <EficienciaCortesTab
            scatterData={computed.scatterData}
            mediaJogosFamilia={computed.mediaJogosFamilia}
            cortadoresData={computed.cortadoresData}
          />
        )}

        {activeTab === "heatmap" && (
          <div className="space-y-6">
            <MapaParticipacaoHeatmap
              edicoes={computed.edicoesFiltradas}
              jogadores={computed.jogadores}
              onSelectPlayer={setSelectedPlayerId}
            />
            <FunilBinomialChart
              edicoes={computed.edicoesFiltradas}
              jogadores={computed.jogadores}
              onSelectPlayer={setSelectedPlayerId}
            />
          </div>
        )}

        {activeTab === "demografia" && (
          <DemografiaDuelosTab
            data={demografia}
            apenasAtivos={apenasAtivos}
            onSelectPlayer={setSelectedPlayerId}
          />
        )}
      </section>

      {/* Tabelão Consolidado abaixo dos gráficos */}
      <section className="rounded-3xl border border-white/15 bg-brand-dark/95 p-5 shadow-felt sm:p-7">
        <TabelaoConsolidado
          jogadores={computed.jogadores}
          onSelectPlayer={setSelectedPlayerId}
        />
      </section>

      {/* Modal/Drawer responsivo da Ficha do Jogador */}
      <PlayerProfileModal
        profile={selectedProfile}
        onClose={() => setSelectedPlayerId(null)}
        partidasGranulares={partidasGranulares}
      />
    </div>
  );
}

