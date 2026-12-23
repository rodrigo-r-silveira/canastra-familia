"use client";

import { useEffect, useState } from "react";
import {
  KeyRound,
  Copy,
  Check,
  RefreshCw,
  ArrowRightLeft,
  AlertCircle,
  ShieldAlert,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import type { StoredMarkerSession } from "@/types/domain";

interface ChavesTransferenciaModalProps {
  open: boolean;
  onClose: () => void;
  viewKey: string;
  isMarker: boolean;
  isAdmin: boolean;
  markerSession: StoredMarkerSession | null;
  initialTransferCode?: string;
  onRotateTransferKey: () => Promise<string>;
  onClaimTransfer: (transferKey: string) => Promise<void>;
  onRestoreMarkerKey: (markerKey: string) => Promise<void>;
}

export function ChavesTransferenciaModal({
  open,
  onClose,
  viewKey,
  isMarker,
  isAdmin,
  markerSession,
  initialTransferCode = "",
  onRotateTransferKey,
  onClaimTransfer,
  onRestoreMarkerKey,
}: ChavesTransferenciaModalProps) {
  const [tab, setTab] = useState<"gerenciar" | "assumir">(
    isMarker || isAdmin ? "gerenciar" : "assumir"
  );
  const [transferCodeInput, setTransferCodeInput] =
    useState(initialTransferCode);
  const [backupMarkerInput, setBackupMarkerInput] = useState("");
  const [currentTransferKey, setCurrentTransferKey] = useState<string>(
    markerSession?.transfer_key ?? ""
  );
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    if (initialTransferCode) {
      setTransferCodeInput(initialTransferCode);
      setTab("assumir");
    } else {
      setTab(isMarker || isAdmin ? "gerenciar" : "assumir");
    }
    setCurrentTransferKey(markerSession?.transfer_key ?? "");
  }, [open, initialTransferCode, isMarker, isAdmin, markerSession]);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const publicUrl = `${origin}/partida/${viewKey}`;
  const transferUrl = currentTransferKey
    ? `${origin}/partida/${viewKey}?transfer=${encodeURIComponent(
        currentTransferKey
      )}`
    : "";

  async function copyText(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(label);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      setErrorMsg("Não foi possível copiar automaticamente. Copie manualmente.");
    }
  }

  async function handleRotate() {
    setErrorMsg(null);
    setLoading(true);
    try {
      const nova = await onRotateTransferKey();
      setCurrentTransferKey(nova);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Erro ao gerar chave de transferência."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleClaim(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      await onClaimTransfer(transferCodeInput);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Chave de transferência inválida."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleRestoreMarker(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      await onRestoreMarkerKey(backupMarkerInput);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Chave de marcador inválida."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Chaves da Partida & Transferência"
      subtitle="Gerencie o compartilhamento da mesa e passe o controle com segurança."
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-black/45 p-1">
          {(isMarker || isAdmin) && (
            <button
              type="button"
              onClick={() => setTab("gerenciar")}
              className={`rounded-lg py-2 text-xs font-bold transition ${
                tab === "gerenciar"
                  ? "bg-brand-red text-white"
                  : "text-white/65 hover:text-white"
              }`}
            >
              Passar Controle / Chaves
            </button>
          )}
          <button
            type="button"
            onClick={() => setTab("assumir")}
            className={`rounded-lg py-2 text-xs font-bold transition ${
              tab === "assumir"
                ? "bg-brand-action text-black"
                : "text-white/65 hover:text-white"
            } ${!(isMarker || isAdmin) ? "col-span-2" : ""}`}
          >
            Assumir Marcação
          </button>
        </div>

        {errorMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-brand-red/60 bg-brand-red/15 px-3.5 py-2.5 text-xs font-medium text-red-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-brand-red" />
            <span>{errorMsg}</span>
          </div>
        )}

        {tab === "gerenciar" && (isMarker || isAdmin) ? (
          <div className="space-y-4">
            {/* Link público de visualização */}
            <div className="rounded-xl border border-white/10 bg-black/35 p-3.5">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                1. Link Público da Família (Somente Leitura)
              </p>
              <div className="mt-2 flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={publicUrl}
                  className="w-full rounded-lg border border-white/10 bg-brand-dark px-3 py-2 text-xs text-white/85"
                />
                <button
                  type="button"
                  onClick={() => copyText("public", publicUrl)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/20"
                >
                  {copiedField === "public" ? (
                    <Check className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  Copiar
                </button>
              </div>
            </div>

            {/* Chave de Transferência */}
            <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                  <ArrowRightLeft className="h-4 w-4" />
                  2. Chave de Transferência (Uso Único)
                </p>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleRotate}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-400/20 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-400/30 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${loading ? "animate-spin" : ""}`}
                  />
                  {currentTransferKey ? "Gerar Nova" : "Gerar Chave"}
                </button>
              </div>

              <p className="mt-1.5 text-xs text-white/70">
                Quando outra pessoa na mesa inserir esta chave, ela assume o
                controle imediatamente e seu dispositivo passa a ser apenas
                observador.
              </p>

              {currentTransferKey ? (
                <div className="mt-3 space-y-2.5">
                  <div className="flex items-center justify-between rounded-xl border border-amber-400/40 bg-black/60 px-4 py-3">
                    <span className="font-mono text-lg font-extrabold tracking-widest text-amber-300">
                      {currentTransferKey}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText("tkey", currentTransferKey)}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-black hover:bg-amber-300"
                    >
                      {copiedField === "tkey" ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      Código
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => copyText("turl", transferUrl)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-400/30 bg-black/40 py-2 text-xs font-semibold text-amber-200 hover:bg-black/60"
                  >
                    {copiedField === "turl" ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" /> Link
                        de transferência copiado!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" /> Copiar Link Direto de
                        Transferência
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <p className="mt-3 text-xs italic text-white/55">
                  Clique em &ldquo;Gerar Chave&rdquo; acima para criar uma chave
                  de transferência agora.
                </p>
              )}
            </div>

            {/* Backup da marker_key atual */}
            {markerSession?.marker_key && (
              <div className="rounded-xl border border-white/10 bg-black/35 p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-white/70">
                  <KeyRound className="h-3.5 w-3.5" />
                  Backup da Chave de Marcador (Privada)
                </p>
                <p className="mt-1 text-[11px] text-white/50">
                  Já está salva neste navegador. Copie apenas como backup caso
                  limpe os dados do navegador.
                </p>
                <div className="mt-2 flex gap-2">
                  <input
                    type="password"
                    readOnly
                    value={markerSession.marker_key}
                    className="w-full rounded-lg border border-white/10 bg-brand-dark px-3 py-2 font-mono text-xs text-white/80"
                  />
                  <button
                    type="button"
                    onClick={() => copyText("mkey", markerSession.marker_key)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/20"
                  >
                    {copiedField === "mkey" ? (
                      <Check className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    Copiar
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {/* Assumir com transfer_key */}
            <form onSubmit={handleClaim} className="space-y-3">
              <div>
                <label className="mb-1.5 block text-sm font-bold text-white">
                  Inserir Chave de Transferência
                </label>
                <p className="mb-2 text-xs text-white/60">
                  Peça o código ao marcador atual. Ao confirmar, o controle da
                  mesa passa para este dispositivo e a chave anterior é
                  invalidada imediatamente.
                </p>
                <input
                  type="text"
                  value={transferCodeInput}
                  onChange={(e) =>
                    setTransferCodeInput(e.target.value.toUpperCase())
                  }
                  placeholder="Ex: K7M9-P4X2-Q8R3"
                  required
                  className="w-full rounded-xl border border-white/15 bg-black/50 px-4 py-3 font-mono text-base font-bold uppercase tracking-widest text-white placeholder:text-white/30 focus:border-brand-action focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading || transferCodeInput.trim().length < 6}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-action py-3 text-sm font-bold text-black transition hover:bg-emerald-400 disabled:opacity-40"
              >
                <ArrowRightLeft className="h-4 w-4" />
                {loading ? "Validando..." : "Assumir Responsabilidade da Mesa"}
              </button>
            </form>

            {/* Restaurar marker_key de backup */}
            <form
              onSubmit={handleRestoreMarker}
              className="space-y-2.5 border-t border-white/10 pt-4"
            >
              <p className="flex items-center gap-1.5 text-xs font-semibold text-white/65">
                <ShieldAlert className="h-3.5 w-3.5" />
                Já possui a chave de marcador (backup)?
              </p>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={backupMarkerInput}
                  onChange={(e) => setBackupMarkerInput(e.target.value)}
                  placeholder="Cole sua marker_key"
                  className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-white/30 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading || !backupMarkerInput.trim()}
                  className="shrink-0 rounded-xl bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/20 disabled:opacity-40"
                >
                  Restaurar
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </Modal>
  );
}

