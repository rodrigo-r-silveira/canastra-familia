"use client";

import { useMemo, useState } from "react";
import { Search, Trophy, Medal, Scissors } from "lucide-react";
import type { RankingEntry } from "@/types/domain";
import { formatPercent, formatPoints, normalizeText } from "@/lib/utils/format";
import { LendaBadge } from "@/components/ui/LendaBadge";

interface RankingTableProps {
  ranking: RankingEntry[];
  showSearch?: boolean;
  emptyMessage?: string;
}

export function RankingTable({
  ranking,
  showSearch = true,
  emptyMessage = "Nenhum dado de ranking para exibir ainda.",
}: RankingTableProps) {
  const [search, setSearch] = useState("");

  const hasPontosCampeonato = useMemo(
    () => ranking.some((r) => r.pontos_campeonato !== null && r.pontos_campeonato !== undefined),
    [ranking]
  );

  const hasPontosPartida = useMemo(
    () => ranking.some((r) => r.pontos !== null && r.pontos !== undefined),
    [ranking]
  );

  const hasCortes = useMemo(
    () => ranking.some((r) => r.cortes > 0),
    [ranking]
  );

  const filtered = useMemo(() => {
    const q = normalizeText(search);
    const indexed = ranking.map((entry, idx) => ({
      entry,
      pos: idx + 1,
    }));
    if (!q) return indexed;
    return indexed.filter(
      ({ entry }) =>
        normalizeText(entry.nome).includes(q) ||
        (entry.apelido ? normalizeText(entry.apelido).includes(q) : false)
    );
  }, [ranking, search]);

  return (
    <div className="space-y-4">
      {showSearch && ranking.length > 0 && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar jogador no ranking (ignora acentos)..."
            className="w-full rounded-xl border border-white/15 bg-black/40 py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-white/40 focus:border-brand-red focus:outline-none focus:ring-1 focus:ring-brand-red"
          />
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-black/30 p-8 text-center text-sm text-white/60">
          {emptyMessage}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/10 bg-black/35 shadow-inner">
          <table className="min-w-full divide-y divide-white/10 text-left text-sm">
            <thead className="bg-black/60 text-xs uppercase tracking-wider text-white/65">
              <tr>
                <th className="px-3 py-3.5 font-semibold sm:px-4">#</th>
                <th className="px-3 py-3.5 font-semibold sm:px-4">Jogador</th>
                <th className="px-3 py-3.5 text-center font-semibold sm:px-4">
                  % Vitórias
                </th>
                <th className="px-3 py-3.5 text-center font-semibold sm:px-4">
                  V
                </th>
                <th className="hidden px-3 py-3.5 text-center font-semibold sm:table-cell sm:px-4">
                  D
                </th>
                <th className="px-3 py-3.5 text-center font-semibold sm:px-4">
                  PJ
                </th>
                {hasPontosCampeonato && (
                  <th className="px-3 py-3.5 text-center font-semibold text-amber-300 sm:px-4">
                    Pts Camp.
                  </th>
                )}
                {hasCortes && (
                  <th className="hidden px-3 py-3.5 text-center font-semibold md:table-cell sm:px-4">
                    <span className="inline-flex items-center gap-1">
                      <Scissors className="h-3.5 w-3.5 text-amber-400" />
                      Cortes
                    </span>
                  </th>
                )}
                {hasPontosPartida && (
                  <th className="px-3 py-3.5 text-right font-semibold sm:px-4">
                    Pontos
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-white/90">
              {filtered.map(({ entry, pos }) => {
                const isTop1 = pos === 1;
                const isTop2 = pos === 2;
                const isTop3 = pos === 3;

                return (
                  <tr
                    key={entry.jogador_id}
                    className={`transition-colors hover:bg-white/5 ${
                      isTop1 ? "bg-amber-500/10" : ""
                    }`}
                  >
                    <td className="whitespace-nowrap px-3 py-3.5 font-bold sm:px-4">
                      {isTop1 ? (
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/40">
                          <Trophy className="h-3.5 w-3.5" />
                        </span>
                      ) : isTop2 ? (
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-300/20 text-slate-200 ring-1 ring-slate-300/40">
                          <Medal className="h-3.5 w-3.5" />
                        </span>
                      ) : isTop3 ? (
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-orange-400/20 text-orange-300 ring-1 ring-orange-400/40">
                          <Medal className="h-3.5 w-3.5" />
                        </span>
                      ) : (
                        <span className="pl-2 text-white/60">{pos}</span>
                      )}
                    </td>
                    <td className="px-3 py-3.5 sm:px-4">
                      <div className="flex flex-wrap items-center gap-1.5 font-semibold text-white">
                        <span>{entry.nome}</span>
                        {entry.status === "LENDA" && <LendaBadge compact />}
                      </div>
                      {entry.apelido && (
                        <div className="text-xs text-white/50">
                          {entry.apelido}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-center sm:px-4">
                      <span className="inline-block rounded-lg bg-emerald-500/15 px-2.5 py-1 font-bold text-emerald-300">
                        {formatPercent(entry.percentual_vitorias)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-center font-semibold text-white sm:px-4">
                      {entry.vitorias}
                    </td>
                    <td className="hidden whitespace-nowrap px-3 py-3.5 text-center text-white/60 sm:table-cell sm:px-4">
                      {entry.derrotas}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-center text-white/80 sm:px-4">
                      {entry.jogos}
                    </td>
                    {hasPontosCampeonato && (
                      <td className="whitespace-nowrap px-3 py-3.5 text-center font-mono font-bold text-amber-300 sm:px-4">
                        {entry.pontos_campeonato !== null &&
                        entry.pontos_campeonato !== undefined
                          ? entry.pontos_campeonato
                          : "—"}
                      </td>
                    )}
                    {hasCortes && (
                      <td className="hidden whitespace-nowrap px-3 py-3.5 text-center text-white/75 md:table-cell sm:px-4">
                        {entry.cortes}
                      </td>
                    )}
                    {hasPontosPartida && (
                      <td className="whitespace-nowrap px-3 py-3.5 text-right font-mono font-semibold text-white/90 sm:px-4">
                        {entry.pontos !== null && entry.pontos !== undefined
                          ? formatPoints(entry.pontos)
                          : "—"}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
