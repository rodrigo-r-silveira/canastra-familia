"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Brush,
} from "recharts";
import {
  Search,
  Trophy,
  Medal,
  Scissors,
  Info,
  TrendingUp,
  Radio,
  ExternalLink,
  Clock,
  Calendar,
} from "lucide-react";
import type { RankingEntry } from "@/types/domain";
import type {
  EvolucaoCompetidor,
  EvolucaoDisputaRow,
  PartidaGranular,
} from "@/lib/analytics/canastraStats";
import {
  formatDateBR,
  formatDuration,
  formatPercent,
  formatPoints,
  normalizeText,
} from "@/lib/utils/format";
import { LendaBadge } from "@/components/ui/LendaBadge";

const LINE_COLORS = [
  "#F59E0B",
  "#10B981",
  "#FB7185",
  "#38BDF8",
  "#A78BFA",
  "#F97316",
  "#2DD4BF",
  "#E879F9",
];

const MESES_CURTOS = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
] as const;

type EvolucaoGranularidade = "dia" | "mes" | "partida";

interface EvolucaoTooltipItem {
  name?: string;
  value?: number | string | null;
  color?: string;
  dataKey?: string | number;
  payload?: EvolucaoDisputaRow & { tooltipTitulo?: string };
}

function EvolucaoCustomTooltip({
  active,
  payload,
  metric,
}: {
  active?: boolean;
  payload?: ReadonlyArray<EvolucaoTooltipItem>;
  metric: "pct" | "saldo";
}) {
  if (!active || !payload || payload.length === 0) return null;

  const firstPayload = payload[0]?.payload;
  const titulo =
    firstPayload?.tooltipTitulo ??
    (firstPayload
      ? `${firstPayload.label} · ${formatDateBR(firstPayload.dataPartida)}`
      : "");

  const items = payload
    .filter(
      (item) =>
        item.value !== null &&
        item.value !== undefined &&
        !Number.isNaN(Number(item.value))
    )
    .sort((a, b) => Number(b.value) - Number(a.value));

  if (items.length === 0) return null;

  return (
    <div className="min-w-[190px] rounded-xl border border-white/15 bg-black/95 p-3 text-xs shadow-felt">
      <p className="mb-2 border-b border-white/10 pb-1.5 font-bold text-amber-300">
        {titulo}
      </p>
      <div className="space-y-1">
        {items.map((item, idx) => {
          const num = Number(item.value);
          const formatted =
            metric === "pct"
              ? `${num.toFixed(1).replace(".", ",")}%`
              : num > 0
              ? `+${num}`
              : String(num);
          return (
            <div
              key={`${String(item.dataKey)}-${idx}`}
              className="flex items-center justify-between gap-4"
            >
              <span className="flex items-center gap-1.5 truncate text-white/90">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color ?? "#FFFFFF" }}
                />
                <span className="truncate">{item.name}</span>
              </span>
              <span className="shrink-0 font-mono font-bold text-white">
                {formatted}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function aggregateEvolucaoSeries(
  rows: ReadonlyArray<EvolucaoDisputaRow>,
  granularidade: EvolucaoGranularidade
): (EvolucaoDisputaRow & { tooltipTitulo: string })[] {
  if (rows.length === 0) return [];

  if (granularidade === "partida") {
    return rows.map((r) => ({
      ...r,
      tooltipTitulo: `${r.label} · ${formatDateBR(r.dataPartida)}`,
    }));
  }

  if (granularidade === "dia") {
    const byDay = new Map<
      string,
      { lastRow: EvolucaoDisputaRow; count: number }
    >();
    for (const r of rows) {
      const key = r.dataPartida;
      const existing = byDay.get(key);
      if (existing) {
        existing.lastRow = r;
        existing.count += 1;
      } else {
        byDay.set(key, { lastRow: r, count: 1 });
      }
    }
    return Array.from(byDay.entries()).map(([iso, { lastRow, count }], idx) => {
      const [, m, d] = iso.split("-");
      const shortDate = d && m ? `${d}/${m}` : lastRow.label;
      return {
        ...lastRow,
        indice: idx + 1,
        label: shortDate,
        tooltipTitulo: `${formatDateBR(iso)} (${count} ${
          count === 1 ? "jogo" : "jogos"
        } · até ${lastRow.label})`,
      };
    });
  }

  // Por Mês
  const years = new Set(rows.map((r) => r.dataPartida.slice(0, 4)));
  const multiYear = years.size > 1;
  const byMonth = new Map<
    string,
    { lastRow: EvolucaoDisputaRow; count: number }
  >();
  for (const r of rows) {
    const ym = r.dataPartida.slice(0, 7);
    const existing = byMonth.get(ym);
    if (existing) {
      existing.lastRow = r;
      existing.count += 1;
    } else {
      byMonth.set(ym, { lastRow: r, count: 1 });
    }
  }
  return Array.from(byMonth.entries()).map(([ym, { lastRow, count }], idx) => {
    const [y, m] = ym.split("-");
    const monthName = MESES_CURTOS[Number(m) - 1] ?? ym;
    const label = multiYear && y ? `${monthName}/${y.slice(2)}` : monthName;
    return {
      ...lastRow,
      indice: idx + 1,
      label,
      tooltipTitulo: `${monthName}/${y ?? ""} (${count} ${
        count === 1 ? "jogo" : "jogos"
      } · até ${lastRow.label})`,
    };
  });
}

interface ClassificacaoPartidasTabProps {
  rankingGeral: RankingEntry[];
  initialViewMode: "oficial" | "geral";
  minPartidasNecessarias: number;
  minParticipacaoPct: number;
  isHistoricMode: boolean;
  evolucaoCompetidores: EvolucaoCompetidor[];
  evolucaoPctData: EvolucaoDisputaRow[];
  evolucaoSaldoData: EvolucaoDisputaRow[];
  partidasRecentes: PartidaGranular[];
  onSelectPlayer: (jogadorId: string) => void;
}

export function ClassificacaoPartidasTab({
  rankingGeral,
  initialViewMode,
  minPartidasNecessarias,
  minParticipacaoPct,
  isHistoricMode,
  evolucaoCompetidores,
  evolucaoPctData,
  evolucaoSaldoData,
  partidasRecentes,
  onSelectPlayer,
}: ClassificacaoPartidasTabProps) {
  const [viewMode, setViewMode] = useState<"oficial" | "geral">(initialViewMode);
  const [search, setSearch] = useState("");
  const [evolucaoMetric, setEvolucaoMetric] = useState<"pct" | "saldo">("pct");
  const [granularidade, setGranularidade] = useState<EvolucaoGranularidade>(
    () => (evolucaoPctData.length > 30 ? "dia" : "partida")
  );
  const [ignorarInicio, setIgnorarInicio] = useState<boolean>(
    () => evolucaoPctData.length > 30
  );
  const [hoveredCompId, setHoveredCompId] = useState<string | null>(null);

  const competidoresElegiveis = useMemo(
    () => evolucaoCompetidores.filter((c) => c.elegivel),
    [evolucaoCompetidores]
  );

  const top5EligibleIds = useMemo(() => {
    const source =
      competidoresElegiveis.length > 0
        ? competidoresElegiveis
        : evolucaoCompetidores;
    return source.slice(0, 5).map((c) => c.jogador_id);
  }, [competidoresElegiveis, evolucaoCompetidores]);

  const top3EligibleIds = useMemo(
    () => competidoresElegiveis.slice(0, 3).map((c) => c.jogador_id),
    [competidoresElegiveis]
  );

  const [selectedIds, setSelectedIds] = useState<string[] | null>(null);
  const activeIds = selectedIds ?? top5EligibleIds;

  function toggleCompetidor(id: string) {
    const current = new Set(activeIds);
    if (current.has(id)) current.delete(id);
    else current.add(id);
    setSelectedIds(Array.from(current));
  }

  // Separa elegíveis (ordenados por % DESC) e não elegíveis (exibidos abaixo em Geral)
  const { elegiveis, naoElegiveis } = useMemo(() => {
    const q = normalizeText(search);
    const match = (r: RankingEntry) =>
      !q ||
      normalizeText(r.nome).includes(q) ||
      (r.apelido ? normalizeText(r.apelido).includes(q) : false);

    const elig = rankingGeral.filter(
      (r) => r.elegivel_ranking !== false && match(r)
    );
    const nonElig = rankingGeral.filter(
      (r) => r.elegivel_ranking === false && match(r)
    );
    return { elegiveis: elig, naoElegiveis: nonElig };
  }, [rankingGeral, search]);

  const hasPontosCartas = useMemo(
    () => rankingGeral.some((r) => r.pontos !== null && r.pontos !== undefined),
    [rankingGeral]
  );
  const hasPontosCamp = useMemo(
    () =>
      rankingGeral.some(
        (r) => r.pontos_campeonato !== null && r.pontos_campeonato !== undefined
      ),
    [rankingGeral]
  );

  const linhasExibidas = useMemo(() => {
    if (viewMode === "oficial") {
      return elegiveis.map((entry, idx) => ({
        entry,
        pos: idx + 1,
        elegivel: true,
      }));
    }
    return [
      ...elegiveis.map((entry, idx) => ({
        entry,
        pos: idx + 1,
        elegivel: true,
      })),
      ...naoElegiveis.map((entry, idx) => ({
        entry,
        pos: elegiveis.length + idx + 1,
        elegivel: false,
      })),
    ];
  }, [viewMode, elegiveis, naoElegiveis]);

  const rawSeries =
    evolucaoMetric === "pct" ? evolucaoPctData : evolucaoSaldoData;
  const canSkipInicio = rawSeries.length > 25;
  const skipCount = canSkipInicio ? Math.min(15, Math.floor(rawSeries.length * 0.15)) : 0;

  const chartData = useMemo(() => {
    const sliced =
      ignorarInicio && skipCount > 0 ? rawSeries.slice(skipCount) : rawSeries;
    return aggregateEvolucaoSeries(sliced, granularidade);
  }, [rawSeries, ignorarInicio, skipCount, granularidade]);

  // Escala Y automática ("Zoom na disputa") ajustada aos jogadores selecionados
  const yAxisDomain = useMemo<[number, number] | ["auto", "auto"]>(() => {
    if (chartData.length === 0 || activeIds.length === 0) {
      return evolucaoMetric === "pct" ? [0, 100] : ["auto", "auto"];
    }
    let minVal = Infinity;
    let maxVal = -Infinity;
    for (const row of chartData) {
      for (const id of activeIds) {
        const v = row[id];
        if (typeof v === "number" && Number.isFinite(v)) {
          if (v < minVal) minVal = v;
          if (v > maxVal) maxVal = v;
        }
      }
    }
    if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
      return evolucaoMetric === "pct" ? [0, 100] : ["auto", "auto"];
    }
    if (evolucaoMetric === "pct") {
      const span = Math.max(8, maxVal - minVal);
      const pad = Math.max(4, span * 0.12);
      const lo = Math.max(0, Math.floor((minVal - pad) / 5) * 5);
      const hi = Math.min(100, Math.ceil((maxVal + pad) / 5) * 5);
      return lo < hi ? [lo, hi] : [0, 100];
    }
    const pad = Math.max(2, Math.ceil((maxVal - minVal) * 0.12));
    return [Math.floor(minVal - pad), Math.ceil(maxVal + pad)];
  }, [chartData, activeIds, evolucaoMetric]);

  const showStaticDots = chartData.length <= 18;
  const showBrush = chartData.length > 16;

  return (
    <div className="space-y-6">
      {/* 1. Tabela de Ranking da Edição */}
      <div className="rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-lg font-extrabold text-white">
              Classificação da Edição ({linhasExibidas.length})
            </h3>
            <p className="text-xs text-white/55">
              Desempate: % Vitórias → Jogos → Pontos → Idade · Clique no nome de
              qualquer jogador para abrir sua ficha completa.
            </p>
          </div>

          {/* Seletor Oficial / Geral */}
          <div className="inline-flex rounded-xl border border-white/15 bg-black/55 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setViewMode("oficial")}
              className={`rounded-lg px-3.5 py-2 transition ${
                viewMode === "oficial"
                  ? "bg-brand-red text-white shadow"
                  : "text-white/65 hover:text-white"
              }`}
            >
              Oficial ({elegiveis.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode("geral")}
              className={`rounded-lg px-3.5 py-2 transition ${
                viewMode === "geral"
                  ? "bg-brand-red text-white shadow"
                  : "text-white/65 hover:text-white"
              }`}
            >
              Geral ({elegiveis.length + naoElegiveis.length})
            </button>
          </div>
        </div>

        {/* Regra de elegibilidade */}
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-white/10 bg-black/30 px-3.5 py-2 text-xs text-white/70">
          <Info className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>
            Elegibilidade para o <strong>Ranking Oficial</strong>: mínimo de{" "}
            <strong className="text-white">{minPartidasNecessarias}</strong>{" "}
            partida{minPartidasNecessarias === 1 ? "" : "s"}
            {!isHistoricMode && <> ({minParticipacaoPct}% do total)</>}.
          </span>
        </div>

        {/* Busca */}
        {rankingGeral.length > 0 && (
          <div className="relative mt-4">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar jogador no ranking..."
              className="w-full rounded-xl border border-white/15 bg-black/45 py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-white/40 focus:border-brand-red focus:outline-none"
            />
          </div>
        )}

        {/* Tabela */}
        {linhasExibidas.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-white/10 bg-black/25 p-8 text-center text-sm text-white/55">
            {viewMode === "oficial" && naoElegiveis.length > 0
              ? 'Nenhum jogador atingiu o mínimo de jogos ainda. Clique em "Geral" para ver todos os participantes.'
              : "Nenhum dado de classificação registrado nesta edição ainda."}
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-xl border border-white/10 bg-black/40">
            <table className="min-w-full divide-y divide-white/10 text-left text-xs sm:text-sm">
              <thead className="bg-black/65 text-[11px] uppercase tracking-wider text-white/65">
                <tr>
                  <th className="px-3 py-3 font-semibold">Pos</th>
                  <th className="px-3 py-3 font-semibold">Jogador</th>
                  <th className="px-3 py-3 text-center font-semibold">J</th>
                  <th className="px-3 py-3 text-center font-semibold">V</th>
                  <th className="hidden px-3 py-3 text-center font-semibold sm:table-cell">
                    D
                  </th>
                  <th className="px-3 py-3 text-center font-semibold">%</th>
                  {hasPontosCartas && (
                    <>
                      <th className="hidden px-3 py-3 text-right font-semibold md:table-cell">
                        Pts Cartas
                      </th>
                      <th className="hidden px-3 py-3 text-right font-semibold lg:table-cell">
                        Média/Jogo
                      </th>
                    </>
                  )}
                  {hasPontosCamp && (
                    <th className="px-3 py-3 text-center font-semibold text-amber-300">
                      Pts Camp.
                    </th>
                  )}
                  <th className="px-3 py-3 text-center font-semibold">
                    <span className="inline-flex items-center gap-1">
                      <Scissors className="h-3.5 w-3.5 text-amber-400" />
                      Cortes
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-white/90">
                {linhasExibidas.map(({ entry, pos, elegivel }) => {
                  const mediaPts =
                    entry.pontos !== null &&
                    entry.pontos !== undefined &&
                    entry.jogos > 0
                      ? Math.round(entry.pontos / entry.jogos)
                      : null;

                  return (
                    <tr
                      key={entry.jogador_id}
                      className={`transition-colors hover:bg-white/5 ${
                        elegivel && pos === 1
                          ? "bg-amber-500/10"
                          : !elegivel
                          ? "bg-white/[0.02] text-white/65"
                          : ""
                      }`}
                    >
                      <td className="whitespace-nowrap px-3 py-3 font-bold">
                        {elegivel && pos === 1 ? (
                          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/40">
                            <Trophy className="h-3.5 w-3.5" />
                          </span>
                        ) : elegivel && pos === 2 ? (
                          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-300/20 text-slate-200 ring-1 ring-slate-300/40">
                            <Medal className="h-3.5 w-3.5" />
                          </span>
                        ) : elegivel && pos === 3 ? (
                          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-orange-400/20 text-orange-300 ring-1 ring-orange-400/40">
                            <Medal className="h-3.5 w-3.5" />
                          </span>
                        ) : (
                          <span className="pl-2 text-white/55">{pos}</span>
                        )}
                      </td>

                      <td className="px-3 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectPlayer(entry.jogador_id)}
                            className="text-left font-semibold text-white underline-offset-4 transition hover:text-amber-300 hover:underline"
                          >
                            {entry.nome}
                          </button>
                          {entry.status === "LENDA" && <LendaBadge compact />}
                          {!elegivel && (
                            <span className="rounded bg-zinc-700/80 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-200">
                              Abaixo do corte
                            </span>
                          )}
                        </div>
                        {entry.apelido && (
                          <div className="text-[11px] text-white/45">
                            {entry.apelido}
                          </div>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-3 py-3 text-center">
                        {entry.jogos > 0 ? entry.jogos : "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-center font-semibold text-white">
                        {entry.jogos > 0 ? entry.vitorias : "—"}
                      </td>
                      <td className="hidden whitespace-nowrap px-3 py-3 text-center text-white/60 sm:table-cell">
                        {entry.jogos > 0 ? entry.derrotas : "—"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-center">
                        {entry.jogos > 0 ? (
                          <span className="inline-block rounded-lg bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-300">
                            {formatPercent(entry.percentual_vitorias)}
                          </span>
                        ) : (
                          <span className="text-white/40">—</span>
                        )}
                      </td>

                      {hasPontosCartas && (
                        <>
                          <td className="hidden whitespace-nowrap px-3 py-3 text-right font-mono text-white/85 md:table-cell">
                            {entry.pontos !== null && entry.pontos !== undefined
                              ? formatPoints(entry.pontos)
                              : "—"}
                          </td>
                          <td className="hidden whitespace-nowrap px-3 py-3 text-right font-mono text-amber-200/90 lg:table-cell">
                            {mediaPts !== null ? formatPoints(mediaPts) : "—"}
                          </td>
                        </>
                      )}

                      {hasPontosCamp && (
                        <td className="whitespace-nowrap px-3 py-3 text-center font-mono font-bold text-amber-300">
                          {entry.pontos_campeonato !== null &&
                          entry.pontos_campeonato !== undefined
                            ? entry.pontos_campeonato
                            : "—"}
                        </td>
                      )}

                      <td className="whitespace-nowrap px-3 py-3 text-center font-mono text-white/80">
                        {entry.cortes}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 2. Gráfico de Evolução da Disputa */}
      <div className="rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-6">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-white">
              <TrendingUp className="h-5 w-5 text-amber-400" />
              Evolução da Disputa
            </h3>
            <p className="mt-0.5 text-xs text-white/60">
              Acompanhe a evolução dos concorrentes com escala automática na
              disputa. Passe o mouse em um nome para isolar sua linha.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Granularidade: Por Dia | Por Mês | Partida */}
            <div className="inline-flex rounded-xl border border-white/15 bg-black/50 p-1 text-[11px] font-bold">
              {(
                [
                  { key: "dia", label: "Por Dia" },
                  { key: "mes", label: "Por Mês" },
                  { key: "partida", label: "Partida" },
                ] as const
              ).map((g) => (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => setGranularidade(g.key)}
                  className={`rounded-lg px-2.5 py-1.5 transition ${
                    granularidade === g.key
                      ? "bg-white/20 text-white"
                      : "text-white/55 hover:text-white"
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            {/* Métrica: Aproveitamento % | Saldo (V - D) */}
            <div className="inline-flex rounded-xl border border-white/15 bg-black/50 p-1 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setEvolucaoMetric("pct")}
                className={`rounded-lg px-2.5 py-1.5 transition ${
                  evolucaoMetric === "pct"
                    ? "bg-amber-400 text-black"
                    : "text-white/65 hover:text-white"
                }`}
              >
                Aproveitamento %
              </button>
              <button
                type="button"
                onClick={() => setEvolucaoMetric("saldo")}
                className={`rounded-lg px-2.5 py-1.5 transition ${
                  evolucaoMetric === "saldo"
                    ? "bg-emerald-500 text-black"
                    : "text-white/65 hover:text-white"
                }`}
              >
                Saldo (V − D)
              </button>
            </div>
          </div>
        </div>

        {rawSeries.length < 2 || evolucaoCompetidores.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-white/15 bg-black/25 px-4 py-10 text-center text-xs text-white/55">
            {rawSeries.length === 1
              ? "Apenas 1 partida finalizada até agora — assim que a 2ª partida terminar, a curva de evolução será desenhada aqui."
              : "Aguardando partidas finalizadas registradas no app para traçar a curva de evolução da disputa."}
          </div>
        ) : (
          <>
            {/* Atalhos rápidos (Top 3 Elegíveis, Top 5 Elegíveis, Limpar) + Filtro início instável */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                <button
                  type="button"
                  disabled={top3EligibleIds.length === 0}
                  onClick={() => setSelectedIds(top3EligibleIds)}
                  className="rounded-lg border border-amber-400/40 bg-amber-400/15 px-2.5 py-1 text-amber-200 transition hover:bg-amber-400/25 disabled:opacity-35"
                  title="Seleciona os 3 primeiros jogadores elegíveis do ranking"
                >
                  Top 3 (Elegíveis)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds(top5EligibleIds)}
                  className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-emerald-200 transition hover:bg-emerald-500/25"
                  title="Seleciona os 5 primeiros jogadores elegíveis do ranking (padrão)"
                >
                  Top 5 (Elegíveis)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-white/65 transition hover:bg-white/15 hover:text-white"
                >
                  Limpar
                </button>
              </div>

              {canSkipInicio && (
                <label className="inline-flex cursor-pointer select-none items-center gap-2 rounded-lg border border-white/15 bg-black/45 px-2.5 py-1 text-[11px] font-semibold text-white/80 hover:border-white/30">
                  <input
                    type="checkbox"
                    checked={ignorarInicio}
                    onChange={(e) => setIgnorarInicio(e.target.checked)}
                    className="h-3.5 w-3.5 accent-amber-400"
                  />
                  <span>Ignorar início instável (J1–J{skipCount})</span>
                </label>
              )}
            </div>

            {/* Chips interativos de seleção de jogadores com destaque no hover */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {evolucaoCompetidores.map((c, idx) => {
                const isSelected = activeIds.includes(c.jogador_id);
                const isHovered = hoveredCompId === c.jogador_id;
                const color = LINE_COLORS[idx % LINE_COLORS.length];
                return (
                  <button
                    key={c.jogador_id}
                    type="button"
                    onClick={() => toggleCompetidor(c.jogador_id)}
                    onMouseEnter={() => {
                      if (isSelected) setHoveredCompId(c.jogador_id);
                    }}
                    onMouseLeave={() => setHoveredCompId(null)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                      isSelected
                        ? isHovered
                          ? "border-amber-300 bg-white/20 text-white shadow"
                          : "border-white/30 bg-white/15 text-white"
                        : "border-white/10 bg-black/30 text-white/45 hover:text-white/80"
                    }`}
                    title={
                      c.elegivel
                        ? `${c.nome} — ${c.jogos} jogos (${formatPercent(c.aproveitamento)})`
                        : `${c.nome} — Abaixo do corte (${c.jogos} jogos)`
                    }
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{
                        backgroundColor: isSelected
                          ? color
                          : "rgba(255,255,255,0.25)",
                      }}
                    />
                    <span>{c.nome}</span>
                    {!c.elegivel && (
                      <span className="text-[9px] font-normal text-white/45">
                        ({c.jogos}J)
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {activeIds.length === 0 ? (
              <div className="mt-4 flex h-[280px] items-center justify-center rounded-xl border border-dashed border-white/15 bg-black/25 text-xs text-white/55">
                Selecione ao menos 1 jogador acima (ou clique em &ldquo;Top 5
                (Elegíveis)&rdquo;) para visualizar as curvas.
              </div>
            ) : (
              <div className="mt-4 h-[330px] w-full sm:h-[370px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={chartData}
                    margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(255,255,255,0.08)"
                    />
                    <XAxis
                      dataKey="label"
                      interval="preserveStartEnd"
                      minTickGap={24}
                      stroke="rgba(255,255,255,0.55)"
                      tick={{ fill: "rgba(255,255,255,0.75)", fontSize: 11 }}
                    />
                    <YAxis
                      domain={yAxisDomain}
                      unit={evolucaoMetric === "pct" ? "%" : ""}
                      allowDecimals={false}
                      stroke="rgba(255,255,255,0.55)"
                      tick={{ fill: "rgba(255,255,255,0.75)", fontSize: 11 }}
                      width={44}
                    />
                    {evolucaoMetric === "pct" ? (
                      <ReferenceLine
                        y={50}
                        stroke="rgba(255,255,255,0.28)"
                        strokeDasharray="4 4"
                      />
                    ) : (
                      <ReferenceLine
                        y={0}
                        stroke="rgba(255,255,255,0.28)"
                        strokeDasharray="4 4"
                      />
                    )}
                    <Tooltip
                      content={
                        <EvolucaoCustomTooltip metric={evolucaoMetric} />
                      }
                    />
                    {evolucaoCompetidores.map((c, idx) => {
                      if (!activeIds.includes(c.jogador_id)) return null;
                      const color = LINE_COLORS[idx % LINE_COLORS.length];
                      const isDimmed =
                        hoveredCompId !== null &&
                        hoveredCompId !== c.jogador_id;
                      const isHighlighted = hoveredCompId === c.jogador_id;
                      return (
                        <Line
                          key={c.jogador_id}
                          type="monotone"
                          dataKey={c.jogador_id}
                          name={c.nome}
                          stroke={color}
                          strokeWidth={isHighlighted ? 3.5 : 2.2}
                          strokeOpacity={isDimmed ? 0.16 : 1}
                          connectNulls
                          dot={
                            showStaticDots
                              ? { r: 2.5, fill: color, strokeWidth: 0 }
                              : false
                          }
                          activeDot={{ r: 5, strokeWidth: 1, stroke: "#000" }}
                        />
                      );
                    })}
                    {showBrush && (
                      <Brush
                        dataKey="label"
                        height={24}
                        stroke="#F59E0B"
                        fill="rgba(0,0,0,0.6)"
                        travellerWidth={10}
                      />
                    )}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </>
        )}
      </div>

      {/* 3. Últimas Partidas & Ao Vivo */}
      <div className="rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-extrabold text-white">
              Últimas Partidas &amp; Ao Vivo ({partidasRecentes.length})
            </h3>
            <p className="text-xs text-white/55">
              Abra qualquer partida para inspecionar rodada a rodada e cortes.
            </p>
          </div>
        </div>

        {partidasRecentes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-black/25 px-4 py-8 text-center text-xs text-white/55">
            Nenhuma partida granular registrada no app para esta edição ainda.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {partidasRecentes.slice(0, 12).map((p) => {
              const t1 = p.times.find((t) => t.numero_time === 1);
              const t2 = p.times.find((t) => t.numero_time === 2);
              const isLive = p.status === "EM_ANDAMENTO";
              const t1Won = !isLive && p.time_vencedor_numero === 1;
              const t2Won = !isLive && p.time_vencedor_numero === 2;

              return (
                <div
                  key={p.id}
                  className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                    isLive
                      ? "border-brand-red/50 bg-brand-red/10"
                      : "border-white/10 bg-black/45 hover:border-white/25"
                  }`}
                >
                  <div>
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-2">
                        {isLive ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-brand-red/25 px-2 py-0.5 font-bold text-red-200">
                            <Radio className="h-3 w-3 animate-pulse" /> AO VIVO
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-white/55">
                            <Calendar className="h-3 w-3" />
                            {formatDateBR(p.data_partida)}
                          </span>
                        )}
                        {p.duracao_segundos !== null &&
                          p.duracao_segundos !== undefined &&
                          p.duracao_segundos > 0 && (
                            <span className="inline-flex items-center gap-1 text-white/50">
                              <Clock className="h-3 w-3" />
                              {formatDuration(p.duracao_segundos)}
                            </span>
                          )}
                      </div>
                      <Link
                        href={`/partida/${p.view_key}`}
                        className="inline-flex items-center gap-1 font-bold text-amber-300 hover:underline"
                      >
                        {isLive ? "Assistir" : "Detalhes"}{" "}
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </div>

                    <div className="space-y-2">
                      {[
                        { time: t1, won: t1Won },
                        { time: t2, won: t2Won },
                      ].map(({ time, won }, idx) => {
                        if (!time) return null;
                        return (
                          <div
                            key={time.id ?? idx}
                            className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 ${
                              won
                                ? "border border-emerald-400/35 bg-emerald-500/15"
                                : "bg-white/[0.04]"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                {won && (
                                  <Trophy className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                                )}
                                <p className="truncate text-xs font-bold text-white">
                                  {time.jogadores.map((j, jIdx) => (
                                    <span key={j.id}>
                                      {jIdx > 0 && " · "}
                                      <button
                                        type="button"
                                        onClick={() => onSelectPlayer(j.id)}
                                        className="underline-offset-2 hover:text-amber-300 hover:underline"
                                      >
                                        {j.nome}
                                      </button>
                                    </span>
                                  ))}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`shrink-0 font-mono text-sm font-extrabold ${
                                won ? "text-emerald-300" : "text-white/75"
                              }`}
                            >
                              {formatPoints(time.total_pontos)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

