"use client";

import { useMemo, useState } from "react";
import { Search, UserPlus, X, Check } from "lucide-react";
import type { JogadorSimplificado } from "@/types/domain";
import { getInitials, normalizeText } from "@/lib/utils/format";

interface PlayerPickerProps {
  jogadores: JogadorSimplificado[];
  time1Ids: string[];
  time2Ids: string[];
  time1Nome: string;
  time2Nome: string;
  onChangeTime1Ids: (ids: string[]) => void;
  onChangeTime2Ids: (ids: string[]) => void;
  onChangeTime1Nome: (nome: string) => void;
  onChangeTime2Nome: (nome: string) => void;
}

export function PlayerPicker({
  jogadores,
  time1Ids,
  time2Ids,
  time1Nome,
  time2Nome,
  onChangeTime1Ids,
  onChangeTime2Ids,
  onChangeTime1Nome,
  onChangeTime2Nome,
}: PlayerPickerProps) {
  const [search, setSearch] = useState("");
  const [activeTeam, setActiveTeam] = useState<1 | 2>(1);

  // Ordenação alfabética garantida (regra herdada do Django & Flutter)
  const sortedJogadores = useMemo(() => {
    return [...jogadores].sort((a, b) =>
      a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" })
    );
  }, [jogadores]);

  const filteredJogadores = useMemo(() => {
    const q = normalizeText(search);
    if (!q) return sortedJogadores;
    return sortedJogadores.filter(
      (j) =>
        normalizeText(j.nome).includes(q) ||
        (j.apelido ? normalizeText(j.apelido).includes(q) : false)
    );
  }, [sortedJogadores, search]);

  const jogadorMap = useMemo(() => {
    return new Map(jogadores.map((j) => [j.id, j]));
  }, [jogadores]);

  function togglePlayer(jogadorId: string) {
    if (time1Ids.includes(jogadorId)) {
      onChangeTime1Ids(time1Ids.filter((id) => id !== jogadorId));
      return;
    }
    if (time2Ids.includes(jogadorId)) {
      onChangeTime2Ids(time2Ids.filter((id) => id !== jogadorId));
      return;
    }

    if (activeTeam === 1) {
      if (time1Ids.length < 3) {
        const next = [...time1Ids, jogadorId];
        onChangeTime1Ids(next);
        if (next.length === 3 && time2Ids.length < 3) {
          setActiveTeam(2);
        }
      }
    } else {
      if (time2Ids.length < 3) {
        const next = [...time2Ids, jogadorId];
        onChangeTime2Ids(next);
        if (next.length === 3 && time1Ids.length < 3) {
          setActiveTeam(1);
        }
      }
    }
  }

  return (
    <div className="space-y-6">
      {/* Cards dos dois times */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Equipe 1 */}
        <div
          onClick={() => setActiveTeam(1)}
          className={`cursor-pointer rounded-2xl border-2 p-4 transition-all ${
            activeTeam === 1
              ? "border-brand-action bg-brand-surface-elevated shadow-card"
              : "border-white/10 bg-brand-surface/80 hover:border-white/25"
          }`}
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <input
              type="text"
              value={time1Nome}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => onChangeTime1Nome(e.target.value)}
              maxLength={40}
              aria-label="Nome da Equipe 1"
              className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-1.5 text-base font-bold text-white focus:border-brand-action focus:outline-none"
            />
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
                time1Ids.length === 3
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "bg-white/10 text-white/75"
              }`}
            >
              {time1Ids.length}/3
            </span>
          </div>

          <div className="space-y-2">
            {time1Ids.length === 0 ? (
              <p className="rounded-lg border border-dashed border-white/15 py-5 text-center text-xs text-white/45">
                Toque nos jogadores abaixo para adicionar à Equipe 1
              </p>
            ) : (
              time1Ids.map((id) => {
                const j = jogadorMap.get(id);
                if (!j) return null;
                return (
                  <div
                    key={id}
                    className="flex items-center justify-between rounded-xl bg-black/45 px-3 py-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-action/20 text-xs font-bold text-emerald-300">
                        {getInitials(j.nome)}
                      </span>
                      <span className="text-sm font-medium text-white">
                        {j.nome}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onChangeTime1Ids(time1Ids.filter((x) => x !== id));
                      }}
                      className="rounded-lg p-1 text-white/50 hover:bg-brand-red/20 hover:text-brand-red"
                      aria-label={`Remover ${j.nome}`}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Equipe 2 */}
        <div
          onClick={() => setActiveTeam(2)}
          className={`cursor-pointer rounded-2xl border-2 p-4 transition-all ${
            activeTeam === 2
              ? "border-brand-red bg-brand-surface-elevated shadow-card"
              : "border-white/10 bg-brand-surface/80 hover:border-white/25"
          }`}
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <input
              type="text"
              value={time2Nome}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => onChangeTime2Nome(e.target.value)}
              maxLength={40}
              aria-label="Nome da Equipe 2"
              className="w-full rounded-lg border border-white/15 bg-black/40 px-3 py-1.5 text-base font-bold text-white focus:border-brand-red focus:outline-none"
            />
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
                time2Ids.length === 3
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "bg-white/10 text-white/75"
              }`}
            >
              {time2Ids.length}/3
            </span>
          </div>

          <div className="space-y-2">
            {time2Ids.length === 0 ? (
              <p className="rounded-lg border border-dashed border-white/15 py-5 text-center text-xs text-white/45">
                Toque nos jogadores abaixo para adicionar à Equipe 2
              </p>
            ) : (
              time2Ids.map((id) => {
                const j = jogadorMap.get(id);
                if (!j) return null;
                return (
                  <div
                    key={id}
                    className="flex items-center justify-between rounded-xl bg-black/45 px-3 py-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-red/20 text-xs font-bold text-red-300">
                        {getInitials(j.nome)}
                      </span>
                      <span className="text-sm font-medium text-white">
                        {j.nome}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onChangeTime2Ids(time2Ids.filter((x) => x !== id));
                      }}
                      className="rounded-lg p-1 text-white/50 hover:bg-brand-red/20 hover:text-brand-red"
                      aria-label={`Remover ${j.nome}`}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Seletor alfabético com busca */}
      <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
        <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <UserPlus className="h-4 w-4 text-emerald-400" />
            <span>
              Selecionando para:{" "}
              <strong
                className={
                  activeTeam === 1 ? "text-emerald-300" : "text-red-400"
                }
              >
                {activeTeam === 1 ? time1Nome : time2Nome}
              </strong>
            </span>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTeam(1)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                activeTeam === 1
                  ? "bg-brand-action text-black"
                  : "bg-white/10 text-white/75 hover:bg-white/15"
              }`}
            >
              Equipe 1 ({time1Ids.length}/3)
            </button>
            <button
              type="button"
              onClick={() => setActiveTeam(2)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                activeTeam === 2
                  ? "bg-brand-red text-white"
                  : "bg-white/10 text-white/75 hover:bg-white/15"
              }`}
            >
              Equipe 2 ({time2Ids.length}/3)
            </button>
          </div>
        </div>

        <div className="relative mb-3">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar jogador em ordem alfabética..."
            className="w-full rounded-xl border border-white/15 bg-brand-dark py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-white/40 focus:border-brand-action focus:outline-none"
          />
        </div>

        <div className="grid max-h-72 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
          {filteredJogadores.map((j) => {
            const inT1 = time1Ids.includes(j.id);
            const inT2 = time2Ids.includes(j.id);
            const teamFull =
              !inT1 &&
              !inT2 &&
              ((activeTeam === 1 && time1Ids.length >= 3) ||
                (activeTeam === 2 && time2Ids.length >= 3));

            return (
              <button
                key={j.id}
                type="button"
                disabled={teamFull}
                onClick={() => togglePlayer(j.id)}
                className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left text-sm transition ${
                  inT1
                    ? "border-brand-action bg-brand-action/20 text-white"
                    : inT2
                    ? "border-brand-red bg-brand-red/20 text-white"
                    : teamFull
                    ? "cursor-not-allowed border-white/5 bg-white/5 text-white/30"
                    : "border-white/10 bg-brand-surface text-white/90 hover:border-white/30 hover:bg-brand-surface-elevated"
                }`}
              >
                <div className="min-w-0 truncate">
                  <div className="truncate font-semibold">{j.nome}</div>
                  {j.apelido && (
                    <div className="truncate text-xs text-white/55">
                      {j.apelido}
                    </div>
                  )}
                </div>
                {inT1 ? (
                  <span className="ml-2 inline-flex shrink-0 items-center gap-1 rounded-md bg-brand-action px-1.5 py-0.5 text-[10px] font-bold text-black">
                    <Check className="h-3 w-3" /> E1
                  </span>
                ) : inT2 ? (
                  <span className="ml-2 inline-flex shrink-0 items-center gap-1 rounded-md bg-brand-red px-1.5 py-0.5 text-[10px] font-bold text-white">
                    <Check className="h-3 w-3" /> E2
                  </span>
                ) : null}
              </button>
            );
          })}

          {filteredJogadores.length === 0 && (
            <p className="col-span-full py-6 text-center text-sm text-white/50">
              Nenhum jogador encontrado para &ldquo;{search}&rdquo;.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

