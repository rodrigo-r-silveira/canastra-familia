"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import {
  BarChart3,
  Scissors,
  Clock,
  ExternalLink,
  MessageSquareLock,
  Pencil,
  Save,
  X,
  CheckCircle2,
  AlertCircle,
  Scale,
  Zap,
  Flame,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type {
  CortadorEdicaoRow,
  DuracaoPartidaRow,
  DuracaoPartidasResumo,
  MargemVitoriaBucket,
  MargemVitoriaResumo,
  PartidaGranular,
} from "@/lib/analytics/canastraStats";
import {
  formatDateBR,
  formatDuration,
  formatPoints,
  formatTeamPlayers,
} from "@/lib/utils/format";

interface RaioXPartidasTabProps {
  margensVitoria: MargemVitoriaBucket[];
  margemResumo: MargemVitoriaResumo;
  duracaoResumo: DuracaoPartidasResumo;
  cortadoresEdicao: CortadorEdicaoRow[];
  partidasEdicao: PartidaGranular[];
  canViewComments: boolean;
  canEditComments: boolean;
}

interface MargemTooltipPayload {
  payload?: MargemVitoriaBucket;
}

function MargemTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<MargemTooltipPayload>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="rounded-xl border border-white/15 bg-black/95 p-3 text-xs shadow-felt">
      <p className="font-bold text-white">{row.faixa}</p>
      <p className="mt-0.5 text-white/60">{row.descricao}</p>
      <p className="mt-1.5 font-mono font-extrabold text-amber-300">
        {row.quantidade} partida{row.quantidade === 1 ? "" : "s"}
      </p>
    </div>
  );
}

interface DuracaoTooltipPayload {
  payload?: DuracaoPartidaRow;
}

function DuracaoTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<DuracaoTooltipPayload>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="max-w-[280px] rounded-xl border border-white/15 bg-black/95 p-3 text-xs shadow-felt">
      <p className="font-bold text-amber-300">
        Partida {row.label} · {formatDateBR(row.dataPartida)}
      </p>
      <p className="mt-1 text-white/85">
        {row.time1Label} <span className="text-white/45">×</span>{" "}
        {row.time2Label}
      </p>
      <p className="mt-1 text-white/65">
        Placar: <strong className="font-mono text-white">{row.placar}</strong>
      </p>
      <p className="mt-1 font-mono font-extrabold text-emerald-300">
        Duração: {formatDuration(row.duracaoSegundos)} ({row.duracaoMinutos}{" "}
        min)
      </p>
    </div>
  );
}

export function RaioXPartidasTab({
  margensVitoria,
  margemResumo,
  duracaoResumo,
  cortadoresEdicao,
  partidasEdicao,
  canViewComments,
  canEditComments,
}: RaioXPartidasTabProps) {
  const router = useRouter();
  const [onlyCommented, setOnlyCommented] = useState(true);
  const [comentariosLocais, setComentariosLocais] = useState<
    Record<string, string | null>
  >(() => {
    const map: Record<string, string | null> = {};
    partidasEdicao.forEach((p) => {
      map[p.id] = p.comentario_admin ?? null;
    });
    return map;
  });
  const [editingPartidaId, setEditingPartidaId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [commentFeedback, setCommentFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const totalPartidasComMargem = margensVitoria.reduce(
    (sum, b) => sum + b.quantidade,
    0
  );

  const cortesChartHeight = Math.max(
    240,
    Math.min(480, cortadoresEdicao.length * 36 + 50)
  );

  const partidasComComentarioCount = partidasEdicao.filter((p) =>
    Boolean((comentariosLocais[p.id] ?? "").trim())
  ).length;

  const partidasComentariosExibidas = onlyCommented
    ? partidasEdicao.filter((p) =>
        Boolean((comentariosLocais[p.id] ?? "").trim())
      )
    : partidasEdicao;

  function openEditComment(partidaId: string) {
    setEditingPartidaId(partidaId);
    setDraftText(comentariosLocais[partidaId] ?? "");
    setCommentFeedback(null);
  }

  async function handleSaveComment(partidaId: string) {
    if (!canEditComments) return;
    setSavingId(partidaId);
    setCommentFeedback(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("salvar_comentario_partida", {
        p_partida_id: partidaId,
        p_comentario: draftText,
      });
      if (error) {
        throw new Error(error.message);
      }
      const limpo = draftText.trim() || null;
      setComentariosLocais((prev) => ({ ...prev, [partidaId]: limpo }));
      setEditingPartidaId(null);
      setCommentFeedback({
        type: "success",
        text: "Comentário atualizado com sucesso.",
      });
      router.refresh();
    } catch (err) {
      setCommentFeedback({
        type: "error",
        text:
          err instanceof Error ? err.message : "Erro ao salvar comentário.",
      });
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Gráfico 1: Distribuição de Margem de Vitória + 3 Cards (Chocolate, No detalhe, Média) */}
        <div className="rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-6">
          <div className="mb-4">
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-white">
              <BarChart3 className="h-5 w-5 text-emerald-400" />
              Distribuição de Margem de Vitória
            </h3>
            <p className="mt-0.5 text-xs text-white/60">
              Diferença final de pontos entre a equipe vencedora e a perdedora
              nas partidas concluídas.
            </p>
          </div>

          {totalPartidasComMargem === 0 ? (
            <div className="flex h-[250px] items-center justify-center rounded-xl border border-dashed border-white/15 bg-black/25 px-4 text-center text-xs text-white/55">
              Aguardando partidas finalizadas registradas no app para calcular
              as margens de vitória.
            </div>
          ) : (
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={margensVitoria}
                  margin={{ top: 10, right: 12, left: 0, bottom: 8 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(255,255,255,0.08)"
                  />
                  <XAxis
                    dataKey="shortLabel"
                    stroke="rgba(255,255,255,0.55)"
                    tick={{ fill: "rgba(255,255,255,0.8)", fontSize: 11 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    stroke="rgba(255,255,255,0.55)"
                    tick={{ fill: "rgba(255,255,255,0.75)", fontSize: 11 }}
                    width={32}
                  />
                  <Tooltip content={<MargemTooltip />} />
                  <Bar
                    dataKey="quantidade"
                    radius={[8, 8, 0, 0]}
                    maxBarSize={56}
                  >
                    {margensVitoria.map((entry) => (
                      <Cell key={entry.faixa} fill={entry.cor} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* 3 Cards abaixo do gráfico: Chocolate, No detalhe, Média */}
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {/* Chocolate (Maior diferença) */}
            <div className="flex flex-col justify-between rounded-xl border border-sky-400/35 bg-sky-500/10 p-3">
              <div>
                <div className="flex items-center justify-between gap-1 text-[10px] font-extrabold uppercase tracking-wider text-sky-300">
                  <span className="inline-flex items-center gap-1">
                    <Flame className="h-3.5 w-3.5" /> Chocolate
                  </span>
                  {margemResumo.chocolate && (
                    <Link
                      href={`/partida/${margemResumo.chocolate.viewKey}`}
                      className="text-sky-200 hover:underline"
                      title="Abrir partida"
                    >
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                </div>
                <p className="mt-0.5 text-[10px] text-white/55">
                  Maior diferença de pontos
                </p>
                {margemResumo.chocolate ? (
                  <>
                    <p className="mt-1.5 font-mono text-lg font-extrabold text-white">
                      +{formatPoints(margemResumo.chocolate.diferenca)} pts
                    </p>
                    <p className="mt-1 text-[11px] font-semibold text-sky-200">
                      {formatPoints(margemResumo.chocolate.placarVencedor)} ×{" "}
                      {formatPoints(margemResumo.chocolate.placarPerdedor)}
                    </p>
                    <p
                      className="mt-0.5 line-clamp-2 text-[10px] text-white/65"
                      title={`${margemResumo.chocolate.vencedorLabel} × ${margemResumo.chocolate.perdedorLabel}`}
                    >
                      {margemResumo.chocolate.vencedorLabel}
                    </p>
                  </>
                ) : (
                  <p className="mt-2 font-mono text-base font-bold text-white/40">
                    —
                  </p>
                )}
              </div>
            </div>

            {/* No detalhe (Menor diferença) */}
            <div className="flex flex-col justify-between rounded-xl border border-brand-red/40 bg-brand-red/10 p-3">
              <div>
                <div className="flex items-center justify-between gap-1 text-[10px] font-extrabold uppercase tracking-wider text-rose-300">
                  <span className="inline-flex items-center gap-1">
                    <Zap className="h-3.5 w-3.5" /> No detalhe
                  </span>
                  {margemResumo.noDetalhe && (
                    <Link
                      href={`/partida/${margemResumo.noDetalhe.viewKey}`}
                      className="text-rose-200 hover:underline"
                      title="Abrir partida"
                    >
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                </div>
                <p className="mt-0.5 text-[10px] text-white/55">
                  Menor diferença de pontos
                </p>
                {margemResumo.noDetalhe ? (
                  <>
                    <p className="mt-1.5 font-mono text-lg font-extrabold text-white">
                      +{formatPoints(margemResumo.noDetalhe.diferenca)} pts
                    </p>
                    <p className="mt-1 text-[11px] font-semibold text-rose-200">
                      {formatPoints(margemResumo.noDetalhe.placarVencedor)} ×{" "}
                      {formatPoints(margemResumo.noDetalhe.placarPerdedor)}
                    </p>
                    <p
                      className="mt-0.5 line-clamp-2 text-[10px] text-white/65"
                      title={`${margemResumo.noDetalhe.vencedorLabel} × ${margemResumo.noDetalhe.perdedorLabel}`}
                    >
                      {margemResumo.noDetalhe.vencedorLabel}
                    </p>
                  </>
                ) : (
                  <p className="mt-2 font-mono text-base font-bold text-white/40">
                    —
                  </p>
                )}
              </div>
            </div>

            {/* Média de diferença de pontos */}
            <div className="flex flex-col justify-between rounded-xl border border-amber-400/35 bg-amber-400/10 p-3">
              <div>
                <div className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                  <Scale className="h-3.5 w-3.5" /> Média de Diferença
                </div>
                <p className="mt-0.5 text-[10px] text-white/55">
                  Margem média por partida
                </p>
                {margemResumo.mediaDiferenca !== null ? (
                  <>
                    <p className="mt-1.5 font-mono text-lg font-extrabold text-white">
                      {formatPoints(margemResumo.mediaDiferenca)} pts
                    </p>
                    <p className="mt-1 text-[10px] text-white/65">
                      Baseado em {totalPartidasComMargem} partida
                      {totalPartidasComMargem === 1 ? "" : "s"} finalizada
                      {totalPartidasComMargem === 1 ? "" : "s"}
                    </p>
                  </>
                ) : (
                  <p className="mt-2 font-mono text-base font-bold text-white/40">
                    —
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Gráfico 2: Ranking de Cortes da Edição */}
        <div className="rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-6">
          <div className="mb-4">
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-white">
              <Scissors className="h-5 w-5 text-amber-400" />
              Ranking de Cortes da Edição
            </h3>
            <p className="mt-0.5 text-xs text-white/60">
              Comparativo visual dos jogadores com cortes registrados nesta
              edição.
            </p>
          </div>

          {cortadoresEdicao.length === 0 ? (
            <div className="flex h-[260px] items-center justify-center rounded-xl border border-dashed border-white/15 bg-black/25 px-4 text-center text-xs text-white/55">
              Nenhum corte registrado nesta edição ainda.
            </div>
          ) : (
            <div style={{ height: cortesChartHeight }} className="w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={cortadoresEdicao}
                  layout="vertical"
                  margin={{ top: 6, right: 20, left: 8, bottom: 6 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false}
                    stroke="rgba(255,255,255,0.08)"
                  />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    stroke="rgba(255,255,255,0.55)"
                    tick={{ fill: "rgba(255,255,255,0.75)", fontSize: 11 }}
                  />
                  <YAxis
                    type="category"
                    dataKey="nome"
                    width={108}
                    stroke="rgba(255,255,255,0.55)"
                    tick={{ fill: "rgba(255,255,255,0.85)", fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(0,0,0,0.92)",
                      border: "1px solid rgba(255,255,255,0.15)",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                    formatter={(value) => [`${value} corte(s)`, "Cortes"]}
                  />
                  <Bar
                    dataKey="cortes"
                    name="Cortes"
                    fill="#F59E0B"
                    radius={[0, 8, 8, 0]}
                    barSize={20}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Gráfico 3: Estatísticas de Tempo das Partidas com Média */}
      <div className="rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-6">
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-white">
              <Clock className="h-5 w-5 text-emerald-400" />
              Tempo das Partidas &amp; Média da Edição
            </h3>
            <p className="mt-0.5 text-xs text-white/60">
              Duração em minutos de cada partida finalizada na edição com linha
              tracejada indicando o tempo médio.
            </p>
          </div>

          {duracaoResumo.mediaSegundos !== null && (
            <div className="flex flex-wrap gap-2 text-[11px] font-bold">
              <span className="rounded-lg bg-amber-400/20 px-2.5 py-1 text-amber-300 ring-1 ring-amber-400/35">
                Média: {formatDuration(duracaoResumo.mediaSegundos)}
              </span>
              {duracaoResumo.maisRapida && (
                <span className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-emerald-300">
                  Mais rápida:{" "}
                  {formatDuration(duracaoResumo.maisRapida.duracaoSegundos)}
                </span>
              )}
              {duracaoResumo.maisLonga && (
                <span className="rounded-lg bg-white/10 px-2.5 py-1 text-white/80">
                  Mais longa:{" "}
                  {formatDuration(duracaoResumo.maisLonga.duracaoSegundos)}
                </span>
              )}
            </div>
          )}
        </div>

        {duracaoResumo.rows.length === 0 ? (
          <div className="flex h-[240px] items-center justify-center rounded-xl border border-dashed border-white/15 bg-black/25 px-4 text-center text-xs text-white/55">
            Aguardando partidas finalizadas com cronômetro registrado nesta
            edição para exibir as estatísticas de duração.
          </div>
        ) : (
          <div className="h-[280px] w-full sm:h-[310px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={duracaoResumo.rows}
                margin={{ top: 14, right: 16, left: 0, bottom: 8 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.08)"
                />
                <XAxis
                  dataKey="label"
                  stroke="rgba(255,255,255,0.55)"
                  tick={{ fill: "rgba(255,255,255,0.8)", fontSize: 11 }}
                />
                <YAxis
                  unit=" min"
                  stroke="rgba(255,255,255,0.55)"
                  tick={{ fill: "rgba(255,255,255,0.75)", fontSize: 11 }}
                  width={54}
                />
                <Tooltip content={<DuracaoTooltip />} />
                {duracaoResumo.mediaMinutos !== null && (
                  <ReferenceLine
                    y={duracaoResumo.mediaMinutos}
                    stroke="#F59E0B"
                    strokeWidth={2}
                    strokeDasharray="6 4"
                    label={{
                      value: `Média: ${duracaoResumo.mediaMinutos} min`,
                      position: "insideTopRight",
                      fill: "#FCD34D",
                      fontSize: 11,
                      fontWeight: 700,
                    }}
                  />
                )}
                <Bar
                  dataKey="duracaoMinutos"
                  name="Duração (min)"
                  fill="#10B981"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={48}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Controle Privado de Comentários das Partidas (EXCLUSIVO Admins e Secretários) */}
      {canViewComments && (
        <div className="rounded-2xl border border-sky-400/35 bg-black/40 p-4 sm:p-6">
          <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="flex items-center gap-2 text-lg font-extrabold text-white">
                  <MessageSquareLock className="h-5 w-5 text-sky-400" />
                  Controle de Comentários das Partidas
                </h3>
                <span className="rounded-full bg-sky-500/20 px-2.5 py-0.5 text-[10px] font-bold text-sky-300 ring-1 ring-sky-400/35">
                  Visível apenas para Admins e Secretários
                </span>
              </div>
              <p className="mt-0.5 text-xs text-white/60">
                {partidasComComentarioCount} de {partidasEdicao.length} partida
                {partidasEdicao.length === 1 ? "" : "s"} com observação
                registrada.
              </p>
            </div>

            <div className="inline-flex rounded-xl border border-white/15 bg-black/50 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setOnlyCommented(true)}
                className={`rounded-lg px-3 py-1.5 transition ${
                  onlyCommented
                    ? "bg-sky-500 text-black"
                    : "text-white/65 hover:text-white"
                }`}
              >
                Com comentário ({partidasComComentarioCount})
              </button>
              <button
                type="button"
                onClick={() => setOnlyCommented(false)}
                className={`rounded-lg px-3 py-1.5 transition ${
                  !onlyCommented
                    ? "bg-white/20 text-white"
                    : "text-white/65 hover:text-white"
                }`}
              >
                Todas ({partidasEdicao.length})
              </button>
            </div>
          </div>

          {commentFeedback && (
            <div
              className={`mb-4 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                commentFeedback.type === "error"
                  ? "border-brand-red/60 bg-brand-red/15 text-red-200"
                  : "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
              }`}
            >
              {commentFeedback.type === "error" ? (
                <AlertCircle className="h-4 w-4 shrink-0 text-brand-red" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
              )}
              <span>{commentFeedback.text}</span>
            </div>
          )}

          {partidasComentariosExibidas.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 bg-black/25 px-4 py-8 text-center text-xs text-white/55">
              {onlyCommented && partidasEdicao.length > 0 ? (
                <>
                  Nenhuma partida possui comentário registrado ainda.{" "}
                  <button
                    type="button"
                    onClick={() => setOnlyCommented(false)}
                    className="font-bold text-sky-300 underline hover:text-white"
                  >
                    Ver todas as partidas para adicionar um comentário
                  </button>
                </>
              ) : (
                "Nenhuma partida registrada nesta edição."
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {partidasComentariosExibidas.map((p) => {
                const t1 = p.times.find((t) => t.numero_time === 1);
                const t2 = p.times.find((t) => t.numero_time === 2);
                const t1Label = formatTeamPlayers(
                  t1?.jogadores,
                  t1?.nome ?? "Equipe 1"
                );
                const t2Label = formatTeamPlayers(
                  t2?.jogadores,
                  t2?.nome ?? "Equipe 2"
                );
                const comment = comentariosLocais[p.id] ?? "";
                const isEditing = editingPartidaId === p.id;

                return (
                  <div
                    key={p.id}
                    className="rounded-xl border border-white/10 bg-brand-dark/80 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-white/55">
                          <span>{formatDateBR(p.data_partida)}</span>
                          <span>·</span>
                          <span className="font-mono font-bold text-amber-300">
                            {formatPoints(t1?.total_pontos ?? 0)} ×{" "}
                            {formatPoints(t2?.total_pontos ?? 0)}
                          </span>
                          {p.status === "EM_ANDAMENTO" && (
                            <span className="rounded bg-brand-red/25 px-1.5 py-0.5 text-[10px] font-bold text-red-200">
                              AO VIVO
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs font-bold text-white sm:text-sm">
                          {t1Label}{" "}
                          <span className="font-normal text-white/45">×</span>{" "}
                          {t2Label}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {canEditComments && !isEditing && (
                          <button
                            type="button"
                            onClick={() => openEditComment(p.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-bold text-sky-200 hover:bg-sky-500/25"
                          >
                            <Pencil className="h-3 w-3" />
                            {comment ? "Editar" : "Comentar"}
                          </button>
                        )}
                        <Link
                          href={`/partida/${p.view_key}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-bold text-white/80 hover:bg-white/15"
                        >
                          Abrir <ExternalLink className="h-3 w-3" />
                        </Link>
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="mt-3 space-y-2">
                        <textarea
                          rows={2}
                          value={draftText}
                          onChange={(e) => setDraftText(e.target.value)}
                          placeholder="Escreva a observação interna desta partida..."
                          className="w-full rounded-xl border border-sky-400/40 bg-black/55 p-2.5 text-xs text-white placeholder:text-white/35 focus:border-sky-400 focus:outline-none"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingPartidaId(null)}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-white/75 hover:bg-white/10"
                          >
                            <X className="h-3.5 w-3.5" /> Cancelar
                          </button>
                          <button
                            type="button"
                            disabled={savingId === p.id}
                            onClick={() => handleSaveComment(p.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-extrabold text-black hover:bg-sky-400 disabled:opacity-50"
                          >
                            <Save className="h-3.5 w-3.5" />
                            {savingId === p.id ? "Salvando..." : "Salvar"}
                          </button>
                        </div>
                      </div>
                    ) : comment ? (
                      <p className="mt-2.5 rounded-xl border border-sky-400/20 bg-black/40 px-3.5 py-2.5 text-xs leading-relaxed text-sky-100">
                        {comment}
                      </p>
                    ) : (
                      <p className="mt-2 text-[11px] italic text-white/40">
                        Sem comentário registrado.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
