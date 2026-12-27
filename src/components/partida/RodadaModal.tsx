"use client";

import { useEffect, useState } from "react";
import { Scissors, AlertCircle } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import type { RodadaPartida, TimePartidaCompleto } from "@/types/domain";
import { rodadaInputSchema } from "@/lib/schemas/partida.schema";
import { formatTeamPlayers } from "@/lib/utils/format";

interface RodadaModalProps {
  open: boolean;
  onClose: () => void;
  time: TimePartidaCompleto | null;
  numeroRodada: number;
  rodadaExistente: RodadaPartida | null;
  corteJaUsadoNoOutroTime: boolean;
  pontosCorteRegra: number;
  onSave: (payload: {
    numero_time: 1 | 2;
    numero_rodada: number;
    pontos_canastra: number;
    pontos_cartas: number;
    pontos_corte: number | null;
    corte_jogador_id: string | null;
  }) => Promise<void>;
}

export function RodadaModal({
  open,
  onClose,
  time,
  numeroRodada,
  rodadaExistente,
  corteJaUsadoNoOutroTime,
  pontosCorteRegra,
  onSave,
}: RodadaModalProps) {
  const [canastra, setCanastra] = useState("");
  const [cartas, setCartas] = useState("");
  const [temCorte, setTemCorte] = useState(false);
  const [corteJogadorId, setCorteJogadorId] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    if (rodadaExistente) {
      const hasCanastra =
        rodadaExistente.canastra_lancada ?? rodadaExistente.pontuacao_lancada;
      const hasCartas =
        rodadaExistente.cartas_lancadas ?? rodadaExistente.pontuacao_lancada;
      setCanastra(hasCanastra ? String(rodadaExistente.pontos_canastra) : "");
      setCartas(hasCartas ? String(rodadaExistente.pontos_cartas) : "");
      setTemCorte(rodadaExistente.pontos_corte > 0);
      setCorteJogadorId(rodadaExistente.corte_jogador_id ?? "");
    } else {
      setCanastra("");
      setCartas("");
      setTemCorte(false);
      setCorteJogadorId("");
    }
  }, [open, rodadaExistente]);

  if (!time) return null;

  const isEditing = Boolean(rodadaExistente?.pontuacao_lancada);
  const teamLabel = formatTeamPlayers(time.jogadores, time.nome);
  const canastraNum = canastra === "" ? 0 : Number.parseInt(canastra, 10);
  const cartasNum = cartas === "" ? 0 : Number.parseInt(cartas, 10);
  const canastraInvalida =
    canastra !== "" && (Number.isNaN(canastraNum) || canastraNum % 100 !== 0);
  const cartasInvalida =
    cartas !== "" && (Number.isNaN(cartasNum) || cartasNum % 10 !== 0);

  const previewTotal =
    (Number.isNaN(canastraNum) ? 0 : canastraNum) +
    (Number.isNaN(cartasNum) ? 0 : cartasNum) +
    (temCorte ? pontosCorteRegra : 0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!time) return;
    setErrorMsg(null);

    if (temCorte && !corteJogadorId) {
      setErrorMsg("Informe quem fez o corte nesta rodada.");
      return;
    }

    const parsed = rodadaInputSchema.safeParse({
      numero_rodada: numeroRodada,
      pontos_canastra: canastra === "" ? 0 : canastra,
      pontos_cartas: cartas === "" ? 0 : cartas,
      pontos_corte: temCorte ? pontosCorteRegra : 0,
      corte_jogador_id: temCorte ? corteJogadorId : null,
    });

    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? "Valores inválidos.");
      return;
    }

    setSaving(true);
    try {
      await onSave({
        numero_time: time.numero_time,
        numero_rodada: parsed.data.numero_rodada,
        pontos_canastra: parsed.data.pontos_canastra,
        pontos_cartas: parsed.data.pontos_cartas,
        pontos_corte: temCorte ? pontosCorteRegra : 0,
        corte_jogador_id: temCorte ? corteJogadorId : null,
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao salvar pontuação."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        isEditing
          ? `Editar Rodada ${numeroRodada} — ${teamLabel}`
          : `Rodada ${numeroRodada} — ${teamLabel}`
      }
      subtitle="Canastras em múltiplos de 100 e cartas em múltiplos de 10."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-brand-red/60 bg-brand-red/15 px-3.5 py-2.5 text-xs font-medium text-red-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-brand-red" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-white/90">
            Pontos de Canastras{" "}
            <span className="text-xs font-normal text-white/55">
              (múltiplos de 100)
            </span>
          </label>
          <input
            type="number"
            inputMode="numeric"
            step={100}
            value={canastra}
            onChange={(e) => {
              setCanastra(e.target.value);
              setErrorMsg(null);
            }}
            placeholder="Ex: 500"
            autoFocus
            className={`w-full rounded-xl border bg-black/50 px-4 py-3 text-lg font-bold text-white placeholder:text-white/30 focus:outline-none ${
              canastraInvalida
                ? "border-brand-red focus:border-brand-red"
                : "border-white/15 focus:border-brand-action"
            }`}
          />
          {canastraInvalida && (
            <p className="mt-1 text-xs font-medium text-red-300">
              Informe um múltiplo de 100 (ex.: 0, 100, 200, 500).
            </p>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-white/90">
            Pontos de Cartas{" "}
            <span className="text-xs font-normal text-white/55">
              (múltiplos de 10)
            </span>
          </label>
          <input
            type="number"
            inputMode="numeric"
            step={10}
            value={cartas}
            onChange={(e) => {
              setCartas(e.target.value);
              setErrorMsg(null);
            }}
            placeholder="Ex: 320 (aceita negativo se necessário)"
            className={`w-full rounded-xl border bg-black/50 px-4 py-3 text-lg font-bold text-white placeholder:text-white/30 focus:outline-none ${
              cartasInvalida
                ? "border-brand-red focus:border-brand-red"
                : "border-white/15 focus:border-brand-action"
            }`}
          />
          {cartasInvalida && (
            <p className="mt-1 text-xs font-medium text-red-300">
              Informe um múltiplo de 10 (ex.: 0, 10, 150, -50).
            </p>
          )}
        </div>

        {/* Toggle de Corte */}
        <div className="rounded-xl border border-white/10 bg-black/35 p-3.5">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-sm font-semibold text-white">
              <Scissors className="h-4 w-4 text-amber-400" />
              Corte exato nesta rodada
            </span>
            <input
              type="checkbox"
              checked={temCorte}
              disabled={corteJaUsadoNoOutroTime}
              onChange={(e) => {
                setTemCorte(e.target.checked);
                if (!e.target.checked) setCorteJogadorId("");
                setErrorMsg(null);
              }}
              className="h-5 w-5 accent-amber-400 disabled:opacity-40"
            />
          </label>

          {corteJaUsadoNoOutroTime && (
            <p className="mt-1.5 text-xs text-amber-300/80">
              O corte desta rodada já foi marcado para a outra equipe (máx. 1
              corte por rodada).
            </p>
          )}

          {temCorte && (
            <div className="mt-3">
              <label className="mb-1 block text-xs font-semibold text-white/75">
                Quem cortou *
              </label>
              <select
                required
                value={corteJogadorId}
                onChange={(e) => {
                  setCorteJogadorId(e.target.value);
                  setErrorMsg(null);
                }}
                className="w-full rounded-lg border border-white/15 bg-brand-dark px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
              >
                <option value="" disabled>
                  Selecione o jogador...
                </option>
                {time.jogadores.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.nome}
                  </option>
                ))}
                {rodadaExistente?.corte_jogador_id &&
                  !time.jogadores.some(
                    (j) => j.id === rodadaExistente.corte_jogador_id
                  ) && (
                    <option value={rodadaExistente.corte_jogador_id}>
                      {rodadaExistente.corte_jogador_nome ?? "Jogador externo"} (Outro)
                    </option>
                  )}
              </select>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between rounded-xl bg-white/5 px-4 py-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-white/65">
            Total desta rodada
          </span>
          <span className="text-2xl font-extrabold text-emerald-300">
            {previewTotal >= 0 ? `+${previewTotal}` : previewTotal} pts
          </span>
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
            type="submit"
            disabled={
              saving ||
              canastraInvalida ||
              cartasInvalida ||
              (temCorte && !corteJogadorId)
            }
            className="flex-1 rounded-xl bg-brand-red py-3 text-sm font-bold text-white shadow-lg transition hover:bg-brand-red-dark disabled:cursor-not-allowed disabled:opacity-45"
          >
            {saving
              ? "Salvando..."
              : isEditing
              ? "Atualizar Rodada"
              : "Salvar Rodada"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
