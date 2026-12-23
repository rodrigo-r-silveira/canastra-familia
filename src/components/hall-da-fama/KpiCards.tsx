"use client";

import { Trophy, Crown, Scissors, CalendarRange } from "lucide-react";
import type { HallKpiPlayerRef, HallKpis } from "@/lib/analytics/hallDaFama";

interface KpiCardsProps {
  kpis: HallKpis;
  onSelectPlayer?: (jogadorId: string) => void;
}

function ClickableLeaders({
  jogadores,
  onSelectPlayer,
}: {
  jogadores: HallKpiPlayerRef[];
  onSelectPlayer?: (jogadorId: string) => void;
}) {
  if (jogadores.length === 0) return <>—</>;

  return (
    <>
      {jogadores.map((j, idx) => (
        <span key={j.id}>
          {idx > 0 && <span className="text-white/45"> &amp; </span>}
          {onSelectPlayer ? (
            <button
              type="button"
              onClick={() => onSelectPlayer(j.id)}
              className="underline-offset-4 transition hover:text-amber-300 hover:underline"
            >
              {j.nome}
            </button>
          ) : (
            j.nome
          )}
        </span>
      ))}
    </>
  );
}

export function KpiCards({ kpis, onSelectPlayer }: KpiCardsProps) {
  const periodoSub =
    kpis.anoInicio && kpis.anoFim
      ? kpis.anoInicio === kpis.anoFim
        ? `Edição de ${kpis.anoInicio}`
        : `${kpis.anoInicio} – ${kpis.anoFim}`
      : "Sem edições no filtro";

  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
      {/* KPI 1: Edições Disputadas */}
      <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-brand-dark/95 p-5 shadow-card">
        <span className="pointer-events-none absolute -right-3 -top-3 select-none text-6xl text-white/[0.04]">
          ♠
        </span>
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-white/60">
            Edições Disputadas
          </span>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
            <CalendarRange className="h-4 w-4" />
          </span>
        </div>
        <p className="mt-3 font-mono text-3xl font-extrabold text-white">
          {kpis.totalEdicoes}
        </p>
        <p className="mt-1 text-xs text-emerald-300/85">{periodoSub}</p>
      </div>

      {/* KPI 2: Maior Campeão (Ouros) */}
      <div className="relative overflow-hidden rounded-2xl border border-amber-400/40 bg-gradient-to-br from-brand-dark via-brand-dark to-amber-500/15 p-5 shadow-card">
        <span className="pointer-events-none absolute -right-3 -top-3 select-none text-6xl text-amber-300/[0.08]">
          ♦
        </span>
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
            Maior Campeão (Ouros)
          </span>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/40">
            <Trophy className="h-4 w-4" />
          </span>
        </div>
        <p
          className="mt-3 truncate text-xl font-extrabold text-white"
          title={kpis.maiorCampeao.nomes.join(", ")}
        >
          <ClickableLeaders
            jogadores={kpis.maiorCampeao.jogadores}
            onSelectPlayer={onSelectPlayer}
          />
        </p>
        <p className="mt-1 text-xs font-semibold text-amber-300">
          {kpis.maiorCampeao.ouros > 0
            ? `${kpis.maiorCampeao.ouros} título${
                kpis.maiorCampeao.ouros === 1 ? "" : "s"
              } (1º lugar)`
            : "Sem títulos no período"}
        </p>
      </div>

      {/* KPI 3: Líder Geral de Pontos */}
      <div className="relative overflow-hidden rounded-2xl border border-brand-red/35 bg-gradient-to-br from-brand-dark via-brand-dark to-brand-red/10 p-5 shadow-card">
        <span className="pointer-events-none absolute -right-3 -top-3 select-none text-6xl text-brand-red/[0.08]">
          ♥
        </span>
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-red-300">
            Líder Geral de Pontos
          </span>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-red/20 text-brand-red ring-1 ring-brand-red/40">
            <Crown className="h-4 w-4" />
          </span>
        </div>
        <p
          className="mt-3 truncate text-xl font-extrabold text-white"
          title={kpis.liderPontos.nomes.join(", ")}
        >
          <ClickableLeaders
            jogadores={kpis.liderPontos.jogadores}
            onSelectPlayer={onSelectPlayer}
          />
        </p>
        <p className="mt-1 font-mono text-xs font-bold text-red-200">
          {kpis.liderPontos.pontos > 0
            ? `${kpis.liderPontos.pontos} pts acumulados`
            : "Sem pontuação no período"}
        </p>
      </div>

      {/* KPI 4: Rei/Rainha do Corte */}
      <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-brand-dark/95 p-5 shadow-card">
        <span className="pointer-events-none absolute -right-3 -top-3 select-none text-6xl text-white/[0.04]">
          ♣
        </span>
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-white/65">
            {kpis.reiRainhaCorte.label}
          </span>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
            <Scissors className="h-4 w-4" />
          </span>
        </div>
        <p
          className="mt-3 truncate text-xl font-extrabold text-white"
          title={kpis.reiRainhaCorte.nomes.join(", ")}
        >
          <ClickableLeaders
            jogadores={kpis.reiRainhaCorte.jogadores}
            onSelectPlayer={onSelectPlayer}
          />
        </p>
        <p className="mt-1 text-xs font-semibold text-white/65">
          {kpis.reiRainhaCorte.cortes > 0
            ? `${kpis.reiRainhaCorte.cortes} corte${
                kpis.reiRainhaCorte.cortes === 1 ? "" : "s"
              } (2014+)`
            : "Controle iniciado em 2014"}
        </p>
      </div>
    </div>
  );
}

