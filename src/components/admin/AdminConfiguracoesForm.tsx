"use client";

import { useState } from "react";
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
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { ConfiguracoesPartida } from "@/types/domain";
import { formatDateTimeBR } from "@/lib/utils/format";

interface AdminConfiguracoesFormProps {
  initialConfig: ConfiguracoesPartida;
}

export function AdminConfiguracoesForm({
  initialConfig,
}: AdminConfiguracoesFormProps) {
  const router = useRouter();
  const [pontosCorte, setPontosCorte] = useState(
    String(initialConfig.pontos_corte)
  );
  const [metaVitoria, setMetaVitoria] = useState(
    String(initialConfig.pontos_meta_vitoria)
  );
  const [minAntecipada, setMinAntecipada] = useState(
    String(initialConfig.pontos_min_vitoria_antecipada)
  );
  const [atualizadoEm, setAtualizadoEm] = useState(initialConfig.atualizado_em);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    const pCorte = Number.parseInt(pontosCorte, 10);
    const pMeta = Number.parseInt(metaVitoria, 10);
    const pMin = Number.parseInt(minAntecipada, 10);

    if (Number.isNaN(pCorte) || pCorte < 0) {
      setFeedback({ type: "error", text: "Pontos por corte deve ser >= 0." });
      return;
    }
    if (Number.isNaN(pMeta) || pMeta < 1000) {
      setFeedback({
        type: "error",
        text: "Meta de pontos para vitória deve ser >= 1.000.",
      });
      return;
    }
    if (Number.isNaN(pMin) || pMin < 0 || pMin >= pMeta) {
      setFeedback({
        type: "error",
        text: "Mínimo para vitória antecipada deve ser >= 0 e menor que a meta.",
      });
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("configuracoes_partida")
        .update({
          pontos_corte: pCorte,
          pontos_meta_vitoria: pMeta,
          pontos_min_vitoria_antecipada: pMin,
        })
        .eq("id", 1)
        .select("*")
        .single();

      if (error || !data) {
        throw new Error(error?.message ?? "Erro ao salvar parâmetros.");
      }

      setAtualizadoEm((data as ConfiguracoesPartida).atualizado_em);
      setFeedback({
        type: "success",
        text: "Parâmetros atualizados! Todas as novas partidas usarão estas pontuações automaticamente.",
      });
      router.refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Erro ao salvar.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Formulário de Parâmetros de Pontuação */}
      <form
        onSubmit={handleSubmit}
        className="rounded-3xl border border-white/15 bg-brand-dark/95 p-6 shadow-felt"
      >
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h1 className="flex items-center gap-2.5 text-2xl font-extrabold text-white sm:text-3xl">
              <SlidersHorizontal className="h-6 w-6 text-emerald-400" />
              Parâmetros das Partidas
            </h1>
            <p className="mt-1 text-xs text-white/65 sm:text-sm">
              Configure as pontuações das regras do jogo sem precisar alterar
              código.
            </p>
          </div>
          <span className="text-xs text-white/45">
            Última atualização: {formatDateTimeBR(atualizadoEm)}
          </span>
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-white/10 bg-black/35 p-3.5 text-xs text-white/70">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>
            Cada nova partida salva uma cópia (<em>snapshot</em>) destes
            parâmetros no momento em que é iniciada. Assim, alterar valores aqui
            vale para as <strong>próximas partidas</strong> sem distorcer jogos
            já finalizados ou em andamento.
          </span>
        </div>

        {feedback && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium ${
              feedback.type === "error"
                ? "border-brand-red/60 bg-brand-red/15 text-red-200"
                : "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
            }`}
          >
            {feedback.type === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0 text-brand-red" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
            <label className="block text-xs font-bold uppercase tracking-wider text-amber-300">
              Pontos por Corte Exato
            </label>
            <p className="mt-1 text-[11px] text-white/55">
              Bônus concedido à equipe que faz o corte único da rodada (padrão:
              300).
            </p>
            <input
              type="number"
              min={0}
              step={50}
              required
              value={pontosCorte}
              onChange={(e) => setPontosCorte(e.target.value)}
              className="mt-3 w-full rounded-xl border border-white/15 bg-brand-dark px-3.5 py-2.5 font-mono text-lg font-bold text-white focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
            <label className="block text-xs font-bold uppercase tracking-wider text-emerald-300">
              Meta para Vitória Automática
            </label>
            <p className="mt-1 text-[11px] text-white/55">
              Pontuação limite que encerra a partida automaticamente (padrão:
              10.000).
            </p>
            <input
              type="number"
              min={1000}
              step={500}
              required
              value={metaVitoria}
              onChange={(e) => setMetaVitoria(e.target.value)}
              className="mt-3 w-full rounded-xl border border-white/15 bg-brand-dark px-3.5 py-2.5 font-mono text-lg font-bold text-white focus:border-brand-action focus:outline-none"
            />
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
            <label className="block text-xs font-bold uppercase tracking-wider text-red-300">
              Mínimo p/ Vitória Antecipada
            </label>
            <p className="mt-1 text-[11px] text-white/55">
              Pontuação acima da qual o botão &ldquo;Marcar como Vencedor&rdquo;
              é liberado (padrão: 2.000).
            </p>
            <input
              type="number"
              min={0}
              step={100}
              required
              value={minAntecipada}
              onChange={(e) => setMinAntecipada(e.target.value)}
              className="mt-3 w-full rounded-xl border border-white/15 bg-brand-dark px-3.5 py-2.5 font-mono text-lg font-bold text-white focus:border-brand-red focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-action px-6 py-3 text-sm font-bold text-black shadow-lg transition hover:bg-emerald-400 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? "Salvando..." : "Salvar Parâmetros"}
          </button>
        </div>
      </form>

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
              Logado. Delegado em um campeonato específico com as mesmas
              permissões de gestão até a <code>data_fim</code>.
            </p>
          </div>

          <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
              <ShieldCheck className="h-4 w-4" />
              4. Admin de Campeonato
            </div>
            <p className="mt-2 text-xs text-white/65">
              Logado (<code>public.admins</code>). Cria campeonatos, delega
              secretários, ativa suspense e importa partidas até a{" "}
              <code>data_fim</code>.
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
              5. Admin Geral
            </div>
            <p className="mt-2 text-xs text-white/65">
              Acesso total irrestrito: jogadores globais (sexo/nascimento),
              usuários, parâmetros, todos os campeonatos e históricos.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

