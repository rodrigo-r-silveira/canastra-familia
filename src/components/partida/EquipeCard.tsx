"use client";

import { Plus, Trophy, Scissors, Pencil } from "lucide-react";
import type { RodadaPartida, TimePartidaCompleto } from "@/types/domain";
import { formatPoints } from "@/lib/utils/format";

interface EquipeCardProps {
  time: TimePartidaCompleto;
  isWinner: boolean;
  isMatchLive: boolean;
  canEdit: boolean;
  proximaRodada: number;
  aguardandoOutraEquipe: boolean;
  outraEquipeNome: string;
  metaVitoria: number;
  minVitoriaAntecipada: number;
  onAddRodada: () => void;
  onEditRodada: (rodada: RodadaPartida) => void;
  onDeclareEarlyWinner: () => void;
}

export function EquipeCard({
  time,
  isWinner,
  isMatchLive,
  canEdit,
  proximaRodada,
  aguardandoOutraEquipe,
  outraEquipeNome,
  metaVitoria,
  minVitoriaAntecipada,
  onAddRodada,
  onEditRodada,
  onDeclareEarlyWinner,
}: EquipeCardProps) {
  const progress = Math.min(
    100,
    Math.max(0, (time.total_pontos / Math.max(1, metaVitoria)) * 100)
  );
  const accentBorder =
    time.numero_time === 1 ? "border-brand-action/45" : "border-brand-red/45";
  const accentBar =
    time.numero_time === 1 ? "bg-brand-action" : "bg-brand-red";

  const jogadorById = new Map(time.jogadores.map((j) => [j.id, j.nome]));

  return (
    <div
      className={`flex flex-col rounded-3xl border-2 bg-brand-dark/95 p-5 shadow-felt transition sm:p-6 ${isWinner ? "border-amber-400 ring-2 ring-amber-400/30" : accentBorder
        }`}
    >
      {/* Cabeçalho da equipe */}
      <div className="text-center">
        <div className="flex items-center justify-center gap-2">
          <h2 className="text-2xl font-extrabold text-white sm:text-3xl">
            {time.nome}
          </h2>
          {isWinner && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-xs font-bold text-amber-300">
              <Trophy className="h-3.5 w-3.5" /> Vencedora
            </span>
          )}
        </div>

        <p className="mt-1.5 text-xs font-medium text-white/65 sm:text-sm">
          {time.jogadores.map((j) => j.nome).join(" · ")}
        </p>

        {/* Placar principal */}
        <div className="my-5">
          <div className="font-mono text-6xl font-extrabold tracking-tight text-white sm:text-7xl">
            {formatPoints(time.total_pontos)}
          </div>
          <div className="mx-auto mt-3 max-w-xs">
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full rounded-full transition-all duration-500 ${isWinner ? "bg-amber-400" : accentBar
                  }`}
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="mt-1 text-[11px] text-white/45">
              {Math.round(progress)}% da meta de {formatPoints(metaVitoria)} pts
            </p>
          </div>
        </div>

        {/* Botões de ação (somente Marcador ou Admin) */}
        {canEdit && isMatchLive && (
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={aguardandoOutraEquipe}
              onClick={onAddRodada}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-action px-4 py-3 text-sm font-bold text-black shadow-lg transition hover:bg-emerald-400 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-white/15 disabled:text-white/50 disabled:shadow-none"
            >
              <Plus className="h-5 w-5" />
              {aguardandoOutraEquipe
                ? `Aguardando pontuação de ${outraEquipeNome}`
                : `Inserir Pontuação (Rodada ${proximaRodada})`}
            </button>

            {time.total_pontos > minVitoriaAntecipada && (
              <button
                type="button"
                onClick={onDeclareEarlyWinner}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/50 bg-amber-500/15 px-4 py-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25"
              >
                <Trophy className="h-4 w-4" />
                Marcar como Vencedor (Vitória Antecipada)
              </button>
            )}
          </div>
        )}
      </div>

      {/* Histórico de Rodadas */}
      <div className="mt-6 flex-1 border-t border-white/10 pt-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold uppercase tracking-wider text-white/75">
            Histórico de Rodadas
          </h3>
          <span className="text-xs text-white/45">
            {time.rodadas.length} registro{time.rodadas.length === 1 ? "" : "s"}
          </span>
        </div>

        {time.rodadas.length === 0 ? (
          <p className="rounded-xl bg-black/30 py-6 text-center text-xs text-white/45">
            Nenhuma rodada registrada ainda.
          </p>
        ) : (
          <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {time.rodadas.map((r) => {
              const corteNome = r.corte_jogador_id
                ? jogadorById.get(r.corte_jogador_id)
                : null;
              return (
                <li
                  key={r.id}
                  onClick={() => {
                    if (canEdit) onEditRodada(r);
                  }}
                  className={`rounded-xl border border-white/10 bg-black/40 p-3 text-left transition ${canEdit
                      ? "cursor-pointer hover:border-white/30 hover:bg-black/60"
                      : ""
                    }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white">
                        Rodada {r.numero_rodada}
                      </span>
                      {!r.pontuacao_lancada && (
                        <span className="rounded-md bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          Aguardando pts
                        </span>
                      )}
                      {r.pontos_corte > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                          <Scissors className="h-3 w-3" /> +{r.pontos_corte}
                          {corteNome ? ` (${corteNome})` : ""}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-extrabold text-emerald-300">
                        {formatPoints(r.total_rodada)} pts
                      </span>
                      {canEdit && (
                        <Pencil className="h-3.5 w-3.5 text-white/45" />
                      )}
                    </div>
                  </div>

                  <p className="mt-1 text-xs text-white/55">
                    Canastras: {formatPoints(r.pontos_canastra)} · Cartas:{" "}
                    {formatPoints(r.pontos_cartas)}
                    {r.pontos_corte > 0 ? ` · Corte: ${r.pontos_corte}` : ""}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

