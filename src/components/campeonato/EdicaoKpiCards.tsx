"use client";

import Link from "next/link";
import {
  Flame,
  Radio,
  Scissors,
  Sparkles,
  Trophy,
  ExternalLink,
} from "lucide-react";
import type { EdicaoKpis } from "@/lib/analytics/canastraStats";
import { formatDateBR, formatPoints } from "@/lib/utils/format";

interface EdicaoKpiCardsProps {
  kpis: EdicaoKpis;
  onSelectPlayer?: (jogadorId: string) => void;
}

export function EdicaoKpiCards({
  kpis,
  onSelectPlayer,
}: EdicaoKpiCardsProps) {
  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
      {/* KPI 1: Partidas Disputadas */}
      <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-brand-dark/95 p-5 shadow-card">
        <span className="pointer-events-none absolute -right-3 -top-3 select-none text-6xl text-white/[0.04]">
          ♠
        </span>
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-white/60">
            Partidas Disputadas
          </span>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
            <Trophy className="h-4 w-4" />
          </span>
        </div>
        <p className="mt-3 font-mono text-3xl font-extrabold text-white">
          {kpis.partidasDisputadas}
        </p>
        <div className="mt-1 flex items-center gap-2 text-xs">
          {kpis.partidasAoVivo > 0 ? (
            <span className="inline-flex items-center gap-1.5 font-bold text-brand-red">
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              {kpis.partidasAoVivo} mesa
              {kpis.partidasAoVivo === 1 ? "" : "s"} ao vivo agora
            </span>
          ) : (
            <span className="text-emerald-300/80">
              {kpis.partidasDisputadas === 0
                ? "Aguardando primeiras partidas"
                : "Jogos finalizados na edição"}
            </span>
          )}
        </div>
      </div>

      {/* KPI 2: Total de Pontos na Mesa */}
      <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-brand-dark/95 p-5 shadow-card">
        <span className="pointer-events-none absolute -right-3 -top-3 select-none text-6xl text-white/[0.04]">
          ♦
        </span>
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-white/60">
            Total de Pontos na Mesa
          </span>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300">
            <Sparkles className="h-4 w-4" />
          </span>
        </div>
        <p className="mt-3 font-mono text-3xl font-extrabold text-white">
          {kpis.totalPontosMesa > 0 ? formatPoints(kpis.totalPontosMesa) : "—"}
        </p>
        <p className="mt-1 text-xs text-white/55">
          {kpis.totalPontosMesa > 0
            ? "Soma de pontos de todos os times"
            : "Disponível para partidas gravadas no app"}
        </p>
      </div>

      {/* KPI 3: Maior Placar em 1 Jogo */}
      <div className="relative overflow-hidden rounded-2xl border border-amber-400/40 bg-gradient-to-br from-brand-dark via-brand-dark to-amber-500/15 p-5 shadow-card">
        <span className="pointer-events-none absolute -right-3 -top-3 select-none text-6xl text-amber-300/[0.08]">
          ♥
        </span>
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
            Maior Placar em 1 Jogo
          </span>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/40">
            <Flame className="h-4 w-4" />
          </span>
        </div>

        {kpis.maiorPlacarJogo ? (
          <>
            <div className="mt-3 flex items-baseline justify-between gap-2">
              <p className="font-mono text-2xl font-extrabold text-white">
                {formatPoints(kpis.maiorPlacarJogo.pontos)}{" "}
                <span className="text-xs font-semibold text-amber-300">pts</span>
              </p>
              <Link
                href={`/partida/${kpis.maiorPlacarJogo.viewKey}`}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 hover:underline"
                title={`Ver partida de ${formatDateBR(kpis.maiorPlacarJogo.dataPartida)}`}
              >
                Ver <ExternalLink className="h-3 w-3" />
              </Link>
            </div>
            <p className="mt-1 truncate text-xs text-white/75">
              {kpis.maiorPlacarJogo.jogadores.map((j, idx) => (
                <span key={j.id}>
                  {idx > 0 && " · "}
                  {onSelectPlayer ? (
                    <button
                      type="button"
                      onClick={() => onSelectPlayer(j.id)}
                      className="font-semibold text-white/90 underline-offset-2 hover:text-amber-300 hover:underline"
                    >
                      {j.nome}
                    </button>
                  ) : (
                    j.nome
                  )}
                </span>
              ))}
            </p>
          </>
        ) : (
          <>
            <p className="mt-3 font-mono text-2xl font-extrabold text-white/40">
              —
            </p>
            <p className="mt-1 text-xs text-white/50">
              Aguardando partidas finalizadas no app
            </p>
          </>
        )}
      </div>

      {/* KPI 4: Líder de Cortes */}
      <div className="relative overflow-hidden rounded-2xl border border-brand-red/35 bg-gradient-to-br from-brand-dark via-brand-dark to-brand-red/10 p-5 shadow-card">
        <span className="pointer-events-none absolute -right-3 -top-3 select-none text-6xl text-brand-red/[0.08]">
          ♣
        </span>
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-red-300">
            Líder de Cortes
          </span>
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-red/20 text-brand-red ring-1 ring-brand-red/40">
            <Scissors className="h-4 w-4" />
          </span>
        </div>

        {kpis.liderCortes ? (
          <>
            <p
              className="mt-3 truncate text-xl font-extrabold text-white"
              title={kpis.liderCortes.jogadores.map((j) => j.nome).join(", ")}
            >
              {kpis.liderCortes.jogadores.map((j, idx) => (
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
            </p>
            <p className="mt-1 font-mono text-xs font-bold text-red-200">
              {kpis.liderCortes.cortes} corte
              {kpis.liderCortes.cortes === 1 ? "" : "s"} na edição
            </p>
          </>
        ) : (
          <>
            <p className="mt-3 font-mono text-2xl font-extrabold text-white/40">
              —
            </p>
            <p className="mt-1 text-xs text-white/50">
              Nenhum corte registrado ainda
            </p>
          </>
        )}
      </div>
    </div>
  );
}

