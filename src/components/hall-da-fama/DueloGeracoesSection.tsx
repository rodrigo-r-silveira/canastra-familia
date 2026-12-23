"use client";

import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { Users, Crown, Target, Info } from "lucide-react";
import type { GeracaoStats } from "@/lib/analytics/demografiaDuelos";
import { formatPercent } from "@/lib/utils/format";

interface DueloGeracoesSectionProps {
  geracoes: GeracaoStats[];
  semDataNascimentoNomes: string[];
  onSelectPlayer?: (jogadorId: string) => void;
}

interface GeracaoChartRow {
  shortLabel: string;
  titulo: string;
  faixaLabel: string;
  aproveitamento: number;
  aproveitamentoReal: number | null;
  mediaPontosPorParticipacao: number;
  jogadoresCount: number;
  jogos: number;
  vitorias: number;
  titulos: number;
  nomesJogadores: string[];
}

interface GeracaoTooltipPayload {
  payload?: GeracaoChartRow;
}

function GeracaoCustomTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<GeracaoTooltipPayload>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="max-w-[280px] rounded-xl border border-white/15 bg-black/95 p-3 text-xs shadow-felt">
      <div className="mb-1.5 border-b border-white/10 pb-1">
        <p className="font-bold text-white">
          {row.shortLabel} · {row.titulo}
        </p>
        <p className="text-[10px] text-white/55">{row.faixaLabel}</p>
      </div>
      <div className="space-y-1 text-white/85">
        <p>
          Aproveitamento Médio:{" "}
          <strong className="text-emerald-300">
            {row.aproveitamentoReal !== null
              ? formatPercent(row.aproveitamentoReal)
              : "—"}
          </strong>
        </p>
        <p>
          Média Pts / Participação:{" "}
          <strong className="text-amber-300">
            {row.mediaPontosPorParticipacao.toFixed(2).replace(".", ",")} pts
          </strong>
        </p>
        <p>
          Jogos (2009+): <strong>{row.jogos}</strong> ({row.vitorias}V) ·{" "}
          Títulos: <strong className="text-amber-300">{row.titulos}</strong>
        </p>
      </div>
      <div className="mt-2 border-t border-white/10 pt-1.5">
        <p className="text-[10px] font-bold uppercase tracking-wider text-white/50">
          Jogadores ({row.jogadoresCount}):
        </p>
        <p className="mt-0.5 text-[11px] leading-snug text-white/80">
          {row.nomesJogadores.length > 0
            ? row.nomesJogadores.join(", ")
            : "Nenhum jogador neste filtro"}
        </p>
      </div>
    </div>
  );
}

const GERACAO_ACCENT: Record<
  GeracaoStats["key"],
  { border: string; badge: string }
> = {
  sub25: {
    border: "border-emerald-400/35",
    badge: "bg-emerald-500/20 text-emerald-300",
  },
  "26a45": {
    border: "border-sky-400/35",
    badge: "bg-sky-500/20 text-sky-300",
  },
  "46a60": {
    border: "border-amber-400/35",
    badge: "bg-amber-400/20 text-amber-300",
  },
  "60plus": {
    border: "border-rose-400/35",
    badge: "bg-rose-500/20 text-rose-300",
  },
};

export function DueloGeracoesSection({
  geracoes,
  semDataNascimentoNomes,
  onSelectPlayer,
}: DueloGeracoesSectionProps) {
  const chartData: GeracaoChartRow[] = geracoes.map((g) => ({
    shortLabel: g.shortLabel,
    titulo: g.titulo,
    faixaLabel: g.faixaLabel,
    aproveitamento: g.aproveitamento ?? 0,
    aproveitamentoReal: g.aproveitamento,
    mediaPontosPorParticipacao: g.mediaPontosPorParticipacao,
    jogadoresCount: g.jogadoresCount,
    jogos: g.jogos,
    vitorias: g.vitorias,
    titulos: g.titulos,
    nomesJogadores: g.jogadores.map((j) => `${j.nome} (${j.idade})`),
  }));

  const hasAnyPlayer = geracoes.some((g) => g.jogadoresCount > 0);

  return (
    <div className="rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-6">
      <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-white">
            <Users className="h-5 w-5 text-emerald-400" />
            Duelo de Gerações
          </h3>
          <p className="mt-0.5 text-xs text-white/60">
            Aproveitamento médio (%) e média de pontos por participação em cada
            faixa etária atual. Passe o mouse sobre as barras para ver os
            integrantes.
          </p>
        </div>
      </div>

      {/* Gráfico Comparativo de Gerações */}
      {!hasAnyPlayer ? (
        <div className="rounded-xl border border-dashed border-white/10 py-10 text-center text-xs text-white/50">
          Nenhum jogador com data de nascimento cadastrada neste filtro.
        </div>
      ) : (
        <div className="h-[310px] w-full sm:h-[360px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={chartData}
              margin={{ top: 12, right: 12, left: 0, bottom: 8 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="rgba(255,255,255,0.08)"
              />
              <XAxis
                dataKey="shortLabel"
                stroke="rgba(255,255,255,0.6)"
                tick={{ fill: "rgba(255,255,255,0.85)", fontSize: 12 }}
              />
              <YAxis
                yAxisId="left"
                domain={[0, 100]}
                unit="%"
                stroke="#10B981"
                tick={{ fill: "#10B981", fontSize: 11 }}
                width={42}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                stroke="#F59E0B"
                tick={{ fill: "#F59E0B", fontSize: 11 }}
                width={38}
              />
              <Tooltip content={<GeracaoCustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar
                yAxisId="left"
                dataKey="aproveitamento"
                name="Aproveitamento Médio (%)"
                fill="#10B981"
                radius={[6, 6, 0, 0]}
                maxBarSize={42}
              />
              <Bar
                yAxisId="right"
                dataKey="mediaPontosPorParticipacao"
                name="Média Pts / Participação"
                fill="#F59E0B"
                radius={[6, 6, 0, 0]}
                maxBarSize={42}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Cards de MVP + Integrantes de cada geração */}
      <div className="mt-5 grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
        {geracoes.map((g) => {
          const style = GERACAO_ACCENT[g.key];
          const showSecondMvp =
            g.mvpAproveitamento &&
            g.mvpPontos &&
            g.mvpAproveitamento.jogador_id !== g.mvpPontos.jogador_id;

          return (
            <div
              key={g.key}
              className={`flex flex-col justify-between rounded-2xl border ${style.border} bg-brand-dark/80 p-4`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-lg px-2 py-0.5 text-[11px] font-extrabold ${style.badge}`}
                  >
                    {g.shortLabel}
                  </span>
                  <span className="text-[11px] text-white/55">
                    {g.jogadoresCount}{" "}
                    {g.jogadoresCount === 1 ? "jogador" : "jogadores"}
                  </span>
                </div>

                <h4 className="mt-2 text-sm font-extrabold text-white">
                  {g.titulo}
                </h4>
                <p className="text-[11px] text-white/55">{g.faixaLabel}</p>

                {/* Resumo numérico da faixa */}
                <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-black/40 p-2.5 text-center">
                  <div>
                    <p className="text-[10px] uppercase text-white/50">
                      Aprov. Médio
                    </p>
                    <p className="font-mono text-sm font-extrabold text-emerald-300">
                      {g.aproveitamento !== null
                        ? formatPercent(g.aproveitamento)
                        : "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase text-white/50">
                      Pts / Edição
                    </p>
                    <p className="font-mono text-sm font-extrabold text-amber-300">
                      {g.mediaPontosPorParticipacao
                        .toFixed(1)
                        .replace(".", ",")}
                    </p>
                  </div>
                </div>

                {/* Destaque MVP */}
                <div className="mt-3 space-y-2">
                  {g.mvpPontos ? (
                    <div className="rounded-xl border border-amber-400/25 bg-amber-400/10 p-2.5">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                        <Crown className="h-3.5 w-3.5" />
                        MVP da Geração (Pontos)
                      </div>
                      <p className="mt-1 text-sm font-extrabold text-white">
                        {onSelectPlayer ? (
                          <button
                            type="button"
                            onClick={() =>
                              onSelectPlayer(g.mvpPontos!.jogador_id)
                            }
                            className="text-left underline-offset-4 transition hover:text-amber-300 hover:underline"
                          >
                            {g.mvpPontos.nome}
                          </button>
                        ) : (
                          g.mvpPontos.nome
                        )}{" "}
                        <span className="text-xs font-normal text-white/60">
                          ({g.mvpPontos.idade} anos)
                        </span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-white/75">
                        <strong className="text-amber-300">
                          {g.mvpPontos.pontosCampeonato} pts
                        </strong>
                        {g.mvpPontos.ouros > 0 &&
                          ` · ${g.mvpPontos.ouros} 🏆`}
                        {g.mvpPontos.aproveitamento !== null &&
                          ` · ${formatPercent(g.mvpPontos.aproveitamento)}`}
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-white/10 p-2.5 text-center text-[11px] text-white/45">
                      Sem participantes nesta faixa etária.
                    </div>
                  )}

                  {showSecondMvp && g.mvpAproveitamento && (
                    <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/10 px-2.5 py-2">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                        <Target className="h-3 w-3" />
                        Melhor Aproveitamento
                      </div>
                      <p className="mt-0.5 text-xs font-bold text-white">
                        {onSelectPlayer ? (
                          <button
                            type="button"
                            onClick={() =>
                              onSelectPlayer(g.mvpAproveitamento!.jogador_id)
                            }
                            className="text-left underline-offset-4 transition hover:text-emerald-300 hover:underline"
                          >
                            {g.mvpAproveitamento.nome}
                          </button>
                        ) : (
                          g.mvpAproveitamento.nome
                        )}{" "}
                        <span className="font-mono text-emerald-300">
                          (
                          {g.mvpAproveitamento.aproveitamento !== null
                            ? formatPercent(g.mvpAproveitamento.aproveitamento)
                            : "—"}
                          )
                        </span>
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Legenda dos jogadores da faixa */}
              {g.jogadores.length > 0 && (
                <div className="mt-3 border-t border-white/10 pt-2.5">
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-white/45">
                    Integrantes da faixa
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {g.jogadores.map((j) =>
                      onSelectPlayer ? (
                        <button
                          key={j.jogador_id}
                          type="button"
                          onClick={() => onSelectPlayer(j.jogador_id)}
                          className="rounded-md bg-white/8 px-1.5 py-0.5 text-[10px] text-white/80 transition hover:bg-amber-400/20 hover:text-amber-200"
                          title={`Abrir ficha de ${j.nome} (${j.idade} anos · ${j.pontosCampeonato} pts)`}
                        >
                          {j.nome}
                          <span className="ml-1 text-white/45">{j.idade}</span>
                        </button>
                      ) : (
                        <span
                          key={j.jogador_id}
                          className="rounded-md bg-white/8 px-1.5 py-0.5 text-[10px] text-white/80"
                          title={`${j.nome} — ${j.idade} anos · ${j.pontosCampeonato} pts`}
                        >
                          {j.nome}
                          <span className="ml-1 text-white/45">{j.idade}</span>
                        </span>
                      )
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Nota sobre jogadores sem data de nascimento */}
      {semDataNascimentoNomes.length > 0 && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-[11px] text-white/60">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
          <span>
            Fora das faixas etárias por não possuírem data de nascimento
            cadastrada ({semDataNascimentoNomes.length}):{" "}
            <strong className="text-white/80">
              {semDataNascimentoNomes.join(", ")}
            </strong>
            .
          </span>
        </div>
      )}
    </div>
  );
}
