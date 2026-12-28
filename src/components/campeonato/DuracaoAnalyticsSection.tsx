"use client";

import { useMemo, useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import {
  Clock,
  Filter,
  ChevronDown,
  ChevronUp,
  Activity,
  SlidersHorizontal,
  Info,
  X,
} from "lucide-react";
import type { PartidaGranular } from "@/lib/analytics/canastraStats";
import {
  computeDuracaoAnalytics,
  formatMinutesLabel,
  formatMinutesPrecise,
  type DuracaoPartidaAnalitica,
  type PlayerBoxplotStat,
  type PlayerRidgeImpact,
} from "@/lib/analytics/duracaoStats";
import { formatDateBR, formatDuration } from "@/lib/utils/format";

interface DuracaoAnalyticsSectionProps {
  partidasEdicao: PartidaGranular[];
}

interface AreaTooltipPayload {
  payload?: DuracaoPartidaAnalitica;
}

function AreaDuracaoTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<AreaTooltipPayload>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="max-w-[300px] rounded-xl border border-white/15 bg-black/95 p-3 text-xs shadow-felt">
      <div className="flex items-center justify-between gap-2">
        <p className="font-bold text-amber-300">
          Partida #{row.indice} · {formatDateBR(row.dataPartida)}
        </p>
        {row.isOutlier && (
          <span className="rounded bg-rose-500/25 px-1.5 py-0.5 text-[10px] font-bold text-rose-200">
            Outlier
          </span>
        )}
      </div>
      <div className="mt-1.5 space-y-0.5 text-[11px] text-white/85">
        <p>
          <span className="text-white/50">Trio A:</span> {row.time1Label}
        </p>
        <p>
          <span className="text-white/50">Trio B:</span> {row.time2Label}
        </p>
      </div>
      <p className="mt-1.5 text-white/65">
        Placar: <strong className="font-mono text-white">{row.placar}</strong>
      </p>
      <p className="mt-1 font-mono font-extrabold text-emerald-300">
        Duração: {formatDuration(row.duracaoSegundos)} (
        {formatMinutesPrecise(row.duracaoMinutos)})
      </p>
    </div>
  );
}

interface RidgeTooltipPayload {
  payload?: PlayerRidgeImpact & { labelNome: string };
}

function RidgeImpactTooltip({
  active,
  payload,
  mediaEdicaoMinutos,
}: {
  active?: boolean;
  payload?: ReadonlyArray<RidgeTooltipPayload>;
  mediaEdicaoMinutos: number | null;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  const isPositive = row.impactoMinutos > 0;
  const isNegative = row.impactoMinutos < 0;
  const sign = isPositive ? "+" : "";

  return (
    <div className="max-w-[280px] rounded-xl border border-white/15 bg-black/95 p-3 text-xs shadow-felt">
      <p className="font-bold text-white">
        {row.nome}{" "}
        <span className="font-normal text-white/55">
          ({row.jogos} {row.jogos === 1 ? "jogo" : "jogos"})
        </span>
      </p>
      <p
        className={`mt-1.5 font-mono text-sm font-extrabold ${
          isPositive
            ? "text-orange-300"
            : isNegative
            ? "text-emerald-300"
            : "text-white/75"
        }`}
      >
        Impacto isolado: {sign}
        {row.impactoMinutos.toFixed(1).replace(".", ",")} min / partida
      </p>
      <p className="mt-1 text-[11px] text-white/65">
        {isPositive
          ? "Tende a alongar a partida, mesmo descontando os outros 5 jogadores na mesa."
          : isNegative
          ? "Tende a acelerar a partida, mesmo descontando os outros 5 jogadores na mesa."
          : "Efeito praticamente neutro na duração das partidas."}
      </p>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 border-t border-white/10 pt-1.5 text-[11px] text-white/60">
        <span>
          Média bruta:{" "}
          <strong className="font-mono text-white/90">
            {formatMinutesLabel(row.mediaBrutaMinutos)}
          </strong>
        </span>
        {mediaEdicaoMinutos !== null && (
          <span>
            Média edição:{" "}
            <strong className="font-mono text-amber-300">
              {formatMinutesLabel(mediaEdicaoMinutos)}
            </strong>
          </span>
        )}
      </div>
    </div>
  );
}

interface BoxplotRowProps {
  stat: PlayerBoxplotStat;
  domainMin: number;
  domainMax: number;
  mediaEdicaoMinutos: number | null;
  attenuated?: boolean;
  isActive: boolean;
  onActivate: (stat: PlayerBoxplotStat) => void;
  onDeactivate: () => void;
}

function BoxplotRow({
  stat,
  domainMin,
  domainMax,
  mediaEdicaoMinutos,
  attenuated = false,
  isActive,
  onActivate,
  onDeactivate,
}: BoxplotRowProps) {
  const span = Math.max(1, domainMax - domainMin);
  const toPct = (val: number) =>
    Math.max(0, Math.min(100, ((val - domainMin) / span) * 100));

  const wMinPct = toPct(stat.whiskerMin);
  const wMaxPct = toPct(stat.whiskerMax);
  const q1Pct = toPct(stat.q1);
  const q3Pct = toPct(stat.q3);
  const medPct = toPct(stat.mediana);
  const meanEdPct =
    mediaEdicaoMinutos !== null ? toPct(mediaEdicaoMinutos) : null;

  return (
    <button
      type="button"
      onMouseEnter={() => onActivate(stat)}
      onMouseLeave={onDeactivate}
      onFocus={() => onActivate(stat)}
      onClick={() => onActivate(stat)}
      className={`group grid w-full grid-cols-[118px_1fr_54px] items-center gap-2 rounded-lg px-2 py-1.5 text-left transition sm:grid-cols-[148px_1fr_60px] ${
        isActive
          ? "bg-white/10 ring-1 ring-amber-400/40"
          : "hover:bg-white/[0.05]"
      } ${attenuated ? "opacity-60 hover:opacity-95" : ""}`}
    >
      {/* Nome + (n jogos) */}
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold text-white">
          {stat.nome}{" "}
          <span className="font-normal text-[10px] text-white/50">
            ({stat.jogos})
          </span>
        </p>
      </div>

      {/* Pista horizontal do boxplot */}
      <div className="relative h-6 w-full">
        {/* Linha de referência da média da edição */}
        {meanEdPct !== null && (
          <div
            className="pointer-events-none absolute inset-y-0 border-l border-dashed border-amber-400/40"
            style={{ left: `${meanEdPct}%` }}
          />
        )}

        {/* Bigode horizontal (whiskerMin -> whiskerMax) */}
        <div
          className="absolute top-1/2 h-[2px] -translate-y-1/2 bg-white/45"
          style={{
            left: `${wMinPct}%`,
            width: `${Math.max(0.5, wMaxPct - wMinPct)}%`,
          }}
        />
        {/* Extremidade esquerda do bigode */}
        <div
          className="absolute top-1/2 h-2.5 w-[2px] -translate-y-1/2 bg-white/55"
          style={{ left: `${wMinPct}%` }}
        />
        {/* Extremidade direita do bigode */}
        <div
          className="absolute top-1/2 h-2.5 w-[2px] -translate-y-1/2 bg-white/55"
          style={{ left: `${wMaxPct}%` }}
        />

        {/* Caixa Q1 -> Q3 */}
        <div
          className="absolute top-1/2 h-4 -translate-y-1/2 rounded-sm border border-emerald-400/80 bg-emerald-500/30 transition group-hover:bg-emerald-400/40"
          style={{
            left: `${q1Pct}%`,
            width: `${Math.max(1.2, q3Pct - q1Pct)}%`,
          }}
        />

        {/* Traço vertical da Mediana */}
        <div
          className="absolute top-1/2 h-5 w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-300 shadow-[0_0_6px_rgba(252,211,77,0.75)]"
          style={{ left: `${medPct}%` }}
        />

        {/* Pontos isolados de Outliers */}
        {stat.outliers.map((outVal, oIdx) => (
          <span
            key={`${stat.jogadorId}-out-${oIdx}`}
            className="absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-rose-200 bg-rose-500"
            style={{ left: `${toPct(outVal)}%` }}
          />
        ))}
      </div>

      {/* Valor da Mediana à direita */}
      <span className="text-right font-mono text-[11px] font-bold text-amber-200">
        {formatMinutesLabel(stat.mediana)}
      </span>
    </button>
  );
}

export function DuracaoAnalyticsSection({
  partidasEdicao,
}: DuracaoAnalyticsSectionProps) {
  const [ignoreOutliers, setIgnoreOutliers] = useState(false);
  const [showBelowCutoffBoxplot, setShowBelowCutoffBoxplot] = useState(false);
  const [showBelowCutoffRidge, setShowBelowCutoffRidge] = useState(false);
  const [showRidgeInfo, setShowRidgeInfo] = useState(false);
  const [activeBoxplot, setActiveBoxplot] = useState<PlayerBoxplotStat | null>(
    null
  );

  const analytics = useMemo(
    () => computeDuracaoAnalytics(partidasEdicao, ignoreOutliers, 2.0),
    [partidasEdicao, ignoreOutliers]
  );

  // Ticks do eixo X do Boxplot (5 marcas uniformes)
  const boxplotTicks = useMemo(() => {
    const min = analytics.boxplotDomainMin;
    const max = analytics.boxplotDomainMax;
    const steps = 4;
    const stepVal = (max - min) / steps;
    return Array.from({ length: steps + 1 }, (_, i) =>
      Math.round(min + i * stepVal)
    );
  }, [analytics.boxplotDomainMin, analytics.boxplotDomainMax]);

  const ridgeChartData = useMemo(() => {
    const list = showBelowCutoffRidge
      ? [...analytics.ridgePrincipais, ...analytics.ridgeAbaixoCorte].sort(
          (a, b) => b.impactoMinutos - a.impactoMinutos
        )
      : analytics.ridgePrincipais;
    return list.map((r) => ({
      ...r,
      labelNome: `${r.nome} (${r.jogos})`,
    }));
  }, [
    analytics.ridgePrincipais,
    analytics.ridgeAbaixoCorte,
    showBelowCutoffRidge,
  ]);

  const ridgeChartHeight = Math.max(
    240,
    Math.min(560, ridgeChartData.length * 32 + 52)
  );

  return (
    <div className="space-y-6">
      {/* Card Principal: Tempo das Partidas & Média da Edição (AreaChart + Controle IQR) */}
      <div className="rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-6">
        <div className="mb-4 flex flex-col justify-between gap-3 lg:flex-row lg:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="flex items-center gap-2 text-lg font-extrabold text-white">
                <Clock className="h-5 w-5 text-emerald-400" />
                Tempo das Partidas &amp; Média da Edição
              </h3>
              {ignoreOutliers && analytics.totalPartidasComTempo > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                  <Filter className="h-3 w-3" />
                  {analytics.hiddenOutliersCount > 0
                    ? `${analytics.hiddenOutliersCount} partida${
                        analytics.hiddenOutliersCount === 1 ? "" : "s"
                      } atípica${
                        analytics.hiddenOutliersCount === 1 ? "" : "s"
                      } ocultada${
                        analytics.hiddenOutliersCount === 1 ? "" : "s"
                      }`
                    : "Nenhuma partida atípica (IQR)"}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-white/60">
              Curva ordenada da partida mais rápida até a mais demorada (1 a{" "}
              {analytics.totalPartidasAtivas || "N"}), escalável para edições
              com centenas de jogos.
            </p>
          </div>

          {/* Checkbox Global "Ignorar outliers" (IQR) */}
          {analytics.totalPartidasComTempo > 0 && (
            <div className="flex flex-col items-start gap-1.5 sm:items-end">
              <label
                className={`inline-flex cursor-pointer select-none items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                  ignoreOutliers
                    ? "border-amber-400/60 bg-amber-400/15 text-amber-100"
                    : "border-white/15 bg-black/50 text-white/85 hover:border-white/30"
                }`}
                title="Remove partidas fora do Intervalo Interquartil (Q1 − 1,5×IQR até Q3 + 1,5×IQR) em todos os gráficos de tempo"
              >
                <input
                  type="checkbox"
                  checked={ignoreOutliers}
                  onChange={(e) => setIgnoreOutliers(e.target.checked)}
                  className="h-4 w-4 rounded border-white/30 accent-amber-400"
                />
                <span>Ignorar outliers</span>
                <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-white/65">
                  IQR
                </span>
              </label>

              {analytics.iqrBounds && ignoreOutliers && (
                <p className="text-[10px] text-white/50">
                  Faixa aceita:{" "}
                  <strong className="text-white/75">
                    {formatMinutesLabel(analytics.iqrBounds.lowerFenceMinutos)}
                  </strong>{" "}
                  a{" "}
                  <strong className="text-white/75">
                    {formatMinutesLabel(analytics.iqrBounds.upperFenceMinutos)}
                  </strong>
                </p>
              )}
            </div>
          )}
        </div>

        {/* Pills de Resumo Dinâmico */}
        {analytics.mediaSegundos !== null && (
          <div className="mb-4 flex flex-wrap gap-2 text-[11px] font-bold">
            <span className="rounded-lg bg-amber-400/20 px-2.5 py-1 text-amber-300 ring-1 ring-amber-400/35">
              Média: {formatDuration(analytics.mediaSegundos)}
            </span>
            {analytics.medianaSegundos !== null && (
              <span className="rounded-lg bg-sky-500/20 px-2.5 py-1 text-sky-200 ring-1 ring-sky-400/30">
                Mediana: {formatDuration(analytics.medianaSegundos)}
              </span>
            )}
            {analytics.maisRapida && (
              <span className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-emerald-300">
                Mais rápida:{" "}
                {formatDuration(analytics.maisRapida.duracaoSegundos)}
              </span>
            )}
            {analytics.maisLonga && (
              <span className="rounded-lg bg-white/10 px-2.5 py-1 text-white/80">
                Mais longa:{" "}
                {formatDuration(analytics.maisLonga.duracaoSegundos)}
              </span>
            )}
            <span className="rounded-lg bg-white/5 px-2.5 py-1 text-white/60">
              {analytics.totalPartidasAtivas} partida
              {analytics.totalPartidasAtivas === 1 ? "" : "s"} analisada
              {analytics.totalPartidasAtivas === 1 ? "" : "s"}
            </span>
          </div>
        )}

        {analytics.sortedAreaRows.length === 0 ? (
          <div className="flex h-[240px] items-center justify-center rounded-xl border border-dashed border-white/15 bg-black/25 px-4 text-center text-xs text-white/55">
            Aguardando partidas finalizadas com cronômetro registrado nesta
            edição para exibir as estatísticas de duração.
          </div>
        ) : (
          <div className="h-[280px] w-full sm:h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={analytics.sortedAreaRows}
                margin={{ top: 16, right: 18, left: 4, bottom: 8 }}
              >
                <defs>
                  <linearGradient
                    id="duracaoAreaFill"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.08)"
                />
                <XAxis
                  dataKey="indice"
                  interval="preserveStartEnd"
                  minTickGap={24}
                  stroke="rgba(255,255,255,0.55)"
                  tick={{ fill: "rgba(255,255,255,0.75)", fontSize: 11 }}
                  tickFormatter={(v) => `#${v}`}
                />
                <YAxis
                  stroke="rgba(255,255,255,0.55)"
                  tick={{ fill: "rgba(255,255,255,0.75)", fontSize: 11 }}
                  tickFormatter={(v) => formatMinutesLabel(Number(v))}
                  width={60}
                />
                <Tooltip content={<AreaDuracaoTooltip />} />
                {analytics.mediaMinutos !== null && (
                  <ReferenceLine
                    y={analytics.mediaMinutos}
                    stroke="#F59E0B"
                    strokeWidth={2}
                    strokeDasharray="6 4"
                    label={{
                      value: `Média: ${formatMinutesLabel(
                        analytics.mediaMinutos
                      )}`,
                      position: "insideTopRight",
                      fill: "#FCD34D",
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="duracaoMinutos"
                  name="Duração"
                  stroke="#10B981"
                  strokeWidth={2.2}
                  fill="url(#duracaoAreaFill)"
                  dot={
                    analytics.sortedAreaRows.length <= 35
                      ? { r: 2.5, fill: "#10B981", strokeWidth: 0 }
                      : false
                  }
                  activeDot={{
                    r: 5,
                    fill: "#F59E0B",
                    stroke: "#000000",
                    strokeWidth: 1.5,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Grid 2 Colunas (Desktop) / Empilhado (Mobile): Card A (Boxplot) + Card B (Regressão Ridge) */}
      {analytics.totalPartidasAtivas > 0 && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          {/* Card A: Boxplot Horizontal por Jogador (Ordenado pela Mediana) */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-6">
            <div>
              <div className="mb-3">
                <h3 className="flex items-center gap-2 text-base font-extrabold text-white sm:text-lg">
                  <Activity className="h-5 w-5 text-amber-400" />
                  Distribuição de Tempo por Jogador (Boxplot)
                </h3>
                <p className="mt-0.5 text-xs text-white/60">
                  Ordenado da maior <strong>mediana</strong> para a menor.
                  Destaque para quem atingiu ≥ {analytics.minJogosCorte} jogo
                  {analytics.minJogosCorte === 1 ? "" : "s"} (15% ou mín. 3).
                </p>
              </div>

              {/* Legenda compacta dos elementos do boxplot */}
              <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-[10px] text-white/70">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-3 w-4 rounded-sm border border-emerald-400/80 bg-emerald-500/30" />
                  Q1–Q3 (50% central)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-3.5 w-[3px] rounded-full bg-amber-300" />
                  Mediana
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-[2px] w-4 bg-white/55" />
                  Bigodes (mín–máx)
                </span>
                {!ignoreOutliers && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="inline-block h-2 w-2 rounded-full border border-rose-200 bg-rose-500" />
                    Outliers
                  </span>
                )}
              </div>

              {/* Tooltip interativo fixo/reativo ao passar o mouse ou tocar */}
              <div className="mb-3 min-h-[58px] rounded-xl border border-white/10 bg-black/55 px-3.5 py-2.5 text-xs">
                {activeBoxplot ? (
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-amber-300">
                        {activeBoxplot.nome}
                      </span>
                      <span className="text-[11px] text-white/60">
                        {activeBoxplot.jogos}{" "}
                        {activeBoxplot.jogos === 1 ? "partida" : "partidas"}
                        {activeBoxplot.outliers.length > 0 &&
                          ` · ${activeBoxplot.outliers.length} outlier${
                            activeBoxplot.outliers.length === 1 ? "" : "s"
                          }`}
                      </span>
                    </div>
                    <div className="mt-1.5 grid grid-cols-3 gap-x-2 gap-y-1 text-[11px] sm:grid-cols-6">
                      <div>
                        <span className="block text-[9px] uppercase text-white/45">
                          Mín
                        </span>
                        <span className="font-mono font-semibold text-white/85">
                          {formatMinutesLabel(activeBoxplot.min)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[9px] uppercase text-white/45">
                          Q1
                        </span>
                        <span className="font-mono font-semibold text-emerald-200">
                          {formatMinutesLabel(activeBoxplot.q1)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[9px] uppercase text-amber-300/80">
                          Mediana
                        </span>
                        <span className="font-mono font-extrabold text-amber-300">
                          {formatMinutesLabel(activeBoxplot.mediana)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[9px] uppercase text-white/45">
                          Média
                        </span>
                        <span className="font-mono font-semibold text-sky-200">
                          {formatMinutesLabel(activeBoxplot.media)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[9px] uppercase text-white/45">
                          Q3
                        </span>
                        <span className="font-mono font-semibold text-emerald-200">
                          {formatMinutesLabel(activeBoxplot.q3)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[9px] uppercase text-white/45">
                          Máx
                        </span>
                        <span className="font-mono font-semibold text-white/85">
                          {formatMinutesLabel(activeBoxplot.max)}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="flex h-full items-center gap-2 text-[11px] text-white/50">
                    <Info className="h-3.5 w-3.5 shrink-0 text-amber-400/75" />
                    Passe o mouse ou toque em qualquer jogador abaixo para ver
                    Mínimo, Q1, Mediana, Média, Q3 e Máximo.
                  </p>
                )}
              </div>

              {analytics.boxplotsPrincipais.length === 0 &&
              analytics.boxplotsAbaixoCorte.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/15 bg-black/25 px-4 py-10 text-center text-xs text-white/55">
                  Sem dados suficientes de jogadores com partidas cronometradas.
                </div>
              ) : (
                <div>
                  {/* Cabeçalho da escala X */}
                  <div className="mb-1 grid grid-cols-[118px_1fr_54px] items-center gap-2 px-2 text-[10px] font-mono text-white/45 sm:grid-cols-[148px_1fr_60px]">
                    <span>Jogador (jogos)</span>
                    <div className="flex items-center justify-between">
                      {boxplotTicks.map((tick, tIdx) => (
                        <span key={tIdx}>{formatMinutesLabel(tick)}</span>
                      ))}
                    </div>
                    <span className="text-right text-amber-300/80">Med.</span>
                  </div>

                  {/* Linhas do ranking principal */}
                  <div className="space-y-0.5">
                    {analytics.boxplotsPrincipais.length > 0 ? (
                      analytics.boxplotsPrincipais.map((stat) => (
                        <BoxplotRow
                          key={stat.jogadorId}
                          stat={stat}
                          domainMin={analytics.boxplotDomainMin}
                          domainMax={analytics.boxplotDomainMax}
                          mediaEdicaoMinutos={analytics.mediaMinutos}
                          isActive={activeBoxplot?.jogadorId === stat.jogadorId}
                          onActivate={setActiveBoxplot}
                          onDeactivate={() => setActiveBoxplot(null)}
                        />
                      ))
                    ) : (
                      <p className="py-4 text-center text-xs text-white/50">
                        Nenhum jogador atingiu o corte mínimo de{" "}
                        {analytics.minJogosCorte} jogos com cronômetro ainda.
                      </p>
                    )}
                  </div>

                  {/* Seção recolhível para jogadores abaixo do corte */}
                  {analytics.boxplotsAbaixoCorte.length > 0 && (
                    <div className="mt-3 border-t border-white/10 pt-2.5">
                      <button
                        type="button"
                        onClick={() => setShowBelowCutoffBoxplot((v) => !v)}
                        className="flex w-full items-center justify-between rounded-lg bg-white/[0.04] px-3 py-2 text-[11px] font-semibold text-white/70 transition hover:bg-white/10 hover:text-white"
                      >
                        <span>
                          Abaixo do corte (&lt; {analytics.minJogosCorte} jogos)
                          — {analytics.boxplotsAbaixoCorte.length} jogador
                          {analytics.boxplotsAbaixoCorte.length === 1
                            ? ""
                            : "es"}
                        </span>
                        {showBelowCutoffBoxplot ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </button>

                      {showBelowCutoffBoxplot && (
                        <div className="mt-1.5 space-y-0.5">
                          {analytics.boxplotsAbaixoCorte.map((stat) => (
                            <BoxplotRow
                              key={stat.jogadorId}
                              stat={stat}
                              domainMin={analytics.boxplotDomainMin}
                              domainMax={analytics.boxplotDomainMax}
                              mediaEdicaoMinutos={analytics.mediaMinutos}
                              attenuated
                              isActive={
                                activeBoxplot?.jogadorId === stat.jogadorId
                              }
                              onActivate={setActiveBoxplot}
                              onDeactivate={() => setActiveBoxplot(null)}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Card B: Impacto Individual Isolado — Regressão Ridge (Efeito 3x3) */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-6">
            <div>
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="flex items-center gap-2 text-base font-extrabold text-white sm:text-lg">
                      <SlidersHorizontal className="h-5 w-5 text-orange-400" />
                      Impacto Individual Isolado (Regressão Ridge)
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowRidgeInfo((v) => !v)}
                      aria-expanded={showRidgeInfo}
                      aria-label="Como funciona a Regressão Ridge"
                      title="Entenda como esse cálculo funciona"
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full border transition ${
                        showRidgeInfo
                          ? "border-amber-400 bg-amber-400/20 text-amber-200"
                          : "border-white/20 bg-white/5 text-white/65 hover:border-amber-400/60 hover:bg-amber-400/15 hover:text-amber-200"
                      }`}
                    >
                      <Info className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-0.5 text-xs text-white/60">
                    Quantos minutos cada jogador adiciona ou reduz na partida,
                    descontando os outros 5 participantes da mesa (
                    <span className="font-mono">λ = {analytics.ridgeLambda}</span>
                    ).
                  </p>
                </div>
              </div>

              {showRidgeInfo && (
                <div className="mb-3 rounded-xl border border-amber-400/35 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-white/85">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-extrabold text-amber-300">
                      Como funciona a Regressão Ridge?
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowRidgeInfo(false)}
                      aria-label="Fechar explicação"
                      className="rounded-lg p-1 text-white/55 transition hover:bg-white/10 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="space-y-2 text-[11px] text-white/80">
                    <p>
                      <strong className="text-white">O problema da média simples:</strong>{" "}
                      na Canastra jogam 6 pessoas por partida. Se alguém joga
                      frequentemente na mesma mesa que um jogador muito rápido ou
                      muito demorado, a média comum mistura o ritmo de todo mundo.
                    </p>
                    <p>
                      <strong className="text-white">Isolando o efeito individual:</strong>{" "}
                      o modelo cruza todas as combinações de mesas da edição ao
                      mesmo tempo para estimar quantos minutos a presença de cada
                      jogador <em>adiciona</em> ou <em>reduz</em> em relação à
                      média da edição, descontando os outros 5 participantes.
                    </p>
                    <p>
                      <strong className="text-white">
                        Por que <span className="font-mono">λ = {analytics.ridgeLambda}</span>?
                      </strong>{" "}
                      É uma penalização suave que evita distorções em quem jogou
                      poucas partidas — mantendo o impacto próximo de{" "}
                      <span className="font-mono">0 min</span> até existir uma
                      amostra consistente de jogos.
                    </p>
                    <p className="border-t border-white/10 pt-1.5 text-white/70">
                      <strong className="text-orange-300">+min (laranja):</strong>{" "}
                      tende a alongar a partida ·{" "}
                      <strong className="text-emerald-300">−min (verde):</strong>{" "}
                      tende a acelerar a partida ·{" "}
                      <strong className="text-white">0 min:</strong> efeito neutro.
                    </p>
                  </div>
                </div>
              )}

              {/* Legenda divergente */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-[10px] text-white/75">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-3.5 rounded-sm bg-emerald-400" />
                  Esquerda (&#8722; min): acelera o jogo
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-3.5 rounded-sm bg-orange-400" />
                  Direita (+ min): alonga o jogo
                </span>
              </div>

              {analytics.totalPartidasAtivas < 2 ||
              ridgeChartData.length === 0 ? (
                <div className="flex h-[260px] items-center justify-center rounded-xl border border-dashed border-white/15 bg-black/25 px-4 text-center text-xs text-white/55">
                  {analytics.totalPartidasAtivas < 2
                    ? "São necessárias pelo menos 2 partidas cronometradas para calcular a Regressão Ridge 3×3."
                    : `Nenhum jogador atingiu o corte mínimo de ${analytics.minJogosCorte} jogos com cronômetro ainda.`}
                </div>
              ) : (
                <div style={{ height: ridgeChartHeight }} className="w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={ridgeChartData}
                      layout="vertical"
                      margin={{ top: 6, right: 22, left: 6, bottom: 6 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        horizontal={false}
                        stroke="rgba(255,255,255,0.08)"
                      />
                      <XAxis
                        type="number"
                        domain={[-analytics.ridgeMaxAbs, analytics.ridgeMaxAbs]}
                        stroke="rgba(255,255,255,0.55)"
                        tick={{ fill: "rgba(255,255,255,0.75)", fontSize: 11 }}
                        tickFormatter={(v) => {
                          const num = Number(v);
                          if (num === 0) return "0";
                          return `${num > 0 ? "+" : ""}${num}m`;
                        }}
                      />
                      <YAxis
                        type="category"
                        dataKey="labelNome"
                        width={126}
                        stroke="rgba(255,255,255,0.55)"
                        tick={{ fill: "rgba(255,255,255,0.85)", fontSize: 11 }}
                      />
                      <ReferenceLine
                        x={0}
                        stroke="rgba(255,255,255,0.45)"
                        strokeWidth={1.5}
                      />
                      <Tooltip
                        cursor={{ fill: "rgba(255,255,255,0.05)" }}
                        content={
                          <RidgeImpactTooltip
                            mediaEdicaoMinutos={analytics.mediaMinutos}
                          />
                        }
                      />
                      <Bar
                        dataKey="impactoMinutos"
                        name="Impacto (min)"
                        barSize={18}
                        radius={4}
                      >
                        {ridgeChartData.map((entry) => (
                          <Cell
                            key={entry.jogadorId}
                            fill={
                              entry.impactoMinutos > 0
                                ? "#F97316"
                                : entry.impactoMinutos < 0
                                ? "#10B981"
                                : "#94A3B8"
                            }
                            fillOpacity={entry.elegivel ? 0.92 : 0.42}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              {analytics.ridgeAbaixoCorte.length > 0 &&
                analytics.totalPartidasAtivas >= 2 && (
                  <div className="mt-3 border-t border-white/10 pt-2.5">
                    <button
                      type="button"
                      onClick={() => setShowBelowCutoffRidge((v) => !v)}
                      className="flex w-full items-center justify-between rounded-lg bg-white/[0.04] px-3 py-2 text-[11px] font-semibold text-white/70 transition hover:bg-white/10 hover:text-white"
                    >
                      <span>
                        {showBelowCutoffRidge
                          ? "Ocultar jogadores abaixo do corte"
                          : `Incluir ${analytics.ridgeAbaixoCorte.length} jogador${
                              analytics.ridgeAbaixoCorte.length === 1
                                ? ""
                                : "es"
                            } abaixo do corte (< ${
                              analytics.minJogosCorte
                            } jogos)`}
                      </span>
                      {showBelowCutoffRidge ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                )}
            </div>

            {analytics.totalPartidasAtivas > 0 &&
              analytics.totalPartidasAtivas < 6 && (
                <p className="mt-3 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-[10px] text-white/55">
                  Com poucas partidas registradas ({analytics.totalPartidasAtivas}
                  ), a penalização Ridge (λ = {analytics.ridgeLambda}) mantém os
                  efeitos conservadores e vai ganhando precisão conforme mais
                  jogos forem concluídos.
                </p>
              )}
          </div>
        </div>
      )}
    </div>
  );
}

