"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Users } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { PlayerPicker } from "@/components/ranking/PlayerPicker";
import type { JogadorSimplificado, TimePartidaCompleto } from "@/types/domain";

interface EditarJogadoresModalProps {
  open: boolean;
  onClose: () => void;
  jogadoresDisponiveis: JogadorSimplificado[];
  time1: TimePartidaCompleto;
  time2: TimePartidaCompleto;
  onSave: (payload: {
    time1Ids: string[];
    time2Ids: string[];
    time1Nome: string;
    time2Nome: string;
  }) => Promise<void>;
}

export function EditarJogadoresModal({
  open,
  onClose,
  jogadoresDisponiveis,
  time1,
  time2,
  onSave,
}: EditarJogadoresModalProps) {
  const [time1Ids, setTime1Ids] = useState<string[]>([]);
  const [time2Ids, setTime2Ids] = useState<string[]>([]);
  const [time1Nome, setTime1Nome] = useState(time1.nome);
  const [time2Nome, setTime2Nome] = useState(time2.nome);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setTime1Ids(time1.jogadores.map((j) => j.id));
    setTime2Ids(time2.jogadores.map((j) => j.id));
    setTime1Nome(time1.nome);
    setTime2Nome(time2.nome);
  }, [open, time1, time2]);

  const isReady = time1Ids.length === 3 && time2Ids.length === 3;

  async function handleSave() {
    if (!isReady) {
      setErrorMsg("Cada equipe deve ter exatamente 3 jogadores distintos.");
      return;
    }
    setErrorMsg(null);
    setSaving(true);
    try {
      await onSave({ time1Ids, time2Ids, time1Nome, time2Nome });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao atualizar equipes."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Editar Jogadores e Equipes"
      subtitle="Substitua participantes ou renomeie os times sem perder o placar."
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4">
        {errorMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-brand-red/60 bg-brand-red/15 px-3.5 py-2.5 text-xs font-medium text-red-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-brand-red" />
            <span>{errorMsg}</span>
          </div>
        )}

        <PlayerPicker
          jogadores={jogadoresDisponiveis}
          time1Ids={time1Ids}
          time2Ids={time2Ids}
          time1Nome={time1Nome}
          time2Nome={time2Nome}
          onChangeTime1Ids={setTime1Ids}
          onChangeTime2Ids={setTime2Ids}
          onChangeTime1Nome={setTime1Nome}
          onChangeTime2Nome={setTime2Nome}
        />

        <div className="flex gap-2.5 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-white/15 py-3 text-sm font-semibold text-white/80 hover:bg-white/10"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!isReady || saving}
            onClick={handleSave}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand-action py-3 text-sm font-bold text-black transition hover:bg-emerald-400 disabled:opacity-40"
          >
            <Users className="h-4 w-4" />
            {saving ? "Salvando..." : "Salvar Escalação"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

