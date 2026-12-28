"use client";

import { useState } from "react";
import { Grid3X3, Info } from "lucide-react";
import type {
  HallEdicao,
  HallEdicaoCell,
  HallPlayerSummary,
} from "@/lib/analytics/hallDaFama";
import { formatPercent } from "@/lib/utils/format";

interface MapaParticipacaoHeatmapProps {
  edicoes: HallEdicao[];
  jogadores: HallPlayerSummary[];
  onSelectPlayer?: (jogadorId: string) => void;
}

interface ActiveCellInfo {
  jogadorNome: string;
  ano: number;
  cell: HallEdicaoCell | null;
}

export function MapaParticipacaoHeatmap({
  edicoes,
  jogadores,
  onSelectPlayer,
}: MapaParticipacaoHeatmapProps) {
  const [activeInfo, setActiveInfo] = useState<ActiveCellInfo | null>(null);

  if (edicoes.length === 0 || jogadores.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/15 bg-black/30 p-8 text-center text-xs text-white/55">
        Sem dados suficientes para montar o Mapa de Participação neste filtro.
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-white">
            <Grid3X3 className="h-5 w-5 text-emerald-400" />
            Mapa de Participação ({edicoes[0]?.ano} –{" "}
            {edicoes[edicoes.length - 1]?.ano})
          </h3>
          <p className="mt-0.5 text-xs text-white/60">
            Passe o mouse ou toque em qualquer célula para ver os detalhes da
            edição.
          </p>
        </div>

        {/* Legenda */}
        <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-2 py-0.5 text-black">
            1º Ouro
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/50 bg-emerald-700 px-2 py-0.5 text-white">
            2º / 3º Pódio
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/30 bg-emerald-500/35 px-2 py-0.5 text-emerald-100">
            Pontuou
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-zinc-700/80 px-2 py-0.5 text-zinc-200">
            Abaixo do corte
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-dashed border-white/20 bg-black/30 px-2 py-0.5 text-white/45">
            Não jogou
          </span>
        </div>
      </div>

      {/* Painel de detalhe da célula selecionada / hovered (ótimo no mobile e desktop) */}
      <div className="mt-4 min-h-[54px] rounded-xl border border-white/10 bg-brand-dark/90 px-4 py-2.5 text-xs">
        {activeInfo ? (
          activeInfo.cell ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-bold text-white">
                  {activeInfo.jogadorNome}
                </span>{" "}
                <span className="text-amber-300">· {activeInfo.ano}</span>
                {activeInfo.cell.posicao !== null && (
                  <span className="ml-2 rounded bg-white/10 px-1.5 py-0.5 font-bold text-white">
                    {activeInfo.cell.posicao}º lugar
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3 text-white/80">
                <span>
                  Pts Camp.:{" "}
                  <strong className="text-amber-300">
                    {activeInfo.cell.pontos_campeonato}
                  </strong>
                </span>
                {activeInfo.cell.jogos > 0 ? (
                  <>
                    <span>
                      Jogos: <strong>{activeInfo.cell.jogos}</strong> (
                      {activeInfo.cell.vitorias}V · {activeInfo.cell.derrotas}D)
                    </span>
                    <span className="text-emerald-300 font-bold">
                      {formatPercent(
                        (activeInfo.cell.vitorias / activeInfo.cell.jogos) * 100
                      )}
                    </span>
                  </>
                ) : (
                  <span className="text-white/50">
                    Edição sem contagem de jogos
                  </span>
                )}
                {activeInfo.ano >= 2014 && (
                  <span>
                    Cortes: <strong>{activeInfo.cell.cortes}</strong>
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between text-white/60">
              <span>
                <strong className="text-white">{activeInfo.jogadorNome}</strong>{" "}
                · {activeInfo.ano}
              </span>
              <span>Não participou desta edição</span>
            </div>
          )
        ) : (
          <div className="flex items-center gap-2 text-white/50">
            <Info className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              Passe o cursor ou toque em uma célula da grade para inspecionar
              posição, jogos, vitórias e pontos daquele ano.
            </span>
          </div>
        )}
      </div>

      {/* Grade rolável horizontalmente com coluna de jogador fixa */}
      <div className="mt-4 overflow-x-auto pb-2">
        <div
          className="inline-grid gap-1.5"
          style={{
            gridTemplateColumns: `minmax(145px, 180px) repeat(${edicoes.length}, minmax(44px, 1fr))`,
          }}
        >
          {/* Header */}
          <div className="sticky left-0 z-10 flex items-center rounded-lg bg-brand-dark px-2.5 py-2 text-[11px] font-bold uppercase tracking-wider text-white/65">
            Jogador
          </div>
          {edicoes.map((ed) => (
            <div
              key={ed.id}
              className="flex items-center justify-center rounded-lg bg-black/50 py-2 font-mono text-[11px] font-bold text-white/75"
              title={ed.nome}
            >
              {ed.ano}
            </div>
          ))}

          {/* Linhas de Jogadores */}
          {jogadores.map((j) => (
            <div key={j.jogador_id} className="contents">
              <div className="sticky left-0 z-10 flex items-center justify-between gap-1.5 rounded-lg border border-white/5 bg-brand-dark px-2.5 py-1.5 text-xs font-semibold text-white">
                {onSelectPlayer ? (
                  <button
                    type="button"
                    onClick={() => onSelectPlayer(j.jogador_id)}
                    className="flex min-w-0 items-center gap-1 truncate text-left underline-offset-4 transition hover:text-amber-300 hover:underline"
                    title={
                      j.status === "LENDA"
                        ? `${j.nome} — ★ LENDA ★ (abrir ficha)`
                        : `Abrir ficha de ${j.nome}`
                    }
                  >
                    {j.status === "LENDA" && (
                      <span className="shrink-0 text-amber-300">★</span>
                    )}
                    <span className="truncate">{j.nome}</span>
                  </button>
                ) : (
                  <span className="flex min-w-0 items-center gap-1 truncate" title={j.nome}>
                    {j.status === "LENDA" && (
                      <span className="shrink-0 text-amber-300">★</span>
                    )}
                    <span className="truncate">{j.nome}</span>
                  </span>
                )}
                <span className="shrink-0 font-mono text-[10px] font-bold text-amber-300/90">
                  {j.pontosCampeonato}
                </span>
              </div>

              {edicoes.map((ed) => {
                const cell = j.porEdicao[ed.id] ?? null;

                let cellClass =
                  "border border-dashed border-white/10 bg-black/25 text-white/20";
                let label = "—";

                if (cell) {
                  if (cell.posicao === 1) {
                    cellClass =
                      "bg-amber-400 text-black font-extrabold shadow-sm shadow-amber-400/40 ring-1 ring-amber-200";
                    label = "1º";
                  } else if (cell.posicao === 2 || cell.posicao === 3) {
                    cellClass =
                      "border border-emerald-400/50 bg-emerald-700 text-white font-bold";
                    label = `${cell.posicao}º`;
                  } else if (cell.pontos_campeonato > 0) {
                    cellClass =
                      "border border-emerald-400/30 bg-emerald-500/35 text-emerald-100 font-semibold";
                    label = String(cell.pontos_campeonato);
                  } else if (!cell.elegivel_ranking && cell.jogos > 0) {
                    cellClass =
                      "border border-white/10 bg-zinc-700/75 text-zinc-200 font-medium";
                    label = "•";
                  } else {
                    cellClass =
                      "border border-white/10 bg-zinc-800/70 text-zinc-300";
                    label = "0";
                  }
                }

                const isSelected =
                  activeInfo?.jogadorNome === j.nome &&
                  activeInfo?.ano === ed.ano;

                return (
                  <button
                    key={`${j.jogador_id}-${ed.id}`}
                    type="button"
                    onMouseEnter={() =>
                      setActiveInfo({ jogadorNome: j.nome, ano: ed.ano, cell })
                    }
                    onClick={() =>
                      setActiveInfo({ jogadorNome: j.nome, ano: ed.ano, cell })
                    }
                    className={`flex h-9 items-center justify-center rounded-lg text-xs transition ${cellClass} ${
                      isSelected ? "scale-105 ring-2 ring-white" : "hover:brightness-110"
                    }`}
                    aria-label={`${j.nome} em ${ed.ano}`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

