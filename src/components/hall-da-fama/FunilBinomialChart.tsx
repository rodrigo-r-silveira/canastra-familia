"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Calendar,
  ExternalLink,
  Filter,
  Info,
  RotateCcw,
  User,
} from "lucide-react";
import type { HallEdicao, HallPlayerSummary } from "@/lib/analytics/hallDaFama";
import {
  binomialBounds95,
  computeFunilBinomialData,
  type FunilBinomialPoint,
  type FunilEixoXMode,
} from "@/lib/analytics/funilBinomial";
import { formatPercent } from "@/lib/utils/format";

interface FunilBinomialChartProps {
  edicoes: HallEdicao[];
  jogadores: HallPlayerSummary[];
  onSelectPlayer?: (jogadorId: string) => void;
}

const SVG_W = 880;
const SVG_H = 415;
const PAD_L = 56;
const PAD_R = 26;
const PAD_T = 26;
const PAD_B = 46;
const PLOT_W = SVG_W - PAD_L - PAD_R;
const PLOT_H = SVG_H - PAD_T - PAD_B;

function shortName(nome: string): string {
  const parts = nome.trim().split(/\s+/);
  const first = parts[0] ?? nome;
  const secondInitial = parts[1]?.[0];
  if (!secondInitial) return first;
  return `${first} ${secondInitial}.`;
}

export function FunilBinomialChart({
  edicoes,
  jogadores,
  onSelectPlayer,
}: FunilBinomialChartProps) {
  const [edicaoId, setEdicaoId] = useState<string>("all");
  const [jogadorId, setJogadorId] = useState<string>("all");
  const [eixoX, setEixoX] = useState<FunilEixoXMode>("jogos");
  const [isolarJogador, setIsolarJogador] = useState<boolean>(false);
  const [apenasForaCurva, setApenasForaCurva] = useState<boolean>(false);
  const [activePointKey, setActivePointKey] = useState<string | null>(null);

  const dataset = useMemo(
    () => computeFunilBinomialData(edicoes, jogadores),
    [edicoes, jogadores]
  );

  // Garante que o filtro selecionado continua válido caso o período global mude
  const effectiveEdicaoId = useMemo(() => {
    if (edicaoId === "all") return "all";
    return dataset.edicoesComJogos.some((e) => e.id === edicaoId)
      ? edicaoId
      : "all";
  }, [edicaoId, dataset.edicoesComJogos]);

  const effectiveJogadorId = useMemo(() => {
    if (jogadorId === "all") return "all";
    return dataset.jogadoresDisponiveis.some((j) => j.id === jogadorId)
      ? jogadorId
      : "all";
  }, [jogadorId, dataset.jogadoresDisponiveis]);

  const selectedEdicaoInfo = useMemo(
    () =>
      effectiveEdicaoId === "all"
        ? null
        : dataset.edicoesComJogos.find((e) => e.id === effectiveEdicaoId) ??
          null,
    [effectiveEdicaoId, dataset.edicoesComJogos]
  );

  // Pontos filtrados por edição (e opcionalmente isolados por jogador / fora da curva)
  const pointsByEdicao = useMemo(() => {
    return dataset.points.filter((p) => {
      if (effectiveEdicaoId !== "all" && p.campeonato_id !== effectiveEdicaoId) {
        return false;
      }
      return true;
    });
  }, [dataset.points, effectiveEdicaoId]);

  const visiblePoints = useMemo(() => {
    return pointsByEdicao.filter((p) => {
      if (
        effectiveJogadorId !== "all" &&
        isolarJogador &&
        p.jogador_id !== effectiveJogadorId
      ) {
        return false;
      }
      if (apenasForaCurva && p.statusDistribuicao === "dentro_normal") {
        return false;
      }
      return true;
    });
  }, [pointsByEdicao, effectiveJogadorId, isolarJogador, apenasForaCurva]);

  // Pontos focados para estatísticas de resumo (respeitando filtro de pessoa e edição)
  const statsPoints = useMemo(() => {
    return pointsByEdicao.filter((p) => {
      if (effectiveJogadorId !== "all" && p.jogador_id !== effectiveJogadorId) {
        return false;
      }
      return true;
    });
  }, [pointsByEdicao, effectiveJogadorId]);

  // Referência de N para calcular linhas de 15% e 20% e o cone no modo percentual
  const refN = selectedEdicaoInfo
    ? selectedEdicaoInfo.totalPartidas
    : dataset.mediaPartidasEdicoes;

  const cota15Val =
    eixoX === "percentual"
      ? 15
      : selectedEdicaoInfo
      ? selectedEdicaoInfo.corte15
      : Math.max(1, Math.floor(refN * 0.15));

  const cota20Val =
    eixoX === "percentual"
      ? 20
      : selectedEdicaoInfo
      ? selectedEdicaoInfo.corte20
      : Math.max(1, Math.floor(refN * 0.2));

  // Média dinâmica de jogos e participação (%) sobre os pontos do filtro atual
  const { mediaJogos, mediaParticipacaoPct } = useMemo(() => {
    if (statsPoints.length === 0) {
      return { mediaJogos: null, mediaParticipacaoPct: null };
    }
    const somaJogos = statsPoints.reduce((acc, p) => acc + p.jogos, 0);
    const somaPct = statsPoints.reduce((acc, p) => acc + p.participacaoPct, 0);
    return {
      mediaJogos: Number((somaJogos / statsPoints.length).toFixed(1)),
      mediaParticipacaoPct: Number((somaPct / statsPoints.length).toFixed(1)),
    };
  }, [statsPoints]);

  const mediaXVal =
    eixoX === "percentual" ? mediaParticipacaoPct : mediaJogos;

  // Domínio dinâmico do eixo X
  const maxX = useMemo(() => {
    if (eixoX === "percentual") {
      const maxPct = visiblePoints.reduce(
        (m, p) => Math.max(m, p.participacaoPct),
        60
      );
      return Math.min(100, Math.max(60, Math.ceil(maxPct / 10) * 10));
    }
    const maxJ = visiblePoints.reduce((m, p) => Math.max(m, p.jogos), 40);
    const base = Math.max(maxJ, cota20Val + 15, 40);
    return Math.ceil(base / 20) * 20;
  }, [eixoX, visiblePoints, cota20Val]);

  const toX = (val: number) =>
    PAD_L + (Math.max(0, Math.min(maxX, val)) / maxX) * PLOT_W;
  const toY = (pct: number) =>
    PAD_T + ((100 - Math.max(0, Math.min(100, pct))) / 100) * PLOT_H;

  // Polígono da faixa normal (IC 95% binomial)
  const conePaths = useMemo(() => {
    const upperCoords: string[] = [];
    const lowerCoords: string[] = [];
    const steps = 90;
    const minVal = eixoX === "percentual" ? Math.max(1, (1 / refN) * 100) : 1;

    for (let i = 0; i <= steps; i++) {
      const xVal = minVal + (i / steps) * (maxX - minVal);
      const vEq =
        eixoX === "percentual" ? Math.max(1, (xVal / 100) * refN) : xVal;
      const { upper95, lower95 } = binomialBounds95(vEq);
      const sx = toX(xVal).toFixed(1);
      upperCoords.push(`${sx},${toY(upper95).toFixed(1)}`);
      lowerCoords.unshift(`${sx},${toY(lower95).toFixed(1)}`);
    }

    return {
      polygon: `M ${upperCoords.join(" L ")} L ${lowerCoords.join(" L ")} Z`,
      upperLine: `M ${upperCoords.join(" L ")}`,
      lowerLine: `M ${[...lowerCoords].reverse().join(" L ")}`,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maxX, eixoX, refN]);

  // Ticks limpos do eixo X
  const xTicks = useMemo(() => {
    const count = 6;
    const step = Math.max(1, Math.round(maxX / count / 5) * 5);
    const ticks: number[] = [];
    for (let v = 0; v <= maxX; v += step) {
      ticks.push(v);
    }
    if (ticks[ticks.length - 1] !== maxX) ticks.push(maxX);
    return ticks;
  }, [maxX]);

  // Outliers destacados para resumo clicável
  const outliersList = useMemo(() => {
    return statsPoints
      .filter((p) => p.statusDistribuicao !== "dentro_normal")
      .sort((a, b) => Math.abs(b.zScore) - Math.abs(a.zScore));
  }, [statsPoints]);

  const activePoint: FunilBinomialPoint | null = useMemo(() => {
    if (!activePointKey) return null;
    return dataset.points.find((p) => p.key === activePointKey) ?? null;
  }, [activePointKey, dataset.points]);

  // Ordena pontos para desenhar destaques e outliers por cima (z-index SVG)
  const orderedPoints = useMemo(() => {
    return [...visiblePoints].sort((a, b) => {
      const score = (p: FunilBinomialPoint) => {
        if (p.key === activePointKey) return 5;
        if (effectiveJogadorId !== "all" && p.jogador_id === effectiveJogadorId)
          return 4;
        if (p.statusDistribuicao !== "dentro_normal") return 3;
        if (p.faixaCota === "entre_15_20") return 2;
        return 1;
      };
      return score(a) - score(b);
    });
  }, [visiblePoints, activePointKey, effectiveJogadorId]);

  // Seleciona quais pontos ganham rótulo direto no gráfico sem poluir
  const labeledKeys = useMemo(() => {
    const keys = new Set<string>();
    if (effectiveJogadorId !== "all") {
      // Quando filtra por 1 pessoa, rotula o ano em todos os pontos dela
      visiblePoints
        .filter((p) => p.jogador_id === effectiveJogadorId)
        .forEach((p) => keys.add(p.key));
      return keys;
    }
    // Caso geral: rotula todos os outliers fora do cone de 95% (até 12 mais extremos)
    outliersList.slice(0, 12).forEach((p) => keys.add(p.key));
    return keys;
  }, [effectiveJogadorId, visiblePoints, outliersList]);

  const countAcima = statsPoints.filter(
    (p) => p.statusDistribuicao === "acima_normal"
  ).length;
  const countAbaixo = statsPoints.filter(
    (p) => p.statusDistribuicao === "abaixo_normal"
  ).length;
  const countFaixa1520 = statsPoints.filter(
    (p) => p.faixaCota === "entre_15_20"
  ).length;

  const hasCustomFilters =
    effectiveEdicaoId !== "all" ||
    effectiveJogadorId !== "all" ||
    apenasForaCurva ||
    isolarJogador;

  if (dataset.points.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/15 bg-black/30 p-8 text-center text-xs text-white/55">
        Sem edições com contagem de jogos disponíveis para montar o Funil
        Binomial neste período.
      </div>
    );
  }

  const x15 = toX(cota15Val);
  const x20 = toX(cota20Val);
  const xMedia = mediaXVal !== null ? toX(mediaXVal) : null;
  const mediaLabelText =
    mediaXVal !== null
      ? eixoX === "percentual"
        ? `Média: ${mediaXVal.toFixed(1).replace(".", ",")}%`
        : `Média: ${mediaXVal.toFixed(1).replace(".", ",")}j`
      : null;

  return (
    <div className="rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-6">
      {/* Cabeçalho */}
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-start">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-white">
            <Activity className="h-5 w-5 text-amber-400" />
            Funil Binomial: Desempenho × Volume de Jogos
          </h3>
          <p className="mt-0.5 text-xs text-white/65">
            A faixa sombreada mostra onde <strong>95% dos resultados</strong>{" "}
            caem naturalmente no 3×3. Pontos fora da curva destacam desempenhos
            extremos — ou distorções causadas por poucos jogos.
          </p>
        </div>

        {/* Toggle Eixo X */}
        <div className="inline-flex shrink-0 self-start rounded-xl border border-white/15 bg-black/50 p-1 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setEixoX("jogos")}
            className={`rounded-lg px-3 py-1.5 transition ${
              eixoX === "jogos"
                ? "bg-amber-400 text-black shadow"
                : "text-white/65 hover:text-white"
            }`}
          >
            Eixo X: Jogos
          </button>
          <button
            type="button"
            onClick={() => setEixoX("percentual")}
            className={`rounded-lg px-3 py-1.5 transition ${
              eixoX === "percentual"
                ? "bg-emerald-400 text-black shadow"
                : "text-white/65 hover:text-white"
            }`}
          >
            Eixo X: % da Edição
          </button>
        </div>
      </div>

      {/* Barra de Filtros: Edição, Pessoa e Toggles rápidos */}
      <div className="mt-4 flex flex-wrap items-center gap-2.5 rounded-xl border border-white/10 bg-brand-dark/80 p-3">
        <div className="relative min-w-[190px] flex-1 sm:flex-none">
          <Calendar className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-amber-300" />
          <select
            value={effectiveEdicaoId}
            onChange={(e) => {
              setEdicaoId(e.target.value);
              setActivePointKey(null);
            }}
            aria-label="Filtrar funil binomial por edição"
            className="w-full rounded-lg border border-white/15 bg-black/60 py-2 pl-8 pr-3 text-xs font-semibold text-white focus:border-amber-400 focus:outline-none"
          >
            <option value="all">
              Todas as edições ({dataset.edicoesComJogos.length})
            </option>
            {dataset.edicoesComJogos.map((ed) => (
              <option key={ed.id} value={ed.id}>
                {ed.ano} — {ed.totalPartidas} jogos (15%={ed.corte15}j · 20%=
                {ed.corte20}j)
              </option>
            ))}
          </select>
        </div>

        <div className="relative min-w-[190px] flex-1 sm:flex-none">
          <User className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-emerald-300" />
          <select
            value={effectiveJogadorId}
            onChange={(e) => {
              setJogadorId(e.target.value);
              setActivePointKey(null);
            }}
            aria-label="Filtrar funil binomial por jogador"
            className="w-full rounded-lg border border-white/15 bg-black/60 py-2 pl-8 pr-3 text-xs font-semibold text-white focus:border-emerald-400 focus:outline-none"
          >
            <option value="all">
              Todos os jogadores ({dataset.jogadoresDisponiveis.length})
            </option>
            {dataset.jogadoresDisponiveis.map((j) => (
              <option key={j.id} value={j.id}>
                {j.status === "LENDA" ? `★ ${j.nome}` : j.nome}
              </option>
            ))}
          </select>
        </div>

        {effectiveJogadorId !== "all" && (
          <button
            type="button"
            onClick={() => setIsolarJogador((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition ${
              isolarJogador
                ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                : "border-white/15 bg-black/40 text-white/70 hover:text-white"
            }`}
          >
            <Filter className="h-3.5 w-3.5" />
            {isolarJogador ? "Mostrando só este jogador" : "Isolar jogador"}
          </button>
        )}

        <button
          type="button"
          onClick={() => setApenasForaCurva((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition ${
            apenasForaCurva
              ? "border-rose-400/60 bg-rose-500/20 text-rose-200"
              : "border-white/15 bg-black/40 text-white/70 hover:text-white"
          }`}
        >
          <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
          Só fora da curva ({countAcima + countAbaixo})
        </button>

        {hasCustomFilters && (
          <button
            type="button"
            onClick={() => {
              setEdicaoId("all");
              setJogadorId("all");
              setIsolarJogador(false);
              setApenasForaCurva(false);
              setActivePointKey(null);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-2 text-xs font-semibold text-white/75 transition hover:bg-white/10 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Limpar
          </button>
        )}
      </div>

      {/* Painel de inspeção do ponto selecionado/hovered */}
      <div className="mt-3 min-h-[58px] rounded-xl border border-white/10 bg-brand-dark/90 px-4 py-2.5 text-xs">
        {activePoint ? (
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-extrabold text-white">
                {activePoint.status === "LENDA" ? "★ " : ""}
                {activePoint.nome}
              </span>
              <span className="rounded bg-amber-400/20 px-1.5 py-0.5 font-mono font-bold text-amber-300">
                {activePoint.ano}
              </span>
              {activePoint.statusDistribuicao === "acima_normal" && (
                <span className="rounded-full bg-rose-500/25 px-2 py-0.5 text-[11px] font-bold text-rose-200 ring-1 ring-rose-400/40">
                  Fora da curva ↑ (z = +{activePoint.zScore})
                </span>
              )}
              {activePoint.statusDistribuicao === "abaixo_normal" && (
                <span className="rounded-full bg-sky-500/25 px-2 py-0.5 text-[11px] font-bold text-sky-200 ring-1 ring-sky-400/40">
                  Fora da curva ↓ (z = {activePoint.zScore})
                </span>
              )}
              {activePoint.statusDistribuicao === "dentro_normal" && (
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-200">
                  Dentro da faixa normal 95%
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-white/85">
              <span>
                Jogos:{" "}
                <strong className="text-white">
                  {activePoint.jogos}/{activePoint.totalPartidasEdicao}
                </strong>{" "}
                <span className="text-white/60">
                  ({activePoint.participacaoPct}%)
                </span>
              </span>
              <span>
                Placar:{" "}
                <strong>
                  {activePoint.vitorias}V · {activePoint.derrotas}D
                </strong>
              </span>
              <span>
                Aproveit.:{" "}
                <strong className="text-emerald-300">
                  {formatPercent(activePoint.aproveitamento)}
                </strong>
              </span>
              <span className="text-white/60">
                Esperado ({activePoint.jogos}j): {activePoint.lower95}%–
                {activePoint.upper95}%
              </span>
              {onSelectPlayer && (
                <button
                  type="button"
                  onClick={() => onSelectPlayer(activePoint.jogador_id)}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 font-bold text-amber-300 transition hover:bg-white/20"
                >
                  Ficha <ExternalLink className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 text-white/55">
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                Passe o mouse ou toque em qualquer ponto para inspecionar a
                temporada. Clique no ponto para abrir a ficha do jogador.
              </span>
            </div>
            <span className="font-mono text-[11px] text-white/70">
              {selectedEdicaoInfo
                ? `Edição ${selectedEdicaoInfo.ano} · N=${selectedEdicaoInfo.totalPartidas} · Cota 15%=${selectedEdicaoInfo.corte15}j · Cota 20%=${selectedEdicaoInfo.corte20}j`
                : eixoX === "jogos"
                ? `Linhas 15% (~${cota15Val}j) e 20% (~${cota20Val}j) calculadas sobre N médio (${refN} jogos)`
                : `Linhas exatas em 15% e 20% · Cone calibrado p/ N médio (${refN} jogos)`}
            </span>
          </div>
        )}
      </div>

      {/* Gráfico SVG Interativo */}
      <div className="mt-4 overflow-x-auto">
        <div className="min-w-[640px]">
          <svg
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            className="h-auto w-full select-none"
            role="img"
            aria-label="Gráfico de Funil Binomial de aproveitamento por volume de jogos"
          >
            <defs>
              <linearGradient
                id="binomialConeGrad"
                x1="0"
                y1="0"
                x2="1"
                y2="0"
              >
                <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.24" />
                <stop offset="55%" stopColor="#10B981" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#10B981" stopOpacity="0.10" />
              </linearGradient>
            </defs>

            {/* Fundo do plot */}
            <rect
              x={PAD_L}
              y={PAD_T}
              width={PLOT_W}
              height={PLOT_H}
              rx={8}
              fill="rgba(0,0,0,0.28)"
              stroke="rgba(255,255,255,0.08)"
            />

            {/* Faixa vermelha sutil: abaixo de 15% */}
            <rect
              x={PAD_L}
              y={PAD_T}
              width={Math.max(0, x15 - PAD_L)}
              height={PLOT_H}
              fill="#EF4444"
              fillOpacity="0.09"
            />

            {/* Faixa âmbar sutil: zona cinzenta 15% a 20% */}
            <rect
              x={x15}
              y={PAD_T}
              width={Math.max(0, x20 - x15)}
              height={PLOT_H}
              fill="#F59E0B"
              fillOpacity="0.09"
            />

            {/* Grade Horizontal (0%..100%) */}
            {[0, 20, 40, 50, 60, 80, 100].map((pct) => {
              const py = toY(pct);
              const isMid = pct === 50;
              return (
                <g key={`y-${pct}`}>
                  <line
                    x1={PAD_L}
                    y1={py}
                    x2={SVG_W - PAD_R}
                    y2={py}
                    stroke={
                      isMid
                        ? "rgba(255,255,255,0.42)"
                        : "rgba(255,255,255,0.08)"
                    }
                    strokeWidth={isMid ? 1.4 : 0.8}
                    strokeDasharray={isMid ? "6,5" : "3,4"}
                  />
                  <text
                    x={PAD_L - 8}
                    y={py + 4}
                    fill={isMid ? "#FCD34D" : "rgba(255,255,255,0.65)"}
                    fontSize={11}
                    fontWeight={isMid ? 700 : 500}
                    textAnchor="end"
                  >
                    {pct}%
                  </text>
                </g>
              );
            })}

            {/* Grade Vertical (Ticks X) */}
            {xTicks.map((val) => {
              const px = toX(val);
              return (
                <g key={`x-${val}`}>
                  <line
                    x1={px}
                    y1={PAD_T}
                    x2={px}
                    y2={SVG_H - PAD_B}
                    stroke="rgba(255,255,255,0.07)"
                    strokeWidth={0.8}
                    strokeDasharray="3,4"
                  />
                  <text
                    x={px}
                    y={SVG_H - PAD_B + 17}
                    fill="rgba(255,255,255,0.68)"
                    fontSize={11}
                    textAnchor="middle"
                  >
                    {eixoX === "percentual" ? `${val}%` : `${val}j`}
                  </text>
                </g>
              );
            })}

            {/* Cone Binomial 95% */}
            <path d={conePaths.polygon} fill="url(#binomialConeGrad)" />
            <path
              d={conePaths.upperLine}
              fill="none"
              stroke="#FBBF24"
              strokeWidth={1.35}
              strokeOpacity={0.75}
            />
            <path
              d={conePaths.lowerLine}
              fill="none"
              stroke="#FBBF24"
              strokeWidth={1.35}
              strokeOpacity={0.75}
            />

            {/* Rótulo discreto dentro do cone */}
            <text
              x={toX(maxX * 0.72)}
              y={toY(43)}
              fill="#FDE68A"
              fontSize={11}
              fontWeight={600}
              opacity={0.75}
              textAnchor="middle"
            >
              Faixa normal esperada (95% binomial)
            </text>

            {/* Linha Vertical — Cota Mínima 15% */}
            <g>
              <line
                x1={x15}
                y1={PAD_T}
                x2={x15}
                y2={SVG_H - PAD_B}
                stroke="#F59E0B"
                strokeWidth={2}
                strokeDasharray="5,4"
              />
              <rect
                x={Math.max(PAD_L + 2, x15 - 38)}
                y={PAD_T + 5}
                width={76}
                height={18}
                rx={5}
                fill="#78350F"
                stroke="#F59E0B"
                strokeWidth={1}
              />
              <text
                x={Math.max(PAD_L + 40, x15)}
                y={PAD_T + 17.5}
                fill="#FEF3C7"
                fontSize={10}
                fontWeight={800}
                textAnchor="middle"
              >
                {eixoX === "percentual"
                  ? "Cota 15%"
                  : selectedEdicaoInfo
                  ? `15% (${cota15Val}j)`
                  : `15% (~${cota15Val}j)`}
              </text>
            </g>

            {/* Linha Vertical — Cota Mínima 20% */}
            <g>
              <line
                x1={x20}
                y1={PAD_T}
                x2={x20}
                y2={SVG_H - PAD_B}
                stroke="#10B981"
                strokeWidth={2}
                strokeDasharray="5,4"
              />
              <rect
                x={Math.min(SVG_W - PAD_R - 78, Math.max(x15 + 42, x20 - 38))}
                y={PAD_T + 27}
                width={76}
                height={18}
                rx={5}
                fill="#064E3B"
                stroke="#10B981"
                strokeWidth={1}
              />
              <text
                x={
                  Math.min(SVG_W - PAD_R - 78, Math.max(x15 + 42, x20 - 38)) +
                  38
                }
                y={PAD_T + 39.5}
                fill="#D1FAE5"
                fontSize={10}
                fontWeight={800}
                textAnchor="middle"
              >
                {eixoX === "percentual"
                  ? "Cota 20%"
                  : selectedEdicaoInfo
                  ? `20% (${cota20Val}j)`
                  : `20% (~${cota20Val}j)`}
              </text>
            </g>

            {/* Linha Vertical — Média de Jogos / Participação */}
            {xMedia !== null && mediaLabelText && (
              <g>
                <line
                  x1={xMedia}
                  y1={PAD_T}
                  x2={xMedia}
                  y2={SVG_H - PAD_B}
                  stroke="#38BDF8"
                  strokeWidth={2}
                  strokeDasharray="6,4"
                />
                <rect
                  x={Math.min(
                    SVG_W - PAD_R - 96,
                    Math.max(PAD_L + 4, xMedia - 47)
                  )}
                  y={SVG_H - PAD_B - 24}
                  width={94}
                  height={18}
                  rx={5}
                  fill="#0C4A6E"
                  stroke="#38BDF8"
                  strokeWidth={1}
                />
                <text
                  x={
                    Math.min(
                      SVG_W - PAD_R - 96,
                      Math.max(PAD_L + 4, xMedia - 47)
                    ) + 47
                  }
                  y={SVG_H - PAD_B - 11.5}
                  fill="#E0F2FE"
                  fontSize={10}
                  fontWeight={800}
                  textAnchor="middle"
                >
                  {mediaLabelText}
                </text>
              </g>
            )}

            {/* Pontos (Temporadas individuais) */}
            {orderedPoints.map((p) => {
              const cx = toX(
                eixoX === "percentual" ? p.participacaoPct : p.jogos
              );
              const cy = toY(p.aproveitamento);

              const isSelectedPlayer =
                effectiveJogadorId !== "all" &&
                p.jogador_id === effectiveJogadorId;
              const isDimmed =
                effectiveJogadorId !== "all" &&
                !isolarJogador &&
                !isSelectedPlayer;
              const isActive = p.key === activePointKey;
              const isOutlier = p.statusDistribuicao !== "dentro_normal";

              let fill = "#10B981"; // >=20% normal
              if (p.statusDistribuicao === "acima_normal") fill = "#EF4444";
              else if (p.statusDistribuicao === "abaixo_normal")
                fill = "#38BDF8";
              else if (p.faixaCota === "entre_15_20") fill = "#F59E0B";
              else if (p.faixaCota === "abaixo_15") fill = "#94A3B8";

              if (isSelectedPlayer) fill = "#FCD34D";

              const radius = isActive
                ? 7.5
                : isSelectedPlayer
                ? 6.5
                : isOutlier
                ? 5.8
                : 4.3;

              const showLabel = isActive || labeledKeys.has(p.key);
              const labelText =
                effectiveJogadorId !== "all" && isSelectedPlayer
                  ? `'${String(p.ano).slice(-2)} (${p.jogos}j)`
                  : `${shortName(p.nome)} '${String(p.ano).slice(-2)}`;

              const alignLeft = cx > SVG_W - PAD_R - 125;

              return (
                <g
                  key={p.key}
                  className="cursor-pointer"
                  opacity={isDimmed ? 0.16 : 1}
                  onMouseEnter={() => setActivePointKey(p.key)}
                  onClick={() => {
                    setActivePointKey(p.key);
                    if (isActive && onSelectPlayer) {
                      onSelectPlayer(p.jogador_id);
                    }
                  }}
                >
                  {/* Halo em outliers ou ponto selecionado */}
                  {(isOutlier || isSelectedPlayer || isActive) && !isDimmed && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={radius + 4}
                      fill={fill}
                      fillOpacity={isActive ? 0.35 : 0.2}
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={radius}
                    fill={fill}
                    stroke={isActive || isSelectedPlayer ? "#FFFFFF" : "#022C16"}
                    strokeWidth={isActive || isSelectedPlayer ? 2 : 1.2}
                  />
                  {showLabel && !isDimmed && (
                    <text
                      x={alignLeft ? cx - 9 : cx + 9}
                      y={cy < PAD_T + 18 ? cy + 13 : cy + 3.5}
                      fill={isSelectedPlayer ? "#FEF08A" : "#FFFFFF"}
                      fontSize={10.5}
                      fontWeight={700}
                      textAnchor={alignLeft ? "end" : "start"}
                      style={{
                        paintOrder: "stroke",
                        stroke: "rgba(1, 35, 18, 0.92)",
                        strokeWidth: 3,
                        strokeLinejoin: "round",
                      }}
                    >
                      {labelText}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Títulos dos Eixos */}
            <text
              x={PAD_L + PLOT_W / 2}
              y={SVG_H - 8}
              fill="rgba(255,255,255,0.72)"
              fontSize={11.5}
              fontWeight={700}
              textAnchor="middle"
            >
              {eixoX === "percentual"
                ? "Participação na Edição (% do total de partidas N)"
                : "Número de Partidas Jogadas na Edição (v)"}
            </text>
            <text
              x={16}
              y={PAD_T + PLOT_H / 2}
              fill="rgba(255,255,255,0.72)"
              fontSize={11.5}
              fontWeight={700}
              textAnchor="middle"
              transform={`rotate(-90 16 ${PAD_T + PLOT_H / 2})`}
            >
              Aproveitamento (%)
            </text>
          </svg>
        </div>
      </div>

      {/* Legenda Visual */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-[11px] text-white/75">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-rose-400/40" />
            Fora da curva ↑ ({countAcima})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-400 ring-2 ring-sky-400/40" />
            Fora da curva ↓ ({countAbaixo})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            Faixa 15%–20% ({countFaixa1520})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
            Regular ≥ 20%
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
            &lt; 15% (dentro da curva)
          </span>
          {mediaJogos !== null && mediaParticipacaoPct !== null && (
            <span className="inline-flex items-center gap-1.5 text-sky-300">
              <span className="inline-block h-3 w-0 border-l-2 border-dashed border-sky-400" />
              Média: {mediaJogos.toFixed(1).replace(".", ",")}j (
              {mediaParticipacaoPct.toFixed(1).replace(".", ",")}%)
            </span>
          )}
        </div>
        <span className="text-white/55">
          {statsPoints.length} temporadas no filtro atual
        </span>
      </div>

      {/* Lista rápida dos resultados fora da distribuição normal */}
      {outliersList.length > 0 && (
        <div className="mt-4 rounded-xl border border-rose-400/20 bg-rose-950/20 p-3.5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-rose-200">
              <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
              Resultados Fora da Distribuição Normal ({outliersList.length})
            </span>
            <span className="text-[11px] text-white/50">
              Toque para destacar no gráfico
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {outliersList.slice(0, 14).map((p) => {
              const isHigh = p.statusDistribuicao === "acima_normal";
              const isSelected = p.key === activePointKey;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setActivePointKey(p.key)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                    isSelected
                      ? "border-white bg-white/20 text-white"
                      : isHigh
                      ? "border-rose-400/35 bg-rose-500/15 text-rose-100 hover:bg-rose-500/25"
                      : "border-sky-400/35 bg-sky-500/15 text-sky-100 hover:bg-sky-500/25"
                  }`}
                >
                  <span className="font-bold">{p.nome}</span>
                  <span className="text-white/65">&apos;{String(p.ano).slice(-2)}</span>
                  <span className="font-mono font-extrabold">
                    {p.aproveitamento.toFixed(1)}%
                  </span>
                  <span className="text-[10px] text-white/60">
                    ({p.jogos}j · {p.participacaoPct}%)
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
