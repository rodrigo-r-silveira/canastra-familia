"use client";

import { useMemo, useState } from "react";
import {
  Search,
  Check,
  Dices,
  RefreshCw,
  Scissors,
  PlayCircle,
  ArrowLeft,
  Sparkles,
  Users,
} from "lucide-react";
import type { JogadorSimplificado } from "@/types/domain";
import { Modal } from "@/components/ui/Modal";
import { getInitials, normalizeText } from "@/lib/utils/format";

export interface SorteioResultado {
  equipe1: JogadorSimplificado[];
  equipe2: JogadorSimplificado[];
  cortador: JogadorSimplificado;
  cortadorEquipe: 1 | 2;
}

interface SorteioModalProps {
  open: boolean;
  onClose: () => void;
  jogadores: JogadorSimplificado[];
  submitting: boolean;
  onConfirmAndStart: (resultado: SorteioResultado) => Promise<void>;
}

/**
 * Gera inteiro aleatório uniforme em [0, maxExclusive) usando Web Crypto API
 * (com fallback seguro para Math.random), sem viés de módulo.
 */
function secureRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.getRandomValues === "function"
  ) {
    const buf = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
    let val = 0;
    do {
      crypto.getRandomValues(buf);
      val = buf[0] ?? 0;
    } while (val >= limit);
    return val % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

/**
 * Embaralhamento imparcial de Fisher-Yates.
 */
function fisherYatesShuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

function executarSorteio(
  selecionados: readonly JogadorSimplificado[]
): SorteioResultado {
  const embaralhados = fisherYatesShuffle(selecionados);
  const equipe1 = embaralhados.slice(0, 3);
  const equipe2 = embaralhados.slice(3, 6);
  const cortadorIdx = secureRandomInt(6);
  const cortador = embaralhados[cortadorIdx]!;
  const cortadorEquipe: 1 | 2 = cortadorIdx < 3 ? 1 : 2;
  return { equipe1, equipe2, cortador, cortadorEquipe };
}

export function SorteioModal({
  open,
  onClose,
  jogadores,
  submitting,
  onConfirmAndStart,
}: SorteioModalProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [resultado, setResultado] = useState<SorteioResultado | null>(null);
  const [drawCount, setDrawCount] = useState(0);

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

  const selectedJogadores = useMemo(() => {
    const map = new Map(jogadores.map((j) => [j.id, j]));
    return selectedIds
      .map((id) => map.get(id))
      .filter((j): j is JogadorSimplificado => Boolean(j));
  }, [jogadores, selectedIds]);

  function handleClose() {
    if (submitting) return;
    setStep(1);
    setSearch("");
    setResultado(null);
    onClose();
  }

  function togglePlayer(id: string) {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 6) return prev;
      return [...prev, id];
    });
  }

  function handleSortear() {
    if (selectedJogadores.length !== 6) return;
    const novo = executarSorteio(selectedJogadores);
    setResultado(novo);
    setDrawCount((c) => c + 1);
    setStep(2);
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={
        step === 1
          ? "Sorteio de Trios (Beta)"
          : "Resultado do Sorteio (Beta)"
      }
      subtitle={
        step === 1
          ? "Escolha exatamente 6 jogadores da mesa para sortear as duas equipes e quem começa cortando."
          : "Trios e cortador inicial definidos de forma imparcial."
      }
      maxWidthClass="max-w-2xl"
    >
      {step === 1 ? (
        <div className="space-y-4">
          {/* Barra de busca + Contador Selecionados: X / 6 */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrar jogador por nome ou apelido..."
                className="w-full rounded-xl border border-white/15 bg-black/50 py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-white/40 focus:border-brand-action focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-2 sm:justify-end">
              <span
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold ${selectedIds.length === 6
                    ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-300"
                    : "border-amber-400/35 bg-amber-400/10 text-amber-200"
                  }`}
              >
                <Users className="h-3.5 w-3.5" />
                Selecionados: {selectedIds.length} / 6
              </span>
              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="rounded-lg border border-white/15 px-2.5 py-2 text-xs font-semibold text-white/65 transition hover:bg-white/10 hover:text-white"
                >
                  Limpar
                </button>
              )}
            </div>
          </div>

          {/* Grade de seleção em ordem alfabética */}
          <div className="grid max-h-[340px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
            {filteredJogadores.map((j) => {
              const isSelected = selectedIds.includes(j.id);
              const isDisabled = !isSelected && selectedIds.length >= 6;
              const primaryLabel = j.apelido ? j.apelido : j.nome;
              const subtitleLabel = j.apelido ? j.nome : null;

              return (
                <button
                  key={j.id}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => togglePlayer(j.id)}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition ${isSelected
                      ? "border-brand-action bg-brand-action/20 text-white shadow-sm"
                      : isDisabled
                        ? "cursor-not-allowed border-white/5 bg-white/[0.03] text-white/30"
                        : "border-white/10 bg-brand-surface text-white/90 hover:border-white/30 hover:bg-brand-surface-elevated"
                    }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${isSelected
                          ? "bg-brand-action text-black"
                          : "bg-white/10 text-white/75"
                        }`}
                    >
                      {getInitials(primaryLabel)}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate font-semibold">
                        {primaryLabel}
                      </div>
                      {subtitleLabel && (
                        <div className="truncate text-xs text-white/55">
                          {subtitleLabel}
                        </div>
                      )}
                    </div>
                  </div>

                  {isSelected && (
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-action text-black">
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                    </span>
                  )}
                </button>
              );
            })}

            {filteredJogadores.length === 0 && (
              <p className="col-span-full py-8 text-center text-sm text-white/50">
                Nenhum jogador encontrado para &ldquo;{search}&rdquo;.
              </p>
            )}
          </div>

          {/* Rodapé Etapa 1 */}
          <div className="flex flex-col-reverse gap-2.5 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={handleClose}
              className="rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold text-white/75 transition hover:bg-white/10 hover:text-white"
            >
              Cancelar
            </button>

            <button
              type="button"
              disabled={selectedIds.length !== 6}
              onClick={handleSortear}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-action px-6 py-2.5 text-sm font-extrabold text-black shadow-lg transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Dices className="h-4 w-4" />
              Sortear Trios
            </button>
          </div>
        </div>
      ) : resultado ? (
        <div className="space-y-5">
          {/* Destaque Especial: Quem começa cortando */}
          <div className="rounded-2xl border border-amber-400/50 bg-gradient-to-r from-amber-500/20 via-amber-400/15 to-emerald-500/10 p-4 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/25 text-amber-300 ring-1 ring-amber-400/45">
                  <Scissors className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    ✂️ Começa cortando
                  </p>
                  <p className="text-lg font-extrabold text-white">
                    {resultado.cortador.nome}
                    {resultado.cortador.apelido && (
                      <span className="ml-1.5 text-sm font-semibold text-amber-200/80">
                        ({resultado.cortador.apelido})
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-extrabold ${resultado.cortadorEquipe === 1
                    ? "bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/40"
                    : "bg-amber-400/25 text-amber-200 ring-1 ring-amber-400/40"
                  }`}
              >
                Equipe {resultado.cortadorEquipe}
              </span>
            </div>
          </div>

          {/* Cards dos 2 Trios Sorteados */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {(
              [
                {
                  num: 1 as const,
                  titulo: "Equipe 1",
                  jogadores: resultado.equipe1,
                  accent:
                    "border-emerald-400/45 bg-emerald-500/10 text-emerald-300",
                  avatar: "bg-emerald-400 text-black",
                },
                {
                  num: 2 as const,
                  titulo: "Equipe 2",
                  jogadores: resultado.equipe2,
                  accent: "border-amber-400/45 bg-amber-400/10 text-amber-300",
                  avatar: "bg-amber-400 text-black",
                },
              ] as const
            ).map((team) => (
              <div
                key={team.num}
                className={`rounded-2xl border p-4 ${team.accent}`}
              >
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wider">
                    <Sparkles className="h-4 w-4" />
                    {team.titulo}
                  </h4>
                  <span className="rounded-full bg-black/35 px-2 py-0.5 text-[10px] font-bold text-white/75">
                    3 jogadores
                  </span>
                </div>

                <ul className="space-y-2">
                  {team.jogadores.map((j) => {
                    const isCutter = j.id === resultado.cortador.id;
                    return (
                      <li
                        key={j.id}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${isCutter
                            ? "border-amber-400/60 bg-black/55"
                            : "border-white/10 bg-black/40"
                          }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${team.avatar}`}
                          >
                            {getInitials(j.apelido ?? j.nome)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-white">
                              {j.nome}
                            </p>
                            {j.apelido && (
                              <p className="truncate text-[11px] text-white/55">
                                {j.apelido}
                              </p>
                            )}
                          </div>
                        </div>
                        {isCutter && (
                          <span
                            title="Começa cortando o baralho"
                            className="inline-flex shrink-0 items-center gap-1 rounded-md bg-amber-400/25 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-200"
                          >
                            <Scissors className="h-3 w-3" /> Corta
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between text-[11px] text-white/50">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1 font-semibold text-white/65 transition hover:text-white disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Alterar os 6 jogadores
            </button>
            <span>Sorteio #{drawCount}</span>
          </div>

          {/* Rodapé Etapa 2 */}
          <div className="flex flex-col-reverse gap-2.5 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              disabled={submitting}
              onClick={handleSortear}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/15 disabled:opacity-40"
            >
              <RefreshCw className="h-4 w-4" />
              Sortear Novamente
            </button>

            <button
              type="button"
              disabled={submitting}
              onClick={() => onConfirmAndStart(resultado)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-action px-6 py-3 text-sm font-extrabold text-black shadow-lg transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <PlayCircle className="h-4 w-4" />
              {submitting
                ? "Iniciando partida..."
                : "Continuar e Iniciar Partida"}
            </button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

