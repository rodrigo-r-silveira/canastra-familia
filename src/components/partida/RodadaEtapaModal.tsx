"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Layers, Spade } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import type { EtapaRodada, TimePartidaCompleto } from "@/types/domain";
import { formatPoints, formatTeamPlayers } from "@/lib/utils/format";

interface RodadaEtapaModalProps {
  open: boolean;
  onClose: () => void;
  etapa: EtapaRodada;
  numeroRodada: number;
  time1: TimePartidaCompleto;
  time2: TimePartidaCompleto;
  metaVitoria: number;
  onSaveEtapa: (payload: {
    numero_rodada: number;
    etapa: EtapaRodada;
    valor_time1: number;
    valor_time2: number;
  }) => Promise<void>;
}

export function RodadaEtapaModal({
  open,
  onClose,
  etapa,
  numeroRodada,
  time1,
  time2,
  metaVitoria,
  onSaveEtapa,
}: RodadaEtapaModalProps) {
  // Inicia SEMPRE vazio (sem "0" preenchido por padrão)
  const [val1, setVal1] = useState("");
  const [val2, setVal2] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setVal1("");
    setVal2("");
    setErrorMsg(null);
  }, [open, etapa, numeroRodada]);

  const isCanastras = etapa === "CANASTRAS";
  const step = isCanastras ? 100 : 10;
  const team1Label = formatTeamPlayers(time1.jogadores, time1.nome);
  const team2Label = formatTeamPlayers(time2.jogadores, time2.nome);
  const t1BorderClass =
    time1.total_pontos > time2.total_pontos
      ? "border-brand-action/55"
      : time1.total_pontos < time2.total_pontos
      ? "border-brand-red/55"
      : "border-white/15";
  const t2BorderClass =
    time2.total_pontos > time1.total_pontos
      ? "border-brand-action/55"
      : time2.total_pontos < time1.total_pontos
      ? "border-brand-red/55"
      : "border-white/15";

  const r1 = time1.rodadas.find((r) => r.numero_rodada === numeroRodada);
  const r2 = time2.rodadas.find((r) => r.numero_rodada === numeroRodada);

  const parseNum = (raw: string): number | null => {
    const trimmed = raw.trim();
    if (trimmed === "" || trimmed === "-") return null;
    if (!/^-?\d+$/.test(trimmed)) return null;
    const n = Number.parseInt(trimmed, 10);
    return Number.isFinite(n) ? n : null;
  };

  const num1 = parseNum(val1);
  const num2 = parseNum(val2);

  const err1 =
    val1.trim() !== "" &&
    (num1 === null || num1 < -5000 || num1 > 50000 || num1 % step !== 0);
  const err2 =
    val2.trim() !== "" &&
    (num2 === null || num2 < -5000 || num2 > 50000 || num2 % step !== 0);

  const canSubmit =
    !saving && num1 !== null && num2 !== null && !err1 && !err2;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (num1 === null || num2 === null) {
      setErrorMsg(
        `Informe a pontuação de ${isCanastras ? "canastras" : "cartas"} das duas equipes (digite 0 se não pontuou).`
      );
      return;
    }

    if (num1 % step !== 0 || num2 % step !== 0) {
      setErrorMsg(
        isCanastras
          ? "Os pontos de canastras devem ser múltiplos de 100."
          : "Os pontos de cartas devem ser múltiplos de 10."
      );
      return;
    }

    setSaving(true);
    try {
      await onSaveEtapa({
        numero_rodada: numeroRodada,
        etapa,
        valor_time1: num1,
        valor_time2: num2,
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
        isCanastras
          ? `Rodada ${numeroRodada} — Pontos de Canastras`
          : `Rodada ${numeroRodada} — Pontos de Cartas`
      }
      subtitle={
        isCanastras
          ? "Etapa 1 de 2 · Múltiplos de 100. Após salvar, lance os pontos de cartas."
          : `Etapa 2 de 2 · Múltiplos de 10. A meta de ${formatPoints(metaVitoria)} pts é verificada ao concluir esta etapa.`
      }
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Indicador visual das 2 etapas */}
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-black/45 p-1.5 text-center text-xs font-bold">
          <div
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 ${
              isCanastras
                ? "bg-amber-400 text-black shadow"
                : "bg-emerald-500/20 text-emerald-300"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            1. Canastras {isCanastras ? "(agora)" : "✓"}
          </div>
          <div
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 ${
              !isCanastras
                ? "bg-brand-action text-black shadow"
                : "text-white/45"
            }`}
          >
            <Spade className="h-3.5 w-3.5" />
            2. Cartas {!isCanastras ? "(agora)" : ""}
          </div>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-brand-red/60 bg-brand-red/15 px-3.5 py-2.5 text-xs font-medium text-red-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-brand-red" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Equipe 1 */}
        <div className={`rounded-2xl border bg-black/35 p-4 ${t1BorderClass}`}>
          <label className="block text-sm font-extrabold text-white">
            {team1Label}
          </label>
          <p className="mt-0.5 text-[11px] text-white/55">
            Placar atual: <strong>{formatPoints(time1.total_pontos)} pts</strong>
            {!isCanastras && r1 && (
              <>
                {" · "}Rodada {numeroRodada}: Canastras{" "}
                <strong className="text-amber-300">
                  {formatPoints(r1.pontos_canastra)}
                </strong>
                {r1.pontos_corte > 0 && ` · Corte +${r1.pontos_corte}`}
              </>
            )}
          </p>

          <input
            type="number"
            inputMode="numeric"
            step={step}
            required
            autoFocus
            value={val1}
            onChange={(e) => {
              setVal1(e.target.value);
              setErrorMsg(null);
            }}
            placeholder={
              isCanastras
                ? "Canastras (ex.: 0, 200, 500)"
                : "Cartas (ex.: 0, 120, -50)"
            }
            className={`mt-2.5 w-full rounded-xl border bg-black/60 px-4 py-3 text-lg font-bold text-white placeholder:text-white/30 focus:outline-none ${
              err1
                ? "border-brand-red focus:border-brand-red"
                : "border-white/15 focus:border-brand-action"
            }`}
          />
          {err1 && (
            <p className="mt-1 text-xs font-medium text-red-300">
              Informe um múltiplo de {step} (ex.:{" "}
              {isCanastras ? "0, 100, 200, 500" : "0, 10, 150, -50"}).
            </p>
          )}
          {num1 !== null && !err1 && (
            <p className="mt-1.5 text-right text-xs text-emerald-300/90">
              Novo placar:{" "}
              <strong className="font-mono">
                {formatPoints(time1.total_pontos + num1)} pts
              </strong>
            </p>
          )}
        </div>

        {/* Equipe 2 */}
        <div className={`rounded-2xl border bg-black/35 p-4 ${t2BorderClass}`}>
          <label className="block text-sm font-extrabold text-white">
            {team2Label}
          </label>
          <p className="mt-0.5 text-[11px] text-white/55">
            Placar atual: <strong>{formatPoints(time2.total_pontos)} pts</strong>
            {!isCanastras && r2 && (
              <>
                {" · "}Rodada {numeroRodada}: Canastras{" "}
                <strong className="text-amber-300">
                  {formatPoints(r2.pontos_canastra)}
                </strong>
                {r2.pontos_corte > 0 && ` · Corte +${r2.pontos_corte}`}
              </>
            )}
          </p>

          <input
            type="number"
            inputMode="numeric"
            step={step}
            required
            value={val2}
            onChange={(e) => {
              setVal2(e.target.value);
              setErrorMsg(null);
            }}
            placeholder={
              isCanastras
                ? "Canastras (ex.: 0, 200, 500)"
                : "Cartas (ex.: 0, 120, -50)"
            }
            className={`mt-2.5 w-full rounded-xl border bg-black/60 px-4 py-3 text-lg font-bold text-white placeholder:text-white/30 focus:outline-none ${
              err2
                ? "border-brand-red focus:border-brand-red"
                : "border-white/15 focus:border-brand-action"
            }`}
          />
          {err2 && (
            <p className="mt-1 text-xs font-medium text-red-300">
              Informe um múltiplo de {step} (ex.:{" "}
              {isCanastras ? "0, 100, 200, 500" : "0, 10, 150, -50"}).
            </p>
          )}
          {num2 !== null && !err2 && (
            <p className="mt-1.5 text-right text-xs text-emerald-300/90">
              Novo placar:{" "}
              <strong className="font-mono">
                {formatPoints(time2.total_pontos + num2)} pts
              </strong>
            </p>
          )}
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
            disabled={!canSubmit}
            className={`flex-1 rounded-xl py-3 text-sm font-bold shadow-lg transition disabled:cursor-not-allowed disabled:opacity-45 ${
              isCanastras
                ? "bg-amber-400 text-black hover:bg-amber-300"
                : "bg-brand-action text-black hover:bg-emerald-400"
            }`}
          >
            {saving
              ? "Salvando..."
              : isCanastras
              ? "Salvar Canastras"
              : `Salvar Cartas (Fechar Rodada ${numeroRodada})`}
          </button>
        </div>
      </form>
    </Modal>
  );
}

