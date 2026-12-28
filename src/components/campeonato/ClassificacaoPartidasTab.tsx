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

  const defaultSelectedIds = useMemo(
    () => evolucaoCompetidores.slice(0, 6).map((c) => c.jogador_id),
    [evolucaoCompetidores]
  );
  const [selectedIds, setSelectedIds] = useState<string[] | null>(null);
  const activeIds = selectedIds ?? defaultSelectedIds;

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

  const chartData =
    evolucaoMetric === "pct" ? evolucaoPctData : evolucaoSaldoData;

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
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-white">
              <TrendingUp className="h-5 w-5 text-amber-400" />
              Evolução da Disputa (Partida a Partida)
            </h3>
            <p className="mt-0.5 text-xs text-white/60">
              Acompanhe como o aproveitamento (%) ou o saldo de vitórias (V − D)
              dos concorrentes evoluiu ao longo das partidas registradas.
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-white/15 bg-black/50 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setEvolucaoMetric("pct")}
              className={`rounded-lg px-3 py-1.5 transition ${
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
              className={`rounded-lg px-3 py-1.5 transition ${
                evolucaoMetric === "saldo"
                  ? "bg-emerald-500 text-black"
                  : "text-white/65 hover:text-white"
              }`}
            >
              Saldo (V − D)
            </button>
          </div>
        </div>

        {chartData.length < 2 || evolucaoCompetidores.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-white/15 bg-black/25 px-4 py-10 text-center text-xs text-white/55">
            {chartData.length === 1
              ? "Apenas 1 partida finalizada até agora — assim que a 2ª partida terminar, a curva de evolução será desenhada aqui."
              : "Aguardando partidas finalizadas registradas no app para traçar a curva de evolução da disputa."}
          </div>
        ) : (
          <>
            {/* Chips interativos de seleção de jogadores */}
            <div className="mt-4 flex flex-wrap gap-1.5">
              {evolucaoCompetidores.map((c, idx) => {
                const isSelected = activeIds.includes(c.jogador_id);
                const color = LINE_COLORS[idx % LINE_COLORS.length];
                return (
                  <button
                    key={c.jogador_id}
                    type="button"
                    onClick={() => toggleCompetidor(c.jogador_id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                      isSelected
                        ? "border-white/30 bg-white/15 text-white"
                        : "border-white/10 bg-black/30 text-white/45 hover:text-white/80"
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{
                        backgroundColor: isSelected ? color : "rgba(255,255,255,0.25)",
                      }}
                    />
                    {c.nome}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 h-[300px] w-full sm:h-[340px]">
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
                    stroke="rgba(255,255,255,0.55)"
                    tick={{ fill: "rgba(255,255,255,0.75)", fontSize: 11 }}
                  />
                  <YAxis
                    domain={evolucaoMetric === "pct" ? [0, 100] : ["auto", "auto"]}
                    unit={evolucaoMetric === "pct" ? "%" : ""}
                    allowDecimals={false}
                    stroke="rgba(255,255,255,0.55)"
                    tick={{ fill: "rgba(255,255,255,0.75)", fontSize: 11 }}
                    width={42}
                  />
                  {evolucaoMetric === "pct" ? (
                    <ReferenceLine
                      y={50}
                      stroke="rgba(255,255,255,0.25)"
                      strokeDasharray="4 4"
                    />
                  ) : (
                    <ReferenceLine
                      y={0}
                      stroke="rgba(255,255,255,0.25)"
                      strokeDasharray="4 4"
                    />
                  )}
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(0,0,0,0.92)",
                      border: "1px solid rgba(255,255,255,0.15)",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                    formatter={(value) => {
                      if (value === null || value === undefined) return "—";
                      const num = Number(value);
                      return evolucaoMetric === "pct"
                        ? `${num.toFixed(1).replace(".", ",")}%`
                        : num > 0
                        ? `+${num}`
                        : String(num);
                    }}
                  />
                  {evolucaoCompetidores.map((c, idx) => {
                    if (!activeIds.includes(c.jogador_id)) return null;
                    const color = LINE_COLORS[idx % LINE_COLORS.length];
                    return (
                      <Line
                        key={c.jogador_id}
                        type="monotone"
                        dataKey={c.jogador_id}
                        name={c.nome}
                        stroke={color}
                        strokeWidth={2.4}
                        connectNulls
                        dot={{ r: 3, fill: color }}
                        activeDot={{ r: 5 }}
                      />
                    );
                  })}
                </LineChart>
              </ResponsiveContainer>
            </div>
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

