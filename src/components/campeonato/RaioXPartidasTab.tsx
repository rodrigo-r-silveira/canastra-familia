"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { BarChart3, Scissors } from "lucide-react";
import type {
  CortadorEdicaoRow,
  MargemVitoriaBucket,
} from "@/lib/analytics/canastraStats";

interface RaioXPartidasTabProps {
  margensVitoria: MargemVitoriaBucket[];
  cortadoresEdicao: CortadorEdicaoRow[];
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

export function RaioXPartidasTab({
  margensVitoria,
  cortadoresEdicao,
}: RaioXPartidasTabProps) {
  const totalPartidasComMargem = margensVitoria.reduce(
    (sum, b) => sum + b.quantidade,
    0
  );

  const cortesChartHeight = Math.max(
    240,
    Math.min(480, cortadoresEdicao.length * 36 + 50)
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Gráfico 1: Distribuição de Margem de Vitória */}
      <div className="rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-6">
        <div className="mb-4">
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-white">
            <BarChart3 className="h-5 w-5 text-emerald-400" />
            Distribuição de Margem de Vitória
          </h3>
          <p className="mt-0.5 text-xs text-white/60">
            Diferença final de pontos entre a equipe vencedora e a perdedora nas
            partidas concluídas.
          </p>
        </div>

        {totalPartidasComMargem === 0 ? (
          <div className="flex h-[260px] items-center justify-center rounded-xl border border-dashed border-white/15 bg-black/25 px-4 text-center text-xs text-white/55">
            Aguardando partidas finalizadas registradas no app para calcular as
            margens de vitória.
          </div>
        ) : (
          <div className="h-[280px] w-full">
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
                <Bar dataKey="quantidade" radius={[8, 8, 0, 0]} maxBarSize={56}>
                  {margensVitoria.map((entry) => (
                    <Cell key={entry.faixa} fill={entry.cor} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-white/70">
          {margensVitoria.map((b) => (
            <div
              key={b.faixa}
              className="flex items-center justify-between rounded-lg bg-white/5 px-2.5 py-1.5"
            >
              <span className="flex items-center gap-1.5 truncate">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-sm"
                  style={{ backgroundColor: b.cor }}
                />
                <span className="truncate">{b.shortLabel}</span>
              </span>
              <strong className="font-mono text-white">{b.quantidade}</strong>
            </div>
          ))}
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
  );
}

