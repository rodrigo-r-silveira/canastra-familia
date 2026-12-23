"use client";

import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  ZAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ComposedChart,
  Bar,
  Line,
  Legend,
} from "recharts";
import { Crosshair, Scissors } from "lucide-react";
import type {
  CortadorRow,
  ScatterPlayerPoint,
} from "@/lib/analytics/hallDaFama";
import { formatPercent } from "@/lib/utils/format";

interface EficienciaCortesTabProps {
  scatterData: ScatterPlayerPoint[];
  mediaJogosFamilia: number;
  cortadoresData: CortadorRow[];
}

interface ScatterTooltipPayload {
  payload?: ScatterPlayerPoint;
}

function ScatterCustomTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<ScatterTooltipPayload>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const p = payload[0]?.payload;
  if (!p) return null;

  return (
    <div className="rounded-xl border border-white/15 bg-black/95 p-3 text-xs shadow-felt">
      <div className="mb-1.5 flex items-center justify-between gap-3 border-b border-white/10 pb-1">
        <span className="font-bold text-white">{p.nome}</span>
        {!p.ativo && (
          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-white/60">
            Inativo
          </span>
        )}
      </div>
      <div className="space-y-1 text-white/85">
        <p>
          Aproveitamento:{" "}
          <strong className="text-emerald-300">
            {formatPercent(p.aproveitamento)}
          </strong>
        </p>
        <p>
          Jogos (2009+): <strong>{p.jogos}</strong> ({p.vitorias}V ·{" "}
          {p.derrotas}D)
        </p>
        <p>
          Cortes (2014+): <strong className="text-amber-300">{p.cortes}</strong>
        </p>
      </div>
    </div>
  );
}

interface CortadorTooltipPayload {
  payload?: CortadorRow;
}

function CortadorTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<CortadorTooltipPayload>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="rounded-xl border border-white/15 bg-black/95 p-3 text-xs shadow-felt">
      <p className="mb-1.5 border-b border-white/10 pb-1 font-bold text-white">
        {row.nome}
      </p>
      <div className="space-y-1 text-white/85">
        <p>
          Total de Cortes (2014+):{" "}
          <strong className="text-amber-300">{row.cortes}</strong>
        </p>
        <p>
          Jogos na Era dos Cortes: <strong>{row.jogosEraCortes}</strong>
        </p>
        {row.jogosPorCorte !== null && (
          <p className="text-emerald-300">
            Eficiência: <strong>1 corte a cada {row.jogosPorCorte} jogos</strong>
          </p>
        )}
      </div>
    </div>
  );
}

export function EficienciaCortesTab({
  scatterData,
  mediaJogosFamilia,
  cortadoresData,
}: EficienciaCortesTabProps) {
  return (
    <div className="space-y-6">
      {/* Gráfico 1: Matriz "Fominha vs. Letal" */}
      <div className="rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-white">
              <Crosshair className="h-5 w-5 text-emerald-400" />
              Matriz &ldquo;Fominha vs. Letal&rdquo;
            </h3>
            <p className="mt-0.5 text-xs text-white/60">
              Volume de jogos (somente edições com <code>jogos &gt; 0</code>) ×
              Aproveitamento (%). O tamanho do ponto representa o total de
              cortes.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-[11px]">
            <span className="rounded-md bg-emerald-500/15 px-2 py-1 text-emerald-300">
              Média da família: {mediaJogosFamilia} jogos
            </span>
            <span className="rounded-md bg-amber-400/15 px-2 py-1 text-amber-300">
              Linha de corte: 50% vitórias
            </span>
          </div>
        </div>

        <div className="mt-4 h-[340px] w-full sm:h-[400px]">
          {scatterData.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-white/10 text-xs text-white/50">
              Sem partidas registradas (<code>jogos &gt; 0</code>) no filtro
              selecionado.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart
                margin={{ top: 18, right: 20, bottom: 20, left: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.08)"
                />
                <XAxis
                  type="number"
                  dataKey="jogos"
                  name="Jogos"
                  stroke="rgba(255,255,255,0.55)"
                  tick={{ fill: "rgba(255,255,255,0.7)", fontSize: 11 }}
                  label={{
                    value: "Total de Jogos",
                    position: "insideBottom",
                    offset: -10,
                    fill: "rgba(255,255,255,0.55)",
                    fontSize: 11,
                  }}
                />
                <YAxis
                  type="number"
                  dataKey="aproveitamento"
                  name="Aproveitamento"
                  unit="%"
                  domain={[0, 100]}
                  stroke="rgba(255,255,255,0.55)"
                  tick={{ fill: "rgba(255,255,255,0.7)", fontSize: 11 }}
                  width={44}
                />
                <ZAxis
                  type="number"
                  dataKey="tamanho"
                  range={[70, 460]}
                  name="Cortes"
                />
                <ReferenceLine
                  y={50}
                  stroke="#F59E0B"
                  strokeDasharray="5 5"
                  label={{
                    value: "50%",
                    position: "insideTopRight",
                    fill: "#F59E0B",
                    fontSize: 11,
                  }}
                />
                {mediaJogosFamilia > 0 && (
                  <ReferenceLine
                    x={mediaJogosFamilia}
                    stroke="#10B981"
                    strokeDasharray="5 5"
                    label={{
                      value: `Média (${mediaJogosFamilia})`,
                      position: "insideTopLeft",
                      fill: "#10B981",
                      fontSize: 11,
                    }}
                  />
                )}
                <Tooltip
                  cursor={{ strokeDasharray: "3 3" }}
                  content={<ScatterCustomTooltip />}
                />
                <Scatter
                  name="Jogadores"
                  data={scatterData}
                  fill="#F59E0B"
                  fillOpacity={0.8}
                  stroke="#FFFFFF"
                  strokeWidth={1}
                />
              </ScatterChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-white/65 sm:grid-cols-4">
          <div className="rounded-lg bg-white/5 px-2.5 py-1.5">
            <strong className="text-emerald-300">Superior Direito:</strong>{" "}
            Fominha &amp; Letal
          </div>
          <div className="rounded-lg bg-white/5 px-2.5 py-1.5">
            <strong className="text-amber-300">Superior Esquerdo:</strong>{" "}
            Sniper (alto %)
          </div>
          <div className="rounded-lg bg-white/5 px-2.5 py-1.5">
            <strong className="text-sky-300">Inferior Direito:</strong> Fominha
            fiel à mesa
          </div>
          <div className="rounded-lg bg-white/5 px-2.5 py-1.5">
            <strong className="text-white/80">Inferior Esquerdo:</strong>{" "}
            Participação pontual
          </div>
        </div>
      </div>

      {/* Gráfico 2: Top Cortadores & Eficiência (2014+) */}
      <div className="rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-6">
        <div className="mb-4">
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-white">
            <Scissors className="h-5 w-5 text-amber-400" />
            Top Cortadores &amp; Eficiência (2014+)
          </h3>
          <p className="mt-0.5 text-xs text-white/60">
            Barras mostram o total de cortes a partir de 2014; a linha indica a
            média de jogos necessários para conseguir 1 corte (menor = mais
            eficiente).
          </p>
        </div>

        {cortadoresData.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 py-10 text-center text-xs text-white/50">
            Nenhum corte registrado no período selecionado (controle iniciado em
            2014).
          </div>
        ) : (
          <div className="h-[340px] w-full sm:h-[380px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={cortadoresData}
                margin={{ top: 10, right: 12, left: 0, bottom: 38 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.08)"
                />
                <XAxis
                  dataKey="nome"
                  stroke="rgba(255,255,255,0.55)"
                  tick={{ fill: "rgba(255,255,255,0.8)", fontSize: 11 }}
                  angle={-30}
                  textAnchor="end"
                  interval={0}
                  height={62}
                />
                <YAxis
                  yAxisId="left"
                  allowDecimals={false}
                  stroke="#F59E0B"
                  tick={{ fill: "#F59E0B", fontSize: 11 }}
                  width={34}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  stroke="#10B981"
                  tick={{ fill: "#10B981", fontSize: 11 }}
                  width={36}
                />
                <Tooltip content={<CortadorTooltip />} />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Bar
                  yAxisId="left"
                  dataKey="cortes"
                  name="Total de Cortes (2014+)"
                  fill="#F59E0B"
                  radius={[6, 6, 0, 0]}
                  barSize={26}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="jogosPorCorte"
                  name="Jogos por Corte (menor é melhor)"
                  stroke="#10B981"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: "#10B981" }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}

