"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Legend,
} from "recharts";
import {
  ArrowLeft,
  Award,
  CalendarRange,
  Check,
  Clock,
  Copy,
  Crosshair,
  ExternalLink,
  Flame,
  Medal,
  Scissors,
  TrendingUp,
  Trophy,
  X,
} from "lucide-react";
import type {
  PlayerProfileComputed,
  PlayerRadarMetric,
  PlayerTrajetoriaPoint,
} from "@/lib/analytics/playerProfile";
import type { PartidaGranular } from "@/lib/analytics/canastraStats";
import { computeQuantile } from "@/lib/analytics/duracaoStats";
import { SinergiaParceirosSection } from "@/components/jogador/SinergiaParceirosSection";
import { LendaBadge } from "@/components/ui/LendaBadge";
import { formatDuration, formatPercent } from "@/lib/utils/format";

interface PlayerProfileViewProps {
  profile: PlayerProfileComputed;
  variant?: "modal" | "page";
  onClose?: () => void;
  partidasGranulares?: PartidaGranular[];
  edicaoAtualId?: string | null;
  edicaoAtualNome?: string | null;
}

interface TrajetoriaTooltipPayload {
  payload?: PlayerTrajetoriaPoint;
}

function TrajetoriaTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<TrajetoriaTooltipPayload>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const p = payload[0]?.payload;
  if (!p) return null;

  return (
    <div className="max-w-[260px] rounded-xl border border-white/15 bg-black/95 p-3 text-xs shadow-felt">
      <p className="font-bold text-amber-300">{p.ano}</p>
      <p className="mb-1.5 border-b border-white/10 pb-1 text-[11px] text-white/80">
        {p.campeonatoNome}
      </p>
      {!p.participou ? (
        <p className="text-white/55">Não participou desta edição.</p>
      ) : (
        <div className="space-y-1 text-white/85">
          <p>
            Posição:{" "}
            <strong className="text-white">
              {p.posicao !== null ? `${p.posicao}º lugar` : "—"}
            </strong>
          </p>
          <p>
            Pontos Camp.:{" "}
            <strong className="font-mono text-amber-300">
              {p.pontos ?? 0} pts
            </strong>
          </p>
          {p.semContagemJogos || p.jogos === null ? (
            <p className="text-white/55">Jogos/Vitórias: — (sem contagem)</p>
          ) : (
            <p>
              Jogos: <strong>{p.jogos}</strong> ({p.vitorias ?? 0}V ·{" "}
              {p.derrotas ?? 0}D) ·{" "}
              <strong className="text-emerald-300">
                {p.aproveitamento !== null
                  ? formatPercent(p.aproveitamento)
                  : "—"}
              </strong>
            </p>
          )}
          <p>
            Cortes:{" "}
            <strong className="text-amber-300">
              {p.ano >= 2014 && p.cortes !== null ? p.cortes : "—"}
            </strong>
          </p>
          <p className="pt-0.5">
            Status:{" "}
            {p.elegivel ? (
              <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                Elegível
              </span>
            ) : (
              <span className="rounded bg-zinc-700 px-1.5 py-0.5 text-[10px] font-bold text-zinc-200">
                Não elegível
              </span>
            )}
          </p>
        </div>
      )}
    </div>
  );
}

interface RadarTooltipPayload {
  payload?: PlayerRadarMetric;
}

function RadarCustomTooltip({
  active,
  payload,
  jogadorNome,
}: {
  active?: boolean;
  payload?: ReadonlyArray<RadarTooltipPayload>;
  jogadorNome: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="rounded-xl border border-white/15 bg-black/95 p-3 text-xs shadow-felt">
      <p className="mb-1.5 border-b border-white/10 pb-1 font-bold text-white">
        {row.metrica}
      </p>
      <div className="space-y-1 text-white/85">
        <p className="flex items-center justify-between gap-4">
          <span className="text-amber-300">{jogadorNome}:</span>
          <strong className="font-mono text-white">
            {row.jogadorValorTexto}
          </strong>
        </p>
        <p className="flex items-center justify-between gap-4">
          <span className="text-emerald-300">Média da Família:</span>
          <strong className="font-mono text-white">
            {row.familiaValorTexto}
          </strong>
        </p>
      </div>
    </div>
  );
}

export function PlayerProfileView({
  profile,
  variant = "page",
  onClose,
  partidasGranulares = [],
  edicaoAtualId = null,
  edicaoAtualNome = null,
}: PlayerProfileViewProps) {
  const [copied, setCopied] = useState(false);
  const [apenasDisputadas, setApenasDisputadas] = useState(false);

  const { jogador, conquistas, recordes, trajetoria, radarComparativo, cronologia } =
    profile;

  const cronologiaExibida = apenasDisputadas
    ? cronologia.filter((c) => c.participou)
    : cronologia;

  const tempoStats = useMemo(() => {
    const duracoesJogador: number[] = [];
    let somaFamilia = 0;
    let countFamilia = 0;

    for (const p of partidasGranulares) {
      if (
        p.status !== "FINALIZADA" ||
        p.duracao_segundos === null ||
        p.duracao_segundos === undefined ||
        p.duracao_segundos <= 0
      ) {
        continue;
      }

      somaFamilia += p.duracao_segundos;
      countFamilia += 1;

      const participou = p.times.some((t) =>
        t.jogadores.some((j) => j.id === jogador.id)
      );
      if (participou) {
        duracoesJogador.push(p.duracao_segundos);
      }
    }

    if (duracoesJogador.length === 0) {
      return null;
    }

    const sorted = [...duracoesJogador].sort((a, b) => a - b);
    const soma = sorted.reduce((acc, s) => acc + s, 0);
    const mediaSegundos = Math.round(soma / sorted.length);
    const medianaSegundos = Math.round(computeQuantile(sorted, 0.5));
    const mediaFamiliaSeg =
      countFamilia > 0 ? Math.round(somaFamilia / countFamilia) : null;
    const diffFamiliaMin =
      mediaFamiliaSeg !== null
        ? Number(((mediaSegundos - mediaFamiliaSeg) / 60).toFixed(1))
        : null;

    return {
      totalPartidas: sorted.length,
      mediaSegundos,
      medianaSegundos,
      minSegundos: sorted[0]!,
      maxSegundos: sorted[sorted.length - 1]!,
      diffFamiliaMin,
    };
  }, [partidasGranulares, jogador.id]);

  async function handleCopyLink() {
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}/jogador/${jogador.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback silencioso caso o navegador bloqueie clipboard
    }
  }

  return (
    <div className="space-y-5">
      {/* Barra superior de ações */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {variant === "page" ? (
          <Link
            href="/ranking-historico"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/40 px-3 py-1.5 text-xs font-bold text-white/80 transition hover:border-white/30 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar para o Hall da Fama
          </Link>
        ) : (
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-amber-300">
            ♠ ♥ ♦ ♣ Ficha do Jogador
          </span>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/45 px-3 py-1.5 text-xs font-bold text-white transition hover:border-amber-400/50 hover:text-amber-300"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Link copiado!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copiar link da ficha
              </>
            )}
          </button>

          {variant === "modal" && (
            <Link
              href={`/jogador/${jogador.id}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-black transition hover:bg-amber-300"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Abrir página completa
            </Link>
          )}

          {variant === "modal" && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar ficha do jogador"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-black/50 text-white/75 transition hover:border-brand-red hover:bg-brand-red hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Cabeçalho da Ficha + Estante de Conquistas */}
      <section className="relative overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-br from-brand-dark via-brand-dark to-black/90 p-5 shadow-felt sm:p-6">
        <span className="pointer-events-none absolute -right-4 -top-6 select-none text-8xl text-white/[0.04]">
          ♠
        </span>

        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          {/* Identidade do Jogador */}
          <div className="flex items-center gap-4">
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-amber-400/60 bg-gradient-to-br from-[#014A24] via-emerald-950 to-black font-mono text-2xl font-black text-amber-300 shadow-lg sm:h-20 sm:w-20 sm:text-3xl">
              {jogador.iniciais}
              {jogador.posicaoRankingHistorico !== null && (
                <span className="absolute -bottom-2 -right-2 rounded-lg bg-amber-400 px-1.5 py-0.5 font-mono text-[10px] font-black text-black shadow">
                  #{jogador.posicaoRankingHistorico}
                </span>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-2xl font-extrabold text-white sm:text-3xl">
                  {jogador.nome}
                </h2>
                {jogador.status === "LENDA" ? (
                  <LendaBadge />
                ) : jogador.status === "ATIVO" ? (
                  <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-400/35">
                    Ativo
                  </span>
                ) : (
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-white/65 ring-1 ring-white/20">
                    Inativo
                  </span>
                )}
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/65">
                {jogador.apelido && (
                  <span>
                    Apelido:{" "}
                    <strong className="text-white/90">{jogador.apelido}</strong>
                  </span>
                )}
                {jogador.idadeAtual !== null && (
                  <span>
                    <strong className="text-white/90">
                      {jogador.idadeAtual} anos
                    </strong>
                  </span>
                )}
                <span>
                  Carreira:{" "}
                  <strong className="text-amber-300">
                    {conquistas.pontosCampeonato} pts
                  </strong>
                  {conquistas.aproveitamentoCarreira !== null && (
                    <>
                      {" · "}
                      <strong className="text-emerald-300">
                        {formatPercent(conquistas.aproveitamentoCarreira)}
                      </strong>{" "}
                      ({conquistas.vitoriasCarreira}V /{" "}
                      {conquistas.jogosCarreira}J)
                    </>
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Estante de Conquistas */}
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            <div className="rounded-2xl border border-amber-400/35 bg-amber-400/10 px-3 py-2.5 text-center">
              <div className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase text-amber-300">
                <Trophy className="h-3.5 w-3.5" /> Ouros
              </div>
              <p className="mt-1 font-mono text-xl font-extrabold text-amber-300">
                {conquistas.ouros}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-300/25 bg-slate-300/10 px-3 py-2.5 text-center">
              <div className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase text-slate-200">
                <Medal className="h-3.5 w-3.5" /> Pratas
              </div>
              <p className="mt-1 font-mono text-xl font-extrabold text-slate-100">
                {conquistas.pratas}
              </p>
            </div>

            <div className="rounded-2xl border border-orange-400/25 bg-orange-400/10 px-3 py-2.5 text-center">
              <div className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase text-orange-300">
                <Medal className="h-3.5 w-3.5" /> Bronzes
              </div>
              <p className="mt-1 font-mono text-xl font-extrabold text-orange-300">
                {conquistas.bronzes}
              </p>
            </div>

            <div className="rounded-2xl border border-white/15 bg-black/40 px-3 py-2.5 text-center">
              <div className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase text-white/65">
                <Scissors className="h-3.5 w-3.5 text-amber-300" /> Cortes
              </div>
              <p className="mt-1 font-mono text-xl font-extrabold text-white">
                {conquistas.cortes2014Plus}
              </p>
              <p className="text-[9px] text-white/45">
                {conquistas.jogosPorCorte2014Plus !== null
                  ? `1/${conquistas.jogosPorCorte2014Plus}J`
                  : "2014+"}
              </p>
            </div>

            <div className="col-span-2 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-2.5 text-center sm:col-span-1">
              <div className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase text-emerald-300">
                <CalendarRange className="h-3.5 w-3.5" /> Edições
              </div>
              <p className="mt-1 font-mono text-xl font-extrabold text-white">
                {conquistas.edicoesDisputadas}
                <span className="text-xs font-normal text-white/50">
                  /{conquistas.totalEdicoesHistoria}
                </span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4 Cards de Recordes Pessoais & Ritmo de Jogo */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* Recorde 1: Melhor Edição (Pontos) */}
        <div className="rounded-2xl border border-amber-400/30 bg-black/40 p-4">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-300">
            <span>Melhor Edição (Pontos)</span>
            <Award className="h-4 w-4" />
          </div>
          {recordes.melhorEdicaoPontos ? (
            <>
              <p className="mt-2 font-mono text-2xl font-extrabold text-white">
                {recordes.melhorEdicaoPontos.pontos} pts{" "}
                <span className="text-sm font-bold text-amber-300">
                  · {recordes.melhorEdicaoPontos.ano}
                </span>
              </p>
              <p className="mt-1 text-xs text-white/60">
                {recordes.melhorEdicaoPontos.posicao !== null
                  ? `${recordes.melhorEdicaoPontos.posicao}º lugar no torneio`
                  : recordes.melhorEdicaoPontos.campeonatoNome}
              </p>
            </>
          ) : (
            <p className="mt-2 text-xs text-white/45">
              Sem pontuação registrada no ranking.
            </p>
          )}
        </div>

        {/* Recorde 2: Melhor Aproveitamento */}
        <div className="rounded-2xl border border-emerald-400/30 bg-black/40 p-4">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-emerald-300">
            <span>Melhor Aproveitamento</span>
            <Flame className="h-4 w-4" />
          </div>
          {recordes.melhorAproveitamento ? (
            <>
              <p className="mt-2 font-mono text-2xl font-extrabold text-white">
                {formatPercent(recordes.melhorAproveitamento.aproveitamento)}{" "}
                <span className="text-sm font-bold text-emerald-300">
                  · {recordes.melhorAproveitamento.ano}
                </span>
              </p>
              <p className="mt-1 text-xs text-white/60">
                {recordes.melhorAproveitamento.vitorias}V em{" "}
                {recordes.melhorAproveitamento.jogos} jogos
                {!recordes.melhorAproveitamento.elegivel && " (abaixo do corte)"}
              </p>
            </>
          ) : (
            <p className="mt-2 text-xs text-white/45">
              Sem edições com contagem de jogos.
            </p>
          )}
        </div>

        {/* Recorde 3: Recorde de Cortes em 1 Ano */}
        <div className="rounded-2xl border border-brand-red/35 bg-black/40 p-4">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-rose-300">
            <span>Recorde de Cortes (1 Ano)</span>
            <Scissors className="h-4 w-4" />
          </div>
          {recordes.recordeCortesAno ? (
            <>
              <p className="mt-2 font-mono text-2xl font-extrabold text-white">
                {recordes.recordeCortesAno.cortes}{" "}
                {recordes.recordeCortesAno.cortes === 1 ? "corte" : "cortes"}{" "}
                <span className="text-sm font-bold text-rose-300">
                  · {recordes.recordeCortesAno.ano}
                </span>
              </p>
              <p className="mt-1 text-xs text-white/60">
                Em {recordes.recordeCortesAno.jogos} jogos naquela edição (2014+)
              </p>
            </>
          ) : (
            <p className="mt-2 text-xs text-white/45">
              Nenhum corte registrado a partir de 2014.
            </p>
          )}
        </div>

        {/* Card 4: Tempo Médio de Jogo */}
        <div className="rounded-2xl border border-sky-400/30 bg-black/40 p-4">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-sky-300">
            <span>Tempo Médio de Jogo</span>
            <Clock className="h-4 w-4" />
          </div>
          {tempoStats ? (
            <>
              <p className="mt-2 font-mono text-2xl font-extrabold text-white">
                {formatDuration(tempoStats.mediaSegundos)}
              </p>
              <p className="mt-1 text-xs text-white/60">
                Mediana:{" "}
                <strong className="font-mono text-white/85">
                  {formatDuration(tempoStats.medianaSegundos)}
                </strong>{" "}
                · {tempoStats.totalPartidas}{" "}
                {tempoStats.totalPartidas === 1 ? "jogo" : "jogos"}
              </p>
              <p className="mt-0.5 text-[11px] text-white/45">
                Mín {formatDuration(tempoStats.minSegundos)} · Máx{" "}
                {formatDuration(tempoStats.maxSegundos)}
                {tempoStats.diffFamiliaMin !== null &&
                  Math.abs(tempoStats.diffFamiliaMin) >= 0.5 && (
                    <span
                      className={`ml-1.5 font-semibold ${
                        tempoStats.diffFamiliaMin > 0
                          ? "text-orange-300"
                          : "text-emerald-300"
                      }`}
                    >
                      ({tempoStats.diffFamiliaMin > 0 ? "+" : ""}
                      {tempoStats.diffFamiliaMin.toFixed(1).replace(".", ",")}{" "}
                      min vs. média)
                    </span>
                  )}
              </p>
            </>
          ) : (
            <p className="mt-2 text-xs text-white/45">
              Sem partidas cronometradas registradas ainda.
            </p>
          )}
        </div>
      </section>

      {/* Gráficos: Trajetória nas Edições + Jogador vs Média da Família */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Gráfico 1: Trajetória nas Edições */}
        <div className="rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-5 lg:col-span-7">
          <div className="mb-3">
            <h3 className="flex items-center gap-2 text-base font-extrabold text-white">
              <TrendingUp className="h-4 w-4 text-amber-400" />
              Trajetória nas Edições (Pontos de Campeonato)
            </h3>
            <p className="mt-0.5 text-[11px] text-white/55">
              Lacunas indicam anos sem participação; <code>0</code> indica que
              jogou sem pontuar/fora do corte.
            </p>
          </div>

          <div className="h-[260px] w-full sm:h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={trajetoria}
                margin={{ top: 10, right: 12, left: 0, bottom: 6 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.08)"
                />
                <XAxis
                  dataKey="anoLabel"
                  stroke="rgba(255,255,255,0.55)"
                  tick={{ fill: "rgba(255,255,255,0.75)", fontSize: 11 }}
                />
                <YAxis
                  allowDecimals={false}
                  stroke="rgba(255,255,255,0.55)"
                  tick={{ fill: "rgba(255,255,255,0.75)", fontSize: 11 }}
                  width={32}
                />
                <Tooltip content={<TrajetoriaTooltip />} />
                <Line
                  type="monotone"
                  dataKey="pontos"
                  name="Pontos Camp."
                  stroke="#F59E0B"
                  strokeWidth={2.8}
                  connectNulls={false}
                  dot={{ r: 4, fill: "#F59E0B", stroke: "#000", strokeWidth: 1 }}
                  activeDot={{ r: 6, fill: "#FF0513", stroke: "#FFF" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Gráfico 2: Jogador vs. Média da Família */}
        <div className="rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-5 lg:col-span-5">
          <div className="mb-2">
            <h3 className="flex items-center gap-2 text-base font-extrabold text-white">
              <Crosshair className="h-4 w-4 text-emerald-400" />
              {jogador.nome} vs. Média da Família
            </h3>
            <p className="mt-0.5 text-[11px] text-white/55">
              4 indicadores normalizados (0–100) frente aos jogadores elegíveis.
            </p>
          </div>

          <div className="h-[225px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart
                data={radarComparativo}
                cx="50%"
                cy="50%"
                outerRadius="72%"
              >
                <PolarGrid stroke="rgba(255,255,255,0.14)" />
                <PolarAngleAxis
                  dataKey="shortLabel"
                  tick={{ fill: "rgba(255,255,255,0.8)", fontSize: 11 }}
                />
                <PolarRadiusAxis
                  angle={30}
                  domain={[0, 100]}
                  tick={false}
                  axisLine={false}
                />
                <Tooltip
                  content={<RadarCustomTooltip jogadorNome={jogador.nome} />}
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Radar
                  name={jogador.nome}
                  dataKey="jogadorScore"
                  stroke="#F59E0B"
                  fill="#F59E0B"
                  fillOpacity={0.35}
                  strokeWidth={2}
                />
                <Radar
                  name="Média da Família"
                  dataKey="familiaScore"
                  stroke="#10B981"
                  fill="#10B981"
                  fillOpacity={0.2}
                  strokeWidth={2}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          {/* Valores reais compactos para leitura rápida */}
          <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px]">
            {radarComparativo.map((m) => (
              <div
                key={m.shortLabel}
                className="rounded-lg bg-white/5 px-2.5 py-1.5"
              >
                <p className="text-[10px] text-white/50">{m.shortLabel}</p>
                <p className="font-mono font-bold text-amber-300">
                  {m.jogadorValorTexto}{" "}
                  <span className="font-normal text-white/50">
                    vs {m.familiaValorTexto}
                  </span>
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Sinergia & Parceiros de Mesa (Partidas 3x3) */}
      <SinergiaParceirosSection
        jogadorId={jogador.id}
        partidasGranulares={partidasGranulares}
        edicaoAtualId={edicaoAtualId}
        edicaoAtualNome={edicaoAtualNome}
      />

      {/* Tabela Cronológica do Jogador (2024 -> 2005) */}
      <section className="rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-5">
        <div className="mb-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-base font-extrabold text-white">
              Histórico Cronológico ({cronologiaExibida.length} edições)
            </h3>
            <p className="text-[11px] text-white/55">
              Ordem decrescente · 2005–2008 sem contagem de jogos · Cortes a
              partir de 2014.
            </p>
          </div>

          <div className="inline-flex rounded-xl border border-white/15 bg-black/50 p-1 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setApenasDisputadas(false)}
              className={`rounded-lg px-2.5 py-1 transition ${
                !apenasDisputadas
                  ? "bg-amber-400 text-black"
                  : "text-white/65 hover:text-white"
              }`}
            >
              Todas ({cronologia.length})
            </button>
            <button
              type="button"
              onClick={() => setApenasDisputadas(true)}
              className={`rounded-lg px-2.5 py-1 transition ${
                apenasDisputadas
                  ? "bg-emerald-500 text-black"
                  : "text-white/65 hover:text-white"
              }`}
            >
              Disputadas ({conquistas.edicoesDisputadas})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-white/10 bg-black/40">
          <table className="min-w-full divide-y divide-white/10 text-left text-xs">
            <thead className="bg-black/65 text-[10px] uppercase tracking-wider text-white/60">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Ano</th>
                <th className="px-3 py-2.5 font-semibold">Torneio</th>
                <th className="px-3 py-2.5 text-center font-semibold">Pos.</th>
                <th className="px-3 py-2.5 text-center font-semibold text-amber-300">
                  Pts Camp.
                </th>
                <th className="px-3 py-2.5 text-center font-semibold">Jogos</th>
                <th className="px-3 py-2.5 text-center font-semibold">V</th>
                <th className="hidden px-3 py-2.5 text-center font-semibold sm:table-cell">
                  D
                </th>
                <th className="px-3 py-2.5 text-center font-semibold">
                  Aprov. %
                </th>
                <th className="px-3 py-2.5 text-center font-semibold">
                  Cortes
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-white/85">
              {cronologiaExibida.map((row) => {
                const isOuro = row.participou && row.posicao === 1;
                const isPodio =
                  row.participou &&
                  (row.posicao === 2 || row.posicao === 3);
                const hideJogos =
                  !row.participou || row.semContagemJogos || row.jogos === 0;

                return (
                  <tr
                    key={row.campeonato_id}
                    className={`transition-colors ${
                      isOuro
                        ? "bg-amber-400/15"
                        : isPodio
                        ? "bg-emerald-500/10"
                        : !row.participou
                        ? "text-white/40"
                        : "hover:bg-white/5"
                    }`}
                  >
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono font-bold text-white">
                      {row.ano}
                    </td>

                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={`/campeonato/${row.campeonato_id}`}
                          className="font-medium hover:text-amber-300 hover:underline"
                        >
                          {row.campeonatoNome}
                        </Link>
                        {!row.participou && (
                          <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-white/40">
                            Não participou
                          </span>
                        )}
                        {row.participou &&
                          !row.elegivel &&
                          row.jogos > 0 && (
                            <span className="rounded bg-zinc-700/80 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-200">
                              Não elegível
                            </span>
                          )}
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-3 py-2.5 text-center font-bold">
                      {!row.participou ? (
                        "—"
                      ) : row.posicao === 1 ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-2 py-0.5 text-[11px] font-extrabold text-black">
                          <Trophy className="h-3 w-3" /> 1º
                        </span>
                      ) : row.posicao === 2 ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-200/20 px-2 py-0.5 text-[11px] font-bold text-slate-100 ring-1 ring-slate-200/35">
                          2º
                        </span>
                      ) : row.posicao === 3 ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-orange-400/20 px-2 py-0.5 text-[11px] font-bold text-orange-300 ring-1 ring-orange-400/35">
                          3º
                        </span>
                      ) : row.posicao !== null ? (
                        `${row.posicao}º`
                      ) : (
                        "—"
                      )}
                    </td>

                    <td className="whitespace-nowrap px-3 py-2.5 text-center font-mono font-extrabold text-amber-300">
                      {row.participou ? row.pontosCampeonato : "—"}
                    </td>

                    <td className="whitespace-nowrap px-3 py-2.5 text-center">
                      {hideJogos ? "—" : row.jogos}
                    </td>

                    <td className="whitespace-nowrap px-3 py-2.5 text-center font-semibold">
                      {hideJogos ? "—" : row.vitorias}
                    </td>

                    <td className="hidden whitespace-nowrap px-3 py-2.5 text-center text-white/60 sm:table-cell">
                      {hideJogos ? "—" : row.derrotas}
                    </td>

                    <td className="whitespace-nowrap px-3 py-2.5 text-center">
                      {hideJogos || row.aproveitamento === null ? (
                        "—"
                      ) : (
                        <span className="font-bold text-emerald-300">
                          {formatPercent(row.aproveitamento)}
                        </span>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-3 py-2.5 text-center font-mono">
                      {!row.participou || row.ano < 2014 || row.cortes === null
                        ? "—"
                        : row.cortes}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

