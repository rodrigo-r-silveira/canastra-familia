"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { Swords, Trophy, TrendingUp } from "lucide-react";
import type {
  EvolucaoSexoRow,
  SexoGrupoStats,
} from "@/lib/analytics/demografiaDuelos";
import { formatPercent } from "@/lib/utils/format";

interface BatalhaSexosSectionProps {
  mulheres: SexoGrupoStats;
  homens: SexoGrupoStats;
  evolucaoSexo: EvolucaoSexoRow[];
}

interface MetricRowProps {
  label: string;
  sublabel?: string;
  mulheresValor: number;
  homensValor: number;
  mulheresTexto: string;
  homensTexto: string;
  mulheresDetalhe?: string;
  homensDetalhe?: string;
}

function HeadToHeadBarRow({
  label,
  sublabel,
  mulheresValor,
  homensValor,
  mulheresTexto,
  homensTexto,
  mulheresDetalhe,
  homensDetalhe,
}: MetricRowProps) {
  const total = mulheresValor + homensValor;
  const pctMulheres = total > 0 ? (mulheresValor / total) * 100 : 50;
  const pctHomens = total > 0 ? 100 - pctMulheres : 50;
  const fWins = mulheresValor > homensValor;
  const mWins = homensValor > mulheresValor;

  return (
    <div className="rounded-xl border border-white/10 bg-black/35 p-3 sm:p-3.5">
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <div className="text-left">
          <span
            className={`font-mono text-sm font-extrabold sm:text-base ${
              fWins ? "text-rose-400" : "text-white/85"
            }`}
          >
            {mulheresTexto}
          </span>
          {mulheresDetalhe && (
            <span className="ml-1.5 hidden text-[11px] text-white/55 sm:inline">
              {mulheresDetalhe}
            </span>
          )}
        </div>

        <div className="text-center">
          <span className="text-[11px] font-bold uppercase tracking-wider text-white/75">
            {label}
          </span>
          {sublabel && (
            <span className="block text-[10px] text-white/45">{sublabel}</span>
          )}
        </div>

        <div className="text-right">
          {homensDetalhe && (
            <span className="mr-1.5 hidden text-[11px] text-white/55 sm:inline">
              {homensDetalhe}
            </span>
          )}
          <span
            className={`font-mono text-sm font-extrabold sm:text-base ${
              mWins ? "text-amber-300" : "text-white/85"
            }`}
          >
            {homensTexto}
          </span>
        </div>
      </div>

      {/* Barra de proporção visual */}
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full bg-gradient-to-r from-[#FF0513] to-rose-400 transition-all duration-500"
          style={{ width: `${pctMulheres.toFixed(1)}%` }}
        />
        <div
          className="h-full bg-gradient-to-r from-amber-500 to-amber-300 transition-all duration-500"
          style={{ width: `${pctHomens.toFixed(1)}%` }}
        />
      </div>

      {(mulheresDetalhe || homensDetalhe) && (
        <div className="mt-1 flex items-center justify-between text-[10px] text-white/50 sm:hidden">
          <span>{mulheresDetalhe ?? ""}</span>
          <span>{homensDetalhe ?? ""}</span>
        </div>
      )}
    </div>
  );
}

interface AreaTooltipPayload {
  payload?: EvolucaoSexoRow;
}

function EvolucaoSexoTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<AreaTooltipPayload>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  const diff = Math.abs(row.mulheres - row.homens);

  return (
    <div className="rounded-xl border border-white/15 bg-black/95 p-3 text-xs shadow-felt">
      <p className="mb-1.5 border-b border-white/10 pb-1 font-bold text-white">
        Edição {row.ano}
      </p>
      <div className="space-y-1 text-white/85">
        <p className="flex items-center justify-between gap-4">
          <span className="text-rose-400">♀ Mulheres:</span>
          <strong className="font-mono text-white">{row.mulheres} pts</strong>
        </p>
        <p className="flex items-center justify-between gap-4">
          <span className="text-amber-300">♂ Homens:</span>
          <strong className="font-mono text-white">{row.homens} pts</strong>
        </p>
        <div className="mt-1.5 border-t border-white/10 pt-1 text-[11px]">
          {row.vencedorEdicao === "F" && (
            <span className="font-semibold text-rose-300">
              Domínio Feminino (+{diff} pts)
            </span>
          )}
          {row.vencedorEdicao === "M" && (
            <span className="font-semibold text-amber-300">
              Domínio Masculino (+{diff} pts)
            </span>
          )}
          {row.vencedorEdicao === "EMPATE" && (
            <span className="font-semibold text-emerald-300">
              Empate na edição!
            </span>
          )}
          {row.vencedorEdicao === "SEM_PONTOS" && (
            <span className="text-white/50">Sem pontos registrados</span>
          )}
        </div>
      </div>
    </div>
  );
}

export function BatalhaSexosSection({
  mulheres,
  homens,
  evolucaoSexo,
}: BatalhaSexosSectionProps) {
  const edicoesDominioF = evolucaoSexo.filter(
    (e) => e.vencedorEdicao === "F"
  ).length;
  const edicoesDominioM = evolucaoSexo.filter(
    (e) => e.vencedorEdicao === "M"
  ).length;
  const edicoesEmpate = evolucaoSexo.filter(
    (e) => e.vencedorEdicao === "EMPATE"
  ).length;

  return (
    <div className="space-y-6">
      {/* Card Duplo Head-to-Head */}
      <div className="rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-6">
        <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-white">
              <Swords className="h-5 w-5 text-brand-red" />
              Batalha dos Sexos — Placar Head-to-Head
            </h3>
            <p className="mt-0.5 text-xs text-white/60">
              Confronto direto entre mulheres e homens na história da mesa.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px] font-bold">
            <span className="rounded-lg bg-rose-500/20 px-2.5 py-1 text-rose-300 ring-1 ring-rose-400/30">
              ♀ {edicoesDominioF} anos dominados
            </span>
            <span className="rounded-lg bg-amber-400/20 px-2.5 py-1 text-amber-300 ring-1 ring-amber-400/30">
              ♂ {edicoesDominioM} anos dominados
            </span>
            {edicoesEmpate > 0 && (
              <span className="rounded-lg bg-white/10 px-2.5 py-1 text-white/75">
                {edicoesEmpate} empates
              </span>
            )}
          </div>
        </div>

        {/* Cabeçalho Versus (Mulheres vs Homens) */}
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
          {/* Lado Mulheres */}
          <div className="flex items-center justify-between rounded-2xl border border-rose-400/35 bg-gradient-to-br from-[#FF0513]/25 via-rose-950/50 to-black/70 p-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-rose-300">
                ♥ ♦ Time Feminino
              </span>
              <h4 className="mt-0.5 text-xl font-extrabold text-white sm:text-2xl">
                Mulheres ♀
              </h4>
              <p className="mt-0.5 text-xs text-white/65">
                {mulheres.jogadoresCount} jogadoras no filtro
              </p>
            </div>
            <div className="text-right">
              <div className="inline-flex items-center gap-1 rounded-xl bg-rose-500/25 px-3 py-1.5 text-rose-200 ring-1 ring-rose-400/40">
                <Trophy className="h-4 w-4 text-amber-300" />
                <span className="font-mono text-xl font-extrabold">
                  {mulheres.titulos}
                </span>
              </div>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-white/55">
                {mulheres.titulos === 1 ? "Título" : "Títulos"}
              </p>
            </div>
          </div>

          {/* Badge VS central */}
          <div className="flex items-center justify-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-amber-400/60 bg-black text-sm font-black tracking-tight text-amber-300 shadow-lg">
              VS
            </span>
          </div>

          {/* Lado Homens */}
          <div className="flex items-center justify-between rounded-2xl border border-amber-400/35 bg-gradient-to-br from-amber-500/20 via-emerald-950/60 to-black/70 p-4">
            <div className="order-2 text-right sm:order-2">
              <span className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
                ♠ ♣ Time Masculino
              </span>
              <h4 className="mt-0.5 text-xl font-extrabold text-white sm:text-2xl">
                Homens ♂
              </h4>
              <p className="mt-0.5 text-xs text-white/65">
                {homens.jogadoresCount} jogadores no filtro
              </p>
            </div>
            <div className="order-1 text-left sm:order-1">
              <div className="inline-flex items-center gap-1 rounded-xl bg-amber-400/20 px-3 py-1.5 text-amber-200 ring-1 ring-amber-400/40">
                <Trophy className="h-4 w-4 text-amber-300" />
                <span className="font-mono text-xl font-extrabold">
                  {homens.titulos}
                </span>
              </div>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-white/55">
                {homens.titulos === 1 ? "Título" : "Títulos"}
              </p>
            </div>
          </div>
        </div>

        {/* Barras de Proporção Visual */}
        <div className="space-y-2.5">
          <HeadToHeadBarRow
            label="Títulos (1º Lugar)"
            mulheresValor={mulheres.titulos}
            homensValor={homens.titulos}
            mulheresTexto={String(mulheres.titulos)}
            homensTexto={String(homens.titulos)}
          />
          <HeadToHeadBarRow
            label="Pódios (1º, 2º e 3º)"
            mulheresValor={mulheres.podios}
            homensValor={homens.podios}
            mulheresTexto={String(mulheres.podios)}
            homensTexto={String(homens.podios)}
          />
          <HeadToHeadBarRow
            label="Pontos Históricos Acumulados"
            sublabel="Soma de pontos_campeonato"
            mulheresValor={mulheres.pontosCampeonato}
            homensValor={homens.pontosCampeonato}
            mulheresTexto={`${mulheres.pontosCampeonato} pts`}
            homensTexto={`${homens.pontosCampeonato} pts`}
          />
          <HeadToHeadBarRow
            label="Vitórias & Aproveitamento"
            sublabel="Apenas edições com jogos > 0"
            mulheresValor={mulheres.aproveitamento ?? 0}
            homensValor={homens.aproveitamento ?? 0}
            mulheresTexto={
              mulheres.aproveitamento !== null
                ? formatPercent(mulheres.aproveitamento)
                : "—"
            }
            homensTexto={
              homens.aproveitamento !== null
                ? formatPercent(homens.aproveitamento)
                : "—"
            }
            mulheresDetalhe={`${mulheres.vitorias}V / ${mulheres.jogos}J`}
            homensDetalhe={`${homens.vitorias}V / ${homens.jogos}J`}
          />
          <HeadToHeadBarRow
            label="Total de Cortes (2014+)"
            mulheresValor={mulheres.cortes}
            homensValor={homens.cortes}
            mulheresTexto={String(mulheres.cortes)}
            homensTexto={String(homens.cortes)}
            mulheresDetalhe={
              mulheres.jogosPorCorte !== null
                ? `1 a cada ${mulheres.jogosPorCorte}J`
                : undefined
            }
            homensDetalhe={
              homens.jogosPorCorte !== null
                ? `1 a cada ${homens.jogosPorCorte}J`
                : undefined
            }
          />
          <HeadToHeadBarRow
            label="Jogadores no Grupo"
            mulheresValor={mulheres.jogadoresCount}
            homensValor={homens.jogadoresCount}
            mulheresTexto={String(mulheres.jogadoresCount)}
            homensTexto={String(homens.jogadoresCount)}
          />
        </div>
      </div>

      {/* Gráfico de Evolução Ano a Ano por Sexo */}
      <div className="rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-6">
        <div className="mb-4">
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-white">
            <TrendingUp className="h-5 w-5 text-amber-400" />
            Evolução por Sexo — Pontos de Campeonato por Edição
          </h3>
          <p className="mt-0.5 text-xs text-white/60">
            Soma anual de <code>pontos_campeonato</code> conquistados por
            Mulheres vs. Homens em cada torneio.
          </p>
        </div>

        {evolucaoSexo.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 py-10 text-center text-xs text-white/50">
            Nenhuma edição encontrada para o filtro selecionado.
          </div>
        ) : (
          <div className="h-[310px] w-full sm:h-[360px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={evolucaoSexo}
                margin={{ top: 10, right: 14, left: 0, bottom: 8 }}
              >
                <defs>
                  <linearGradient id="gradMulheres" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FF0513" stopOpacity={0.5} />
                    <stop offset="95%" stopColor="#FF0513" stopOpacity={0.04} />
                  </linearGradient>
                  <linearGradient id="gradHomens" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.5} />
                    <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.04} />
                  </linearGradient>
                </defs>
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
                  width={36}
                />
                <Tooltip content={<EvolucaoSexoTooltip />} />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Area
                  type="monotone"
                  dataKey="mulheres"
                  name="♀ Mulheres (pts)"
                  stroke="#FB7185"
                  strokeWidth={2.5}
                  fill="url(#gradMulheres)"
                  dot={{ r: 3.5, fill: "#FB7185" }}
                  activeDot={{ r: 5.5 }}
                />
                <Area
                  type="monotone"
                  dataKey="homens"
                  name="♂ Homens (pts)"
                  stroke="#F59E0B"
                  strokeWidth={2.5}
                  fill="url(#gradHomens)"
                  dot={{ r: 3.5, fill: "#F59E0B" }}
                  activeDot={{ r: 5.5 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
