"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  SlidersHorizontal,
  Save,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  KeyRound,
  Eye,
  Info,
  Trophy,
  Plus,
  Minus,
  RotateCcw,
  Lock,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { CampeonatoRow, ConfiguracoesPartida } from "@/types/domain";
import { formatDateBR, formatDateTimeBR } from "@/lib/utils/format";

const DEFAULT_PONTUACAO_FIM = [20, 15, 12, 10, 8, 7, 6, 5, 4, 3, 2, 1];

interface AdminConfiguracoesFormProps {
  initialConfig: ConfiguracoesPartida;
  campeonatosAbertos: CampeonatoRow[];
  isAdminGeral: boolean;
}

interface PontuacaoGridEditorProps {
  valores: number[];
  onChange: (next: number[]) => void;
  disabled?: boolean;
}

function PontuacaoFimGridEditor({
  valores,
  onChange,
  disabled = false,
}: PontuacaoGridEditorProps) {
  function handleChangeAt(index: number, raw: string) {
    const num = Math.max(0, Math.min(1000, Number.parseInt(raw, 10) || 0));
    const next = [...valores];
    next[index] = num;
    onChange(next);
  }

  function handleAddPosicao() {
    if (valores.length >= 30) return;
    const last = valores[valores.length - 1] ?? 1;
    onChange([...valores, Math.max(0, last - 1)]);
  }

  function handleRemovePosicao() {
    if (valores.length <= 1) return;
    onChange(valores.slice(0, -1));
  }

  return (
    <div className="rounded-2xl border border-amber-400/25 bg-black/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
            <Trophy className="h-4 w-4" />
            Pontuação de Fim de Campeonato (Ranking Anual)
          </h3>
          <p className="mt-0.5 text-[11px] text-white/55">
            Pontos atribuídos automaticamente aos elegíveis conforme a colocação
            final ao encerrar o campeonato (posições abaixo da tabela recebem 0
            pts).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={disabled || valores.length <= 1}
            onClick={handleRemovePosicao}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-bold text-white/80 hover:bg-white/15 disabled:opacity-40"
          >
            <Minus className="h-3 w-3" /> Posição
          </button>
          <button
            type="button"
            disabled={disabled || valores.length >= 30}
            onClick={handleAddPosicao}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-40"
          >
            <Plus className="h-3 w-3" /> Posição
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange([...DEFAULT_PONTUACAO_FIM])}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-black/40 px-2.5 py-1.5 text-[11px] font-semibold text-white/65 hover:text-white disabled:opacity-40"
            title="Restaurar tabela clássica (20, 15, 12, 10, 8...)"
          >
            <RotateCcw className="h-3 w-3" /> Padrão
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
        {valores.map((pts, idx) => {
          const pos = idx + 1;
          const badgeClass =
            pos === 1
              ? "text-amber-300"
              : pos === 2
              ? "text-slate-200"
              : pos === 3
              ? "text-orange-300"
              : "text-white/65";

          return (
            <div
              key={pos}
              className="rounded-xl border border-white/10 bg-brand-dark/90 p-2.5 text-center"
            >
              <label
                htmlFor={`pts-pos-${pos}`}
                className={`block text-[11px] font-extrabold ${badgeClass}`}
              >
                {pos}º lugar
              </label>
              <input
                id={`pts-pos-${pos}`}
                type="number"
                min={0}
                max={1000}
                disabled={disabled}
                value={pts}
                onChange={(e) => handleChangeAt(idx, e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-white/15 bg-black/55 px-2 py-1.5 text-center font-mono text-sm font-bold text-white focus:border-amber-400 focus:outline-none disabled:opacity-50"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AdminConfiguracoesForm({
  initialConfig,
  campeonatosAbertos,
  isAdminGeral,
}: AdminConfiguracoesFormProps) {
  const router = useRouter();

  // =========================================================================
  // Seção 1: Parâmetros do Campeonato em Aberto (Admin Geral, Admin Camp. e Secretários)
  // =========================================================================
  const [campsList, setCampsList] =
    useState<CampeonatoRow[]>(campeonatosAbertos);
  const [selectedCampId, setSelectedCampId] = useState<string>(
    campeonatosAbertos[0]?.id ?? ""
  );

  const selectedCamp =
    campsList.find((c) => c.id === selectedCampId) ?? null;

  const [campCorte, setCampCorte] = useState(
    String(
      selectedCamp?.regra_pontos_corte ?? initialConfig.pontos_corte
    )
  );
  const [campMeta, setCampMeta] = useState(
    String(
      selectedCamp?.regra_meta_vitoria ?? initialConfig.pontos_meta_vitoria
    )
  );
  const [campMinAnt, setCampMinAnt] = useState(
    String(
      selectedCamp?.regra_min_vitoria_antecipada ??
        initialConfig.pontos_min_vitoria_antecipada
    )
  );
  const [campPontuacaoFim, setCampPontuacaoFim] = useState<number[]>(
    selectedCamp?.pontuacao_fim_campeonato ??
      initialConfig.pontuacao_fim_campeonato
  );
  const [savingCamp, setSavingCamp] = useState(false);
  const [campFeedback, setCampFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!selectedCamp) return;
    setCampCorte(
      String(selectedCamp.regra_pontos_corte ?? initialConfig.pontos_corte)
    );
    setCampMeta(
      String(
        selectedCamp.regra_meta_vitoria ?? initialConfig.pontos_meta_vitoria
      )
    );
    setCampMinAnt(
      String(
        selectedCamp.regra_min_vitoria_antecipada ??
          initialConfig.pontos_min_vitoria_antecipada
      )
    );
    setCampPontuacaoFim(
      selectedCamp.pontuacao_fim_campeonato ??
        initialConfig.pontuacao_fim_campeonato
    );
    setCampFeedback(null);
  }, [selectedCamp, initialConfig]);

  async function handleSaveCampParams(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCamp) return;
    setCampFeedback(null);

    const pCorte = Number.parseInt(campCorte, 10);
    const pMeta = Number.parseInt(campMeta, 10);
    const pMin = Number.parseInt(campMinAnt, 10);

    if (Number.isNaN(pCorte) || pCorte < 0) {
      setCampFeedback({
        type: "error",
        text: "Pontos por corte deve ser >= 0.",
      });
      return;
    }
    if (Number.isNaN(pMeta) || pMeta < 1000) {
      setCampFeedback({
        type: "error",
        text: "Meta de pontos para vitória deve ser >= 1.000.",
      });
      return;
    }
    if (Number.isNaN(pMin) || pMin < 0 || pMin >= pMeta) {
      setCampFeedback({
        type: "error",
        text: "Mínimo para vitória antecipada deve ser >= 0 e menor que a meta.",
      });
      return;
    }

    setSavingCamp(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("salvar_parametros_campeonato", {
        p_campeonato_id: selectedCamp.id,
        p_pontos_corte: pCorte,
        p_meta_vitoria: pMeta,
        p_min_vitoria_antecipada: pMin,
        p_pontuacao_fim_campeonato: campPontuacaoFim,
      });

      if (error) {
        throw new Error(error.message);
      }

      setCampsList((prev) =>
        prev.map((c) =>
          c.id === selectedCamp.id
            ? {
                ...c,
                regra_pontos_corte: pCorte,
                regra_meta_vitoria: pMeta,
                regra_min_vitoria_antecipada: pMin,
                pontuacao_fim_campeonato: [...campPontuacaoFim],
              }
            : c
        )
      );

      setCampFeedback({
        type: "success",
        text: `Parâmetros de "${selectedCamp.nome}" salvos! Novas partidas e o encerramento deste campeonato usarão estas regras.`,
      });
      router.refresh();
    } catch (err) {
      setCampFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Erro ao salvar parâmetros.",
      });
    } finally {
      setSavingCamp(false);
    }
  }

  // =========================================================================
  // Seção 2: Padrões Globais (Exclusivo Admin Geral)
  // =========================================================================
  const [pontosCorte, setPontosCorte] = useState(
    String(initialConfig.pontos_corte)
  );
  const [metaVitoria, setMetaVitoria] = useState(
    String(initialConfig.pontos_meta_vitoria)
  );
  const [minAntecipada, setMinAntecipada] = useState(
    String(initialConfig.pontos_min_vitoria_antecipada)
  );
  const [minPartPadrao, setMinPartPadrao] = useState(
    String(initialConfig.min_participacao_ranking_padrao)
  );
  const [globalPontuacaoFim, setGlobalPontuacaoFim] = useState<number[]>(
    initialConfig.pontuacao_fim_campeonato
  );
  const [atualizadoEm, setAtualizadoEm] = useState(initialConfig.atualizado_em);
  const [savingGlobal, setSavingGlobal] = useState(false);
  const [globalFeedback, setGlobalFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleSaveGlobal(e: React.FormEvent) {
    e.preventDefault();
    if (!isAdminGeral) return;
    setGlobalFeedback(null);

    const pCorte = Number.parseInt(pontosCorte, 10);
    const pMeta = Number.parseInt(metaVitoria, 10);
    const pMin = Number.parseInt(minAntecipada, 10);
    const pMinPart = Number.parseInt(minPartPadrao, 10);

    if (Number.isNaN(pCorte) || pCorte < 0) {
      setGlobalFeedback({
        type: "error",
        text: "Pontos por corte deve ser >= 0.",
      });
      return;
    }
    if (Number.isNaN(pMeta) || pMeta < 1000) {
      setGlobalFeedback({
        type: "error",
        text: "Meta de pontos para vitória deve ser >= 1.000.",
      });
      return;
    }
    if (Number.isNaN(pMin) || pMin < 0 || pMin >= pMeta) {
      setGlobalFeedback({
        type: "error",
        text: "Mínimo para vitória antecipada deve ser >= 0 e menor que a meta.",
      });
      return;
    }
    if (Number.isNaN(pMinPart) || pMinPart < 0 || pMinPart > 100) {
      setGlobalFeedback({
        type: "error",
        text: "Percentual mínimo de participação deve estar entre 0% e 100%.",
      });
      return;
    }

    setSavingGlobal(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("configuracoes_partida")
        .update({
          pontos_corte: pCorte,
          pontos_meta_vitoria: pMeta,
          pontos_min_vitoria_antecipada: pMin,
          min_participacao_ranking_padrao: pMinPart,
          pontuacao_fim_campeonato: globalPontuacaoFim,
        })
        .eq("id", 1)
        .select("*")
        .single();

      if (error || !data) {
        throw new Error(error?.message ?? "Erro ao salvar parâmetros globais.");
      }

      setAtualizadoEm((data as ConfiguracoesPartida).atualizado_em);
      setGlobalFeedback({
        type: "success",
        text: "Padrões globais atualizados para os próximos campeonatos!",
      });
      router.refresh();
    } catch (err) {
      setGlobalFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Erro ao salvar.",
      });
    } finally {
      setSavingGlobal(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* SEÇÃO 1: Parâmetros do Campeonato em Aberto */}
      <form
        onSubmit={handleSaveCampParams}
        className="rounded-3xl border border-white/15 bg-brand-dark/95 p-6 shadow-felt"
      >
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h1 className="flex items-center gap-2.5 text-2xl font-extrabold text-white sm:text-3xl">
              <SlidersHorizontal className="h-6 w-6 text-emerald-400" />
              Parâmetros do Campeonato em Aberto
            </h1>
            <p className="mt-1 text-xs text-white/65 sm:text-sm">
              Ajuste pontuações de partida e a pontuação de fim de campeonato
              apenas para torneios em andamento sob sua gestão.
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-white/10 bg-black/35 p-3.5 text-xs text-white/70">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <span>
            Campeonatos já <strong>FINALIZADOS</strong> permanecem protegidos e
            não podem ter suas pontuações alteradas aqui.
          </span>
        </div>

        {campsList.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-dashed border-white/15 bg-black/30 p-8 text-center text-sm text-white/60">
            Nenhum campeonato <strong>em andamento</strong> sob sua gestão no
            momento.
          </div>
        ) : (
          <>
            <div className="mt-5">
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-white/75">
                Selecione o Campeonato em Aberto
              </label>
              <select
                value={selectedCampId}
                onChange={(e) => setSelectedCampId(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-black/55 px-3.5 py-2.5 text-sm font-bold text-white focus:border-amber-400 focus:outline-none"
              >
                {campsList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.ano ? `${c.ano} — ` : ""}
                    {c.nome}
                    {c.data_fim ? ` (até ${formatDateBR(c.data_fim)})` : ""}
                  </option>
                ))}
              </select>
            </div>

            {campFeedback && (
              <div
                className={`mt-4 flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
                  campFeedback.type === "error"
                    ? "border-brand-red/60 bg-brand-red/15 text-red-200"
                    : "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                }`}
              >
                {campFeedback.type === "error" ? (
                  <AlertCircle className="h-4 w-4 shrink-0 text-brand-red" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                )}
                <span>{campFeedback.text}</span>
              </div>
            )}

            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
                <label className="block text-xs font-bold uppercase tracking-wider text-amber-300">
                  Pontos por Corte Exato
                </label>
                <p className="mt-1 text-[11px] text-white/55">
                  Bônus da equipe que faz o corte único da rodada (padrão: 300).
                </p>
                <input
                  type="number"
                  min={0}
                  step={50}
                  required
                  value={campCorte}
                  onChange={(e) => setCampCorte(e.target.value)}
                  className="mt-3 w-full rounded-xl border border-white/15 bg-brand-dark px-3.5 py-2.5 font-mono text-lg font-bold text-white focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
                <label className="block text-xs font-bold uppercase tracking-wider text-emerald-300">
                  Meta para Vitória Automática
                </label>
                <p className="mt-1 text-[11px] text-white/55">
                  Limite que encerra a partida automaticamente (padrão: 10.000).
                </p>
                <input
                  type="number"
                  min={1000}
                  step={500}
                  required
                  value={campMeta}
                  onChange={(e) => setCampMeta(e.target.value)}
                  className="mt-3 w-full rounded-xl border border-white/15 bg-brand-dark px-3.5 py-2.5 font-mono text-lg font-bold text-white focus:border-brand-action focus:outline-none"
                />
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
                <label className="block text-xs font-bold uppercase tracking-wider text-red-300">
                  Mínimo p/ Vitória Antecipada
                </label>
                <p className="mt-1 text-[11px] text-white/55">
                  Pontuação mínima para liberar &ldquo;Marcar como Vencedor&rdquo;
                  (padrão: 2.000).
                </p>
                <input
                  type="number"
                  min={0}
                  step={100}
                  required
                  value={campMinAnt}
                  onChange={(e) => setCampMinAnt(e.target.value)}
                  className="mt-3 w-full rounded-xl border border-white/15 bg-brand-dark px-3.5 py-2.5 font-mono text-lg font-bold text-white focus:border-brand-red focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-4">
              <PontuacaoFimGridEditor
                valores={campPontuacaoFim}
                onChange={setCampPontuacaoFim}
              />
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="submit"
                disabled={savingCamp}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-action px-6 py-3 text-sm font-bold text-black shadow-lg transition hover:bg-emerald-400 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {savingCamp
                  ? "Salvando..."
                  : "Salvar Parâmetros deste Campeonato"}
              </button>
            </div>
          </>
        )}
      </form>

      {/* SEÇÃO 2: Padrões Globais (Exclusivo Admin Geral) */}
      {isAdminGeral && (
        <form
          onSubmit={handleSaveGlobal}
          className="rounded-3xl border border-white/15 bg-brand-dark/95 p-6 shadow-card"
        >
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-white">
                <ShieldCheck className="h-5 w-5 text-amber-400" />
                Padrões Globais (Exclusivo Admin Geral)
              </h2>
              <p className="mt-0.5 text-xs text-white/60">
                Valores padrão herdados automaticamente por novos campeonatos
                criados no futuro.
              </p>
            </div>
            <span className="text-xs text-white/45">
              Última atualização: {formatDateTimeBR(atualizadoEm)}
            </span>
          </div>

          <div className="mt-3 flex items-start gap-2 rounded-xl border border-white/10 bg-black/35 p-3 text-xs text-white/65">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              Cada nova partida salva uma cópia (<em>snapshot</em>) das regras
              do seu campeonato no momento em que é criada, sem afetar partidas
              ou torneios já concluídos.
            </span>
          </div>

          {globalFeedback && (
            <div
              className={`mt-4 flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
                globalFeedback.type === "error"
                  ? "border-brand-red/60 bg-brand-red/15 text-red-200"
                  : "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
              }`}
            >
              {globalFeedback.type === "error" ? (
                <AlertCircle className="h-4 w-4 shrink-0 text-brand-red" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              )}
              <span>{globalFeedback.text}</span>
            </div>
          )}

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
              <label className="block text-xs font-bold uppercase tracking-wider text-amber-300">
                Corte Padrão
              </label>
              <input
                type="number"
                min={0}
                step={50}
                required
                value={pontosCorte}
                onChange={(e) => setPontosCorte(e.target.value)}
                className="mt-2.5 w-full rounded-xl border border-white/15 bg-brand-dark px-3.5 py-2 font-mono text-base font-bold text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
              <label className="block text-xs font-bold uppercase tracking-wider text-emerald-300">
                Meta Padrão
              </label>
              <input
                type="number"
                min={1000}
                step={500}
                required
                value={metaVitoria}
                onChange={(e) => setMetaVitoria(e.target.value)}
                className="mt-2.5 w-full rounded-xl border border-white/15 bg-brand-dark px-3.5 py-2 font-mono text-base font-bold text-white focus:border-brand-action focus:outline-none"
              />
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
              <label className="block text-xs font-bold uppercase tracking-wider text-red-300">
                Mín. Vitória Antecipada
              </label>
              <input
                type="number"
                min={0}
                step={100}
                required
                value={minAntecipada}
                onChange={(e) => setMinAntecipada(e.target.value)}
                className="mt-2.5 w-full rounded-xl border border-white/15 bg-brand-dark px-3.5 py-2 font-mono text-base font-bold text-white focus:border-brand-red focus:outline-none"
              />
            </div>

            <div className="rounded-2xl border border-sky-400/25 bg-black/40 p-4">
              <label className="block text-xs font-bold uppercase tracking-wider text-sky-300">
                Participação Mín. Ranking (%)
              </label>
              <p className="mt-1 text-[10px] text-white/50">
                Sugerido ao abrir novos campeonatos (editável por edição).
              </p>
              <input
                type="number"
                min={0}
                max={100}
                step={1}
                required
                value={minPartPadrao}
                onChange={(e) => setMinPartPadrao(e.target.value)}
                className="mt-2 w-full rounded-xl border border-white/15 bg-brand-dark px-3.5 py-2 font-mono text-base font-bold text-white focus:border-sky-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4">
            <PontuacaoFimGridEditor
              valores={globalPontuacaoFim}
              onChange={setGlobalPontuacaoFim}
            />
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="submit"
              disabled={savingGlobal}
              className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-white/25 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {savingGlobal ? "Salvando..." : "Salvar Padrões Globais"}
            </button>
          </div>
        </form>
      )}

      {/* Mapa de Perfis e Permissões do Sistema */}
      <div className="rounded-3xl border border-white/15 bg-brand-dark/95 p-6 shadow-card">
        <h2 className="text-lg font-extrabold text-white">
          Perfis de Acesso do Aplicativo
        </h2>
        <p className="mt-1 text-xs text-white/60">
          Garantia de segurança aplicada tanto nas rotas quanto nas políticas
          RLS do PostgreSQL.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-2xl border border-white/10 bg-black/35 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <Eye className="h-4 w-4 text-white/70" />
              1. Visitante
            </div>
            <p className="mt-2 text-xs text-white/65">
              Sem login. Vê rankings públicos (respeitando Modo Suspense),
              assiste mesas por <code>view_key</code> e pode iniciar partidas.
            </p>
          </div>

          <div className="rounded-2xl border border-amber-400/20 bg-amber-500/5 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-200">
              <KeyRound className="h-4 w-4" />
              2. Marcador da Mesa
            </div>
            <p className="mt-2 text-xs text-white/65">
              Sem login, via <code>marker_key</code> daquela mesa. Lança
              rodadas, cortes, edita times e transfere controle.
            </p>
          </div>

          <div className="rounded-2xl border border-sky-400/25 bg-sky-500/5 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-sky-300">
              <ShieldCheck className="h-4 w-4" />
              3. Secretário
            </div>
            <p className="mt-2 text-xs text-white/65">
              Logado. Delegado em um campeonato específico: gerencia partidas,
              comentários, suspense e parâmetros enquanto estiver em aberto.
            </p>
          </div>

          <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
              <ShieldCheck className="h-4 w-4" />
              4. Admin de Campeonato
            </div>
            <p className="mt-2 text-xs text-white/65">
              Logado (<code>public.admins</code>). Cria campeonatos, delega
              secretários, ajusta parâmetros do seu torneio em aberto, ativa
              suspense e importa partidas até a <code>data_fim</code>.
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
              5. Admin Geral
            </div>
            <p className="mt-2 text-xs text-white/65">
              Acesso total irrestrito: jogadores globais, usuários, padrões
              globais, auditoria, todos os campeonatos e históricos.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
