"use client";

import { useEffect, useMemo, useState } from "react";
import { Scissors, AlertCircle, Search, Info } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import type { JogadorSimplificado, TimePartidaCompleto } from "@/types/domain";
import { formatTeamPlayers, normalizeText } from "@/lib/utils/format";

const OUTRO_OPTION = "__OUTRO__";

interface CorteModalProps {
  open: boolean;
  onClose: () => void;
  time1: TimePartidaCompleto;
  time2: TimePartidaCompleto;
  todosJogadores: JogadorSimplificado[];
  rodadaSugerida: number;
  onConfirmCorte: (
    numeroTime: 1 | 2,
    numeroRodada: number,
    jogadorId: string
  ) => Promise<void>;
}

export function CorteModal({
  open,
  onClose,
  time1,
  time2,
  todosJogadores,
  rodadaSugerida,
  onConfirmCorte,
}: CorteModalProps) {
  const [selectedTime, setSelectedTime] = useState<1 | 2>(1);
  const [selectedRodada, setSelectedRodada] = useState<number>(rodadaSugerida);
  const [jogadorSelect, setJogadorSelect] = useState<string>("");
  const [outroJogadorId, setOutroJogadorId] = useState<string>("");
  const [buscaOutro, setBuscaOutro] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSelectedRodada(rodadaSugerida);
    setJogadorSelect("");
    setOutroJogadorId("");
    setBuscaOutro("");
    setErrorMsg(null);
  }, [open, rodadaSugerida]);

  const activeTime = selectedTime === 1 ? time1 : time2;
  const activeTimeLabel = formatTeamPlayers(
    activeTime.jogadores,
    activeTime.nome
  );

  // Jogadores cadastrados que NÃO estão nas duas equipes desta partida
  const jogadoresForaDaPartida = useMemo(() => {
    const naPartida = new Set([
      ...time1.jogadores.map((j) => j.id),
      ...time2.jogadores.map((j) => j.id),
    ]);
    const q = normalizeText(buscaOutro);
    return todosJogadores
      .filter((j) => !naPartida.has(j.id))
      .filter(
        (j) =>
          !q ||
          normalizeText(j.nome).includes(q) ||
          (j.apelido ? normalizeText(j.apelido).includes(q) : false)
      )
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }, [todosJogadores, time1.jogadores, time2.jogadores, buscaOutro]);

  const isOutro = jogadorSelect === OUTRO_OPTION;
  const finalJogadorId = isOutro ? outroJogadorId : jogadorSelect;
  const outroJogadorObj = useMemo(
    () =>
      isOutro
        ? todosJogadores.find((j) => j.id === outroJogadorId) ?? null
        : null,
    [isOutro, todosJogadores, outroJogadorId]
  );

  async function handleConfirm() {
    setErrorMsg(null);
    if (!finalJogadorId) {
      setErrorMsg(
        isOutro
          ? "Selecione qual jogador externo realizou o corte."
          : "Selecione o jogador que fez o corte."
      );
      return;
    }

    setSaving(true);
    try {
      await onConfirmCorte(selectedTime, selectedRodada, finalJogadorId);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Não foi possível registrar corte."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Registrar Corte"
      subtitle="Permitido até 1 corte único por rodada entre as duas equipes."
    >
      <div className="space-y-4">
        {errorMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-brand-red/60 bg-brand-red/15 px-3.5 py-2.5 text-xs font-medium text-red-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-brand-red" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/65">
            Rodada do Corte
          </label>
          <input
            type="number"
            min={1}
            value={selectedRodada}
            onChange={(e) =>
              setSelectedRodada(
                Math.max(1, Number.parseInt(e.target.value, 10) || 1)
              )
            }
            className="w-28 rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-base font-bold text-white focus:border-amber-400 focus:outline-none"
          />
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/65">
            Qual equipe recebe os pontos do corte?
          </p>
          <div className="grid grid-cols-2 gap-3">
            {[time1, time2].map((t) => {
              const active = selectedTime === t.numero_time;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setSelectedTime(t.numero_time);
                    if (!isOutro) setJogadorSelect("");
                    setErrorMsg(null);
                  }}
                  className={`rounded-xl border-2 px-4 py-3 text-left transition ${
                    active
                      ? "border-amber-400 bg-amber-400/15 text-white"
                      : "border-white/10 bg-black/35 text-white/75 hover:border-white/25"
                  }`}
                >
                  <div className="text-sm font-bold leading-snug">
                    {formatTeamPlayers(t.jogadores, t.nome)}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/65">
            Jogador que cortou *
          </label>
          <select
            required
            value={jogadorSelect}
            onChange={(e) => {
              setJogadorSelect(e.target.value);
              setOutroJogadorId("");
              setBuscaOutro("");
              setErrorMsg(null);
            }}
            className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
          >
            <option value="" disabled>
              Selecione o jogador...
            </option>
            {activeTime.jogadores.map((j) => (
              <option key={j.id} value={j.id}>
                {j.nome}
              </option>
            ))}
            <option value={OUTRO_OPTION}>
              Outro (jogador fora das equipes)...
            </option>
          </select>
        </div>

        {/* Seletor pesquisável para jogador externo ("Outro") */}
        {isOutro && (
          <div className="space-y-2.5 rounded-2xl border border-amber-400/35 bg-amber-400/10 p-3.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-amber-200">
              Buscar jogador fora das equipes *
            </label>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
              <input
                type="text"
                value={buscaOutro}
                onChange={(e) => setBuscaOutro(e.target.value)}
                placeholder="Digite o nome para filtrar..."
                className="w-full rounded-xl border border-white/15 bg-black/55 py-2 pl-9 pr-3 text-sm text-white placeholder:text-white/35 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <select
              required
              value={outroJogadorId}
              onChange={(e) => {
                setOutroJogadorId(e.target.value);
                setErrorMsg(null);
              }}
              className="w-full rounded-xl border border-white/15 bg-brand-dark px-3 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
            >
              <option value="" disabled>
                {jogadoresForaDaPartida.length === 0
                  ? "Nenhum jogador encontrado..."
                  : "Selecione na lista..."}
              </option>
              {jogadoresForaDaPartida.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.nome}
                  {j.apelido ? ` (${j.apelido})` : ""}
                </option>
              ))}
            </select>

            <div className="flex items-start gap-2 text-[11px] text-amber-100/90">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span>
                A contagem do corte irá para{" "}
                <strong>{outroJogadorObj?.nome ?? "o jogador selecionado"}</strong>
                , mas os pontos do corte irão para{" "}
                <strong>{activeTimeLabel}</strong>.
              </span>
            </div>
          </div>
        )}

        <div className="flex gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-white/15 py-3 text-sm font-semibold text-white/80 hover:bg-white/10"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={saving || !finalJogadorId}
            onClick={handleConfirm}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-400 py-3 text-sm font-bold text-black transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Scissors className="h-4 w-4" />
            {saving ? "Registrando..." : "Confirmar"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
