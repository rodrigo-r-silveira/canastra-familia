"use client";

import { useEffect, useState } from "react";
import { Scissors, AlertCircle } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import type { TimePartidaCompleto } from "@/types/domain";

interface CorteModalProps {
  open: boolean;
  onClose: () => void;
  time1: TimePartidaCompleto;
  time2: TimePartidaCompleto;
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
  rodadaSugerida,
  onConfirmCorte,
}: CorteModalProps) {
  const [selectedTime, setSelectedTime] = useState<1 | 2>(1);
  const [selectedRodada, setSelectedRodada] = useState<number>(rodadaSugerida);
  const [jogadorId, setJogadorId] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSelectedRodada(rodadaSugerida);
    setJogadorId("");
    setErrorMsg(null);
  }, [open, rodadaSugerida]);

  const activeTime = selectedTime === 1 ? time1 : time2;

  async function handleConfirm() {
    setErrorMsg(null);
    if (!jogadorId) {
      setErrorMsg("Selecione o jogador que fez o corte.");
      return;
    }

    setSaving(true);
    try {
      await onConfirmCorte(selectedTime, selectedRodada, jogadorId);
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
            Qual equipe fez o corte?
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
                    setJogadorId("");
                    setErrorMsg(null);
                  }}
                  className={`rounded-xl border-2 px-4 py-3 text-left transition ${
                    active
                      ? "border-amber-400 bg-amber-400/15 text-white"
                      : "border-white/10 bg-black/35 text-white/75 hover:border-white/25"
                  }`}
                >
                  <div className="font-bold">{t.nome}</div>
                  <div className="mt-0.5 truncate text-xs text-white/55">
                    {t.jogadores.map((j) => j.nome).join(", ")}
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
            value={jogadorId}
            onChange={(e) => {
              setJogadorId(e.target.value);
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
          </select>
        </div>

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
            disabled={saving || !jogadorId}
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
