"use client";

import { useMemo, useState } from "react";
import {
  Search,
  Trophy,
  Medal,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Scissors,
} from "lucide-react";
import type { HallPlayerSummary } from "@/lib/analytics/hallDaFama";
import { formatPercent, normalizeText } from "@/lib/utils/format";

type SortField =
  | "pontosCampeonato"
  | "nome"
  | "ouros"
  | "jogos"
  | "vitorias"
  | "derrotas"
  | "aproveitamento"
  | "cortesEra";

interface TabelaoConsolidadoProps {
  jogadores: HallPlayerSummary[];
  onSelectPlayer?: (jogadorId: string) => void;
}

export function TabelaoConsolidado({
  jogadores,
  onSelectPlayer,
}: TabelaoConsolidadoProps) {
  const [search, setSearch] = useState("");
  const [sortField, setSortField] = useState<SortField>("pontosCampeonato");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortField(field);
      setSortDir(field === "nome" ? "asc" : "desc");
    }
  }

  const sortedAndFiltered = useMemo(() => {
    const q = normalizeText(search);
    const list = q
      ? jogadores.filter(
          (j) =>
            normalizeText(j.nome).includes(q) ||
            (j.apelido ? normalizeText(j.apelido).includes(q) : false)
        )
      : [...jogadores];

    list.sort((a, b) => {
      const mul = sortDir === "desc" ? -1 : 1;
      if (sortField === "nome") {
        return a.nome.localeCompare(b.nome, "pt-BR") * (sortDir === "asc" ? 1 : -1);
      }
      const valA =
        sortField === "aproveitamento"
          ? (a.aproveitamento ?? -1)
          : a[sortField];
      const valB =
        sortField === "aproveitamento"
          ? (b.aproveitamento ?? -1)
          : b[sortField];

      if (valA !== valB) return (valA - valB) * mul;
      if (b.pontosCampeonato !== a.pontosCampeonato) {
        return b.pontosCampeonato - a.pontosCampeonato;
      }
      if (b.ouros !== a.ouros) return b.ouros - a.ouros;
      return a.nome.localeCompare(b.nome, "pt-BR");
    });

    return list;
  }, [jogadores, search, sortField, sortDir]);

  function SortIcon({ field }: { field: SortField }) {
    if (sortField !== field) {
      return <ArrowUpDown className="h-3 w-3 opacity-35" />;
    }
    return sortDir === "desc" ? (
      <ArrowDown className="h-3 w-3 text-amber-300" />
    ) : (
      <ArrowUp className="h-3 w-3 text-amber-300" />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-extrabold text-white">
            Classificação Consolidada ({sortedAndFiltered.length})
          </h2>
          <p className="text-xs text-white/55">
            Clique em qualquer coluna para ordenar · Aproveitamento considera
            apenas edições com jogos registrados (2009+).
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar jogador..."
            className="w-full rounded-xl border border-white/15 bg-black/45 py-2 pl-10 pr-4 text-sm text-white placeholder:text-white/40 focus:border-brand-red focus:outline-none"
          />
        </div>
      </div>

      {sortedAndFiltered.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-black/30 p-8 text-center text-sm text-white/55">
          Nenhum jogador encontrado com os filtros atuais.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-black/40 shadow-inner">
          <table className="min-w-full divide-y divide-white/10 text-left text-xs sm:text-sm">
            <thead className="bg-black/65 text-[11px] uppercase tracking-wider text-white/65">
              <tr>
                <th className="px-3 py-3.5 font-semibold">Pos</th>
                <th className="px-3 py-3.5 font-semibold">
                  <button
                    type="button"
                    onClick={() => handleSort("nome")}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    Jogador <SortIcon field="nome" />
                  </button>
                </th>
                <th className="px-3 py-3.5 text-center font-semibold">
                  <button
                    type="button"
                    onClick={() => handleSort("ouros")}
                    className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200"
                  >
                    Títulos 🏆 <SortIcon field="ouros" />
                  </button>
                </th>
                <th className="px-3 py-3.5 text-center font-semibold">
                  <button
                    type="button"
                    onClick={() => handleSort("pontosCampeonato")}
                    className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200"
                  >
                    Pts Camp. <SortIcon field="pontosCampeonato" />
                  </button>
                </th>
                <th className="px-3 py-3.5 text-center font-semibold">
                  <button
                    type="button"
                    onClick={() => handleSort("jogos")}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    Jogos <SortIcon field="jogos" />
                  </button>
                </th>
                <th className="px-3 py-3.5 text-center font-semibold">
                  <button
                    type="button"
                    onClick={() => handleSort("vitorias")}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    Vitórias <SortIcon field="vitorias" />
                  </button>
                </th>
                <th className="hidden px-3 py-3.5 text-center font-semibold sm:table-cell">
                  <button
                    type="button"
                    onClick={() => handleSort("derrotas")}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    Derrotas <SortIcon field="derrotas" />
                  </button>
                </th>
                <th className="px-3 py-3.5 text-center font-semibold">
                  <button
                    type="button"
                    onClick={() => handleSort("aproveitamento")}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    Aprov. % <SortIcon field="aproveitamento" />
                  </button>
                </th>
                <th className="px-3 py-3.5 text-center font-semibold">
                  <button
                    type="button"
                    onClick={() => handleSort("cortesEra")}
                    className="inline-flex items-center gap-1 hover:text-white"
                  >
                    <Scissors className="h-3 w-3 text-amber-400" /> Cortes{" "}
                    <SortIcon field="cortesEra" />
                  </button>
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-white/5 text-white/90">
              {sortedAndFiltered.map((p, idx) => {
                const pos = idx + 1;
                return (
                  <tr
                    key={p.jogador_id}
                    className={`transition-colors hover:bg-white/5 ${
                      pos === 1 && sortField === "pontosCampeonato" && sortDir === "desc"
                        ? "bg-amber-500/10"
                        : ""
                    }`}
                  >
                    <td className="whitespace-nowrap px-3 py-3 font-bold">
                      {pos === 1 ? (
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/40">
                          <Trophy className="h-3.5 w-3.5" />
                        </span>
                      ) : pos === 2 ? (
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-300/20 text-slate-200 ring-1 ring-slate-300/40">
                          <Medal className="h-3.5 w-3.5" />
                        </span>
                      ) : pos === 3 ? (
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-orange-400/20 text-orange-300 ring-1 ring-orange-400/40">
                          <Medal className="h-3.5 w-3.5" />
                        </span>
                      ) : (
                        <span className="pl-2 text-white/55">{pos}</span>
                      )}
                    </td>

                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        {onSelectPlayer ? (
                          <button
                            type="button"
                            onClick={() => onSelectPlayer(p.jogador_id)}
                            className="text-left font-semibold text-white underline-offset-4 transition hover:text-amber-300 hover:underline"
                          >
                            {p.nome}
                          </button>
                        ) : (
                          <span className="font-semibold text-white">
                            {p.nome}
                          </span>
                        )}
                        {!p.ativo && (
                          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-white/55">
                            Histórico
                          </span>
                        )}
                      </div>
                      {p.apelido && (
                        <div className="text-[11px] text-white/45">
                          {p.apelido}
                        </div>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-3 py-3 text-center">
                      {p.ouros > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-400/20 px-2 py-0.5 font-mono font-extrabold text-amber-300">
                          {p.ouros}
                        </span>
                      ) : (
                        <span className="text-white/35">0</span>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-3 py-3 text-center font-mono text-base font-extrabold text-amber-300">
                      {p.pontosCampeonato}
                    </td>

                    <td className="whitespace-nowrap px-3 py-3 text-center text-white/80">
                      {p.jogos > 0 ? p.jogos : "—"}
                    </td>

                    <td className="whitespace-nowrap px-3 py-3 text-center font-semibold text-white">
                      {p.jogos > 0 ? p.vitorias : "—"}
                    </td>

                    <td className="hidden whitespace-nowrap px-3 py-3 text-center text-white/60 sm:table-cell">
                      {p.jogos > 0 ? p.derrotas : "—"}
                    </td>

                    <td className="whitespace-nowrap px-3 py-3 text-center">
                      {p.aproveitamento !== null ? (
                        <span className="inline-block rounded-lg bg-emerald-500/15 px-2.5 py-0.5 font-bold text-emerald-300">
                          {formatPercent(p.aproveitamento)}
                        </span>
                      ) : (
                        <span className="text-white/40">—</span>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-3 py-3 text-center font-mono text-white/80">
                      {p.cortesEra}
                    </td>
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

