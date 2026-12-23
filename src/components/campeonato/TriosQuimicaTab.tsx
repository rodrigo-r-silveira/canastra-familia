"use client";

import { useMemo, useState } from "react";
import {
  Trophy,
  Flame,
  CloudRain,
  Users,
  ArrowUpDown,
  ArrowDown,
  ArrowUp,
} from "lucide-react";
import {
  computeTriosDestaques,
  type JogadorRef,
  type TrioStats,
} from "@/lib/analytics/canastraStats";
import { formatPercent, formatPoints } from "@/lib/utils/format";

type TrioSortField =
  | "jogos"
  | "vitorias"
  | "derrotas"
  | "aproveitamento"
  | "mediaPontos";

interface TriosQuimicaTabProps {
  trios: TrioStats[];
  onSelectPlayer: (jogadorId: string) => void;
}

function ClickableTrioNames({
  jogadores,
  onSelectPlayer,
}: {
  jogadores: JogadorRef[];
  onSelectPlayer: (jogadorId: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {jogadores.map((j) => (
        <button
          key={j.id}
          type="button"
          onClick={() => onSelectPlayer(j.id)}
          className="rounded-lg bg-white/10 px-2 py-0.5 text-xs font-bold text-white transition hover:bg-amber-400/25 hover:text-amber-200"
        >
          {j.nome}
        </button>
      ))}
    </div>
  );
}

export function TriosQuimicaTab({
  trios,
  onSelectPlayer,
}: TriosQuimicaTabProps) {
  const [minDoisJogos, setMinDoisJogos] = useState(false);
  const [sortField, setSortField] = useState<TrioSortField>("vitorias");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const destaques = useMemo(
    () => computeTriosDestaques(trios, minDoisJogos ? 2 : 1),
    [trios, minDoisJogos]
  );

  const sortedTrios = useMemo(() => {
    const base = minDoisJogos ? trios.filter((t) => t.jogos >= 2) : [...trios];
    const mul = sortDir === "desc" ? -1 : 1;
    base.sort((a, b) => {
      if (a[sortField] !== b[sortField]) {
        return (a[sortField] - b[sortField]) * mul;
      }
      if (b.aproveitamento !== a.aproveitamento) {
        return b.aproveitamento - a.aproveitamento;
      }
      return b.mediaPontos - a.mediaPontos;
    });
    return base;
  }, [trios, minDoisJogos, sortField, sortDir]);

  function handleSort(field: TrioSortField) {
    if (sortField === field) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortField(field);
      setSortDir("desc");
    }
  }

  function SortIcon({ field }: { field: TrioSortField }) {
    if (sortField !== field) {
      return <ArrowUpDown className="h-3 w-3 opacity-35" />;
    }
    return sortDir === "desc" ? (
      <ArrowDown className="h-3 w-3 text-amber-300" />
    ) : (
      <ArrowUp className="h-3 w-3 text-amber-300" />
    );
  }

  if (trios.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/15 bg-black/30 p-10 text-center">
        <Users className="mx-auto mb-3 h-8 w-8 text-emerald-400/70" />
        <p className="text-sm font-bold text-white">
          Aguardando mais partidas para formar estatísticas de trios
        </p>
        <p className="mt-1 text-xs text-white/55">
          Assim que partidas 3×3 forem finalizadas no app nesta edição, os trios
          mais vencedores, azarados e máquinas de pontos aparecerão aqui.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Barra de filtro mínimo 2 jogos */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-black/35 px-4 py-3 sm:flex-row sm:items-center">
        <div>
          <h3 className="flex items-center gap-2 text-base font-extrabold text-white">
            <Users className="h-4 w-4 text-emerald-400" />
            Análise de Trios 3×3 ({sortedTrios.length} formações)
          </h3>
          <p className="text-xs text-white/55">
            Combinações dos 3 jogadores normalizadas independentemente da ordem.
          </p>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs font-bold text-white/85">
          <input
            type="checkbox"
            checked={minDoisJogos}
            onChange={(e) => setMinDoisJogos(e.target.checked)}
            className="h-4 w-4 accent-amber-400"
          />
          Mínimo de 2 jogos juntos
        </label>
      </div>

      {/* 3 Cards de Destaque */}
      {destaques.totalTriosNoFiltro === 0 ? (
        <div className="rounded-2xl border border-dashed border-amber-400/30 bg-amber-400/5 p-6 text-center text-xs text-amber-200">
          Nenhum trio jogou 2 ou mais vezes junto nesta edição ainda.{" "}
          <button
            type="button"
            onClick={() => setMinDoisJogos(false)}
            className="font-extrabold underline hover:text-white"
          >
            Mostrar todos os trios (mín. 1 jogo)
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* 🏆 Trio Mais Vencedor */}
          <div className="rounded-2xl border border-amber-400/40 bg-gradient-to-br from-brand-dark via-brand-dark to-amber-500/15 p-5 shadow-card">
            <div className="mb-3 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
                <Trophy className="h-4 w-4" /> Trio Mais Vencedor
              </span>
              <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                Imbatível
              </span>
            </div>
            {destaques.maisVencedor ? (
              <>
                <ClickableTrioNames
                  jogadores={destaques.maisVencedor.jogadores}
                  onSelectPlayer={onSelectPlayer}
                />
                <div className="mt-4 flex items-baseline justify-between border-t border-white/10 pt-3">
                  <div>
                    <p className="font-mono text-2xl font-extrabold text-emerald-300">
                      {formatPercent(destaques.maisVencedor.aproveitamento)}
                    </p>
                    <p className="text-[11px] text-white/60">
                      {destaques.maisVencedor.vitorias}V −{" "}
                      {destaques.maisVencedor.derrotas}D (
                      {destaques.maisVencedor.jogos}J)
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-amber-300">
                      {formatPoints(destaques.maisVencedor.mediaPontos)}
                    </p>
                    <p className="text-[10px] text-white/50">média pts/jogo</p>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-xs text-white/50">Sem vitórias neste filtro.</p>
            )}
          </div>

          {/* 🍀 Trio Mais Azarado */}
          <div className="rounded-2xl border border-brand-red/40 bg-gradient-to-br from-brand-dark via-brand-dark to-brand-red/15 p-5 shadow-card">
            <div className="mb-3 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-rose-300">
                <CloudRain className="h-4 w-4" /> Trio Mais Azarado
              </span>
              <span className="rounded-full bg-brand-red/20 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                Zica da Mesa
              </span>
            </div>
            {destaques.maisAzarado ? (
              <>
                <ClickableTrioNames
                  jogadores={destaques.maisAzarado.jogadores}
                  onSelectPlayer={onSelectPlayer}
                />
                <div className="mt-4 flex items-baseline justify-between border-t border-white/10 pt-3">
                  <div>
                    <p className="font-mono text-2xl font-extrabold text-rose-300">
                      {destaques.maisAzarado.derrotas} derrota
                      {destaques.maisAzarado.derrotas === 1 ? "" : "s"}
                    </p>
                    <p className="text-[11px] text-white/60">
                      {destaques.maisAzarado.vitorias}V −{" "}
                      {destaques.maisAzarado.derrotas}D (
                      {formatPercent(destaques.maisAzarado.aproveitamento)})
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-white/80">
                      {formatPoints(destaques.maisAzarado.mediaPontos)}
                    </p>
                    <p className="text-[10px] text-white/50">média pts/jogo</p>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-xs text-white/50">
                Nenhuma derrota acumulada neste filtro.
              </p>
            )}
          </div>

          {/* 🔥 Trio Máquina de Pontos */}
          <div className="rounded-2xl border border-emerald-400/40 bg-gradient-to-br from-brand-dark via-brand-dark to-emerald-500/15 p-5 shadow-card">
            <div className="mb-3 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                <Flame className="h-4 w-4" /> Máquina de Pontos
              </span>
              <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                Maior Média
              </span>
            </div>
            {destaques.maquinaPontos ? (
              <>
                <ClickableTrioNames
                  jogadores={destaques.maquinaPontos.jogadores}
                  onSelectPlayer={onSelectPlayer}
                />
                <div className="mt-4 flex items-baseline justify-between border-t border-white/10 pt-3">
                  <div>
                    <p className="font-mono text-2xl font-extrabold text-amber-300">
                      {formatPoints(destaques.maquinaPontos.mediaPontos)}
                    </p>
                    <p className="text-[11px] text-white/60">
                      média de pontos por partida
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-emerald-300">
                      {formatPoints(destaques.maquinaPontos.melhorPlacar)}
                    </p>
                    <p className="text-[10px] text-white/50">melhor placar</p>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-xs text-white/50">Sem dados neste filtro.</p>
            )}
          </div>
        </div>
      )}

      {/* Tabela Completa de Trios Formados */}
      {sortedTrios.length > 0 && (
        <div className="rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-5">
          <h4 className="mb-3 text-base font-extrabold text-white">
            Tabela Completa de Trios Formados
          </h4>
          <div className="overflow-x-auto rounded-xl border border-white/10 bg-black/40">
            <table className="min-w-full divide-y divide-white/10 text-left text-xs sm:text-sm">
              <thead className="bg-black/65 text-[11px] uppercase tracking-wider text-white/65">
                <tr>
                  <th className="px-3 py-3 font-semibold">Trio (3×3)</th>
                  <th className="px-3 py-3 text-center font-semibold">
                    <button
                      type="button"
                      onClick={() => handleSort("jogos")}
                      className="inline-flex items-center gap-1 hover:text-white"
                    >
                      Jogos <SortIcon field="jogos" />
                    </button>
                  </th>
                  <th className="px-3 py-3 text-center font-semibold">
                    <button
                      type="button"
                      onClick={() => handleSort("vitorias")}
                      className="inline-flex items-center gap-1 hover:text-white"
                    >
                      V <SortIcon field="vitorias" />
                    </button>
                  </th>
                  <th className="px-3 py-3 text-center font-semibold">
                    <button
                      type="button"
                      onClick={() => handleSort("derrotas")}
                      className="inline-flex items-center gap-1 hover:text-white"
                    >
                      D <SortIcon field="derrotas" />
                    </button>
                  </th>
                  <th className="px-3 py-3 text-center font-semibold">
                    <button
                      type="button"
                      onClick={() => handleSort("aproveitamento")}
                      className="inline-flex items-center gap-1 hover:text-white"
                    >
                      % <SortIcon field="aproveitamento" />
                    </button>
                  </th>
                  <th className="px-3 py-3 text-right font-semibold">
                    <button
                      type="button"
                      onClick={() => handleSort("mediaPontos")}
                      className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200"
                    >
                      Média Pts <SortIcon field="mediaPontos" />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-white/90">
                {sortedTrios.map((t) => (
                  <tr key={t.trioKey} className="hover:bg-white/5">
                    <td className="px-3 py-3">
                      <ClickableTrioNames
                        jogadores={t.jogadores}
                        onSelectPlayer={onSelectPlayer}
                      />
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-center font-semibold">
                      {t.jogos}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-center font-bold text-emerald-300">
                      {t.vitorias}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-center text-rose-300">
                      {t.derrotas}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-center">
                      <span className="rounded-lg bg-white/10 px-2 py-0.5 font-mono font-bold text-white">
                        {formatPercent(t.aproveitamento)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-mono font-bold text-amber-300">
                      {formatPoints(t.mediaPontos)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

