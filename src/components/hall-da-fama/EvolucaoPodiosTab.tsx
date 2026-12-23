"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  Legend,
} from "recharts";
import { TrendingUp, Medal, RotateCcw, X } from "lucide-react";
import type {
  CorridaPontosRow,
  HallPlayerSummary,
  MedalhasRow,
} from "@/lib/analytics/hallDaFama";

const LINE_COLORS = [
  "#F59E0B", // Dourado
  "#FF0513", // Vermelho mesa
  "#10B981", // Verde esmeralda
  "#38BDF8", // Azul celeste
  "#A855F7", // Roxo
  "#F97316", // Laranja
  "#EC4899", // Rosa
  "#22D3EE", // Ciano
  "#84CC16", // Lima
  "#FB7185", // Coral
  "#60A5FA", // Azul royal
  "#EAB308", // Amarelo
];

interface EvolucaoPodiosTabProps {
  jogadores: HallPlayerSummary[];
  corridaData: CorridaPontosRow[];
  medalhasData: MedalhasRow[];
}

interface LineTooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
  dataKey?: string | number;
}

function CorridaTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: ReadonlyArray<LineTooltipPayloadItem>;
  label?: string | number;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const sorted = [...payload].sort(
    (a, b) => Number(b.value ?? 0) - Number(a.value ?? 0)
  );
  return (
    <div className="rounded-xl border border-white/15 bg-black/95 p-3 text-xs shadow-felt">
      <p className="mb-2 border-b border-white/10 pb-1 font-bold text-amber-300">
        Edição {label} (Pontos Acumulados)
      </p>
      <div className="space-y-1">
        {sorted.map((entry, idx) => (
          <div
            key={`${entry.dataKey ?? idx}`}
            className="flex items-center justify-between gap-4"
          >
            <span className="flex items-center gap-1.5 text-white/90">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: entry.color ?? "#fff" }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-bold text-white">
              {entry.value ?? 0} pts
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

interface MedalTooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
  payload?: MedalhasRow;
}

function MedalhasTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: ReadonlyArray<MedalTooltipPayloadItem>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;
  return (
    <div className="rounded-xl border border-white/15 bg-black/95 p-3 text-xs shadow-felt">
      <p className="mb-1.5 font-bold text-white">{row.nome}</p>
      <div className="space-y-1 text-white/85">
        <p className="text-amber-300">🥇 Ouro (1º): {row.ouro}</p>
        <p className="text-slate-200">🥈 Prata (2º): {row.prata}</p>
        <p className="text-orange-300">🥉 Bronze (3º): {row.bronze}</p>
        <p className="border-t border-white/10 pt-1 font-bold text-emerald-300">
          Total de Pódios: {row.podios}
        </p>
      </div>
    </div>
  );
}

export function EvolucaoPodiosTab({
  jogadores,
  corridaData,
  medalhasData,
}: EvolucaoPodiosTabProps) {
  const top6Ids = useMemo(
    () => jogadores.slice(0, 6).map((j) => j.jogador_id),
    [jogadores]
  );

  const [selectedIds, setSelectedIds] = useState<string[]>(top6Ids);

  // Sincroniza quando filtros globais mudam (remove IDs que saíram do filtro)
  useEffect(() => {
    const validSet = new Set(jogadores.map((j) => j.jogador_id));
    setSelectedIds((prev) => {
      const stillValid = prev.filter((id) => validSet.has(id));
      return stillValid.length > 0 ? stillValid : top6Ids;
    });
  }, [jogadores, top6Ids]);

  const colorById = useMemo(() => {
    const map = new Map<string, string>();
    jogadores.forEach((j, idx) => {
      map.set(j.jogador_id, LINE_COLORS[idx % LINE_COLORS.length] ?? "#F59E0B");
    });
    return map;
  }, [jogadores]);

  const selectedPlayers = useMemo(
    () => jogadores.filter((j) => selectedIds.includes(j.jogador_id)),
    [jogadores, selectedIds]
  );

  function togglePlayer(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  const barChartHeight = Math.max(300, medalhasData.length * 36 + 50);

  return (
    <div className="space-y-6">
      {/* Gráfico 1: Corrida Acumulada de Pontos */}
      <div className="rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-white">
              <TrendingUp className="h-5 w-5 text-amber-400" />
              Corrida Acumulada de Pontos
            </h3>
            <p className="mt-0.5 text-xs text-white/60">
              Soma acumulada de <code>pontos_campeonato</code> edição após
              edição. Clique nos nomes abaixo para comparar qualquer jogador.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setSelectedIds(top6Ids)}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-white/80 hover:bg-white/15"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Top 6
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-white/70 hover:bg-white/15"
            >
              <X className="h-3.5 w-3.5" /> Limpar
            </button>
          </div>
        </div>

        {/* Chips interativos de seleção de jogadores */}
        <div className="mt-4 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto pr-1">
          {jogadores.map((j) => {
            const active = selectedIds.includes(j.jogador_id);
            const color = colorById.get(j.jogador_id) ?? "#F59E0B";
            return (
              <button
                key={j.jogador_id}
                type="button"
                onClick={() => togglePlayer(j.jogador_id)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                  active
                    ? "border-white/30 bg-white/15 text-white shadow-sm"
                    : "border-white/10 bg-black/30 text-white/50 hover:border-white/20 hover:text-white/80"
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{
                    backgroundColor: active ? color : "rgba(255,255,255,0.2)",
                  }}
                />
                {j.nome}
              </button>
            );
          })}
        </div>

        <div className="mt-5 h-[320px] w-full sm:h-[380px]">
          {corridaData.length === 0 || selectedPlayers.length === 0 ? (
            <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-white/10 text-xs text-white/50">
              Selecione ao menos um jogador acima para visualizar a corrida de
              pontos.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={corridaData}
                margin={{ top: 10, right: 16, left: 0, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                <XAxis
                  dataKey="anoLabel"
                  stroke="rgba(255,255,255,0.55)"
                  tick={{ fill: "rgba(255,255,255,0.7)", fontSize: 11 }}
                />
                <YAxis
                  stroke="rgba(255,255,255,0.55)"
                  tick={{ fill: "rgba(255,255,255,0.7)", fontSize: 11 }}
                  width={36}
                />
                <Tooltip content={<CorridaTooltip />} />
                {selectedPlayers.map((player) => (
                  <Line
                    key={player.jogador_id}
                    type="monotone"
                    dataKey={player.jogador_id}
                    name={player.nome}
                    stroke={colorById.get(player.jogador_id) ?? "#F59E0B"}
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                    activeDot={{ r: 6 }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Gráfico 2: Quadro de Medalhas & Títulos */}
      <div className="rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-6">
        <div className="mb-4">
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-white">
            <Medal className="h-5 w-5 text-amber-400" />
            Quadro de Medalhas &amp; Títulos
          </h3>
          <p className="mt-0.5 text-xs text-white/60">
            Ordenado por quantidade de títulos (Ouro) e depois total de pódios
            (1º, 2º e 3º lugares).
          </p>
        </div>

        {medalhasData.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/10 py-10 text-center text-xs text-white/50">
            Nenhum pódio registrado no filtro atual.
          </div>
        ) : (
          <div style={{ height: `${barChartHeight}px` }} className="w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={medalhasData}
                layout="vertical"
                margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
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
                  tick={{ fill: "rgba(255,255,255,0.7)", fontSize: 11 }}
                />
                <YAxis
                  type="category"
                  dataKey="nome"
                  width={115}
                  stroke="rgba(255,255,255,0.55)"
                  tick={{ fill: "#FFFFFF", fontSize: 12, fontWeight: 600 }}
                />
                <Tooltip
                  content={<MedalhasTooltip />}
                  cursor={{ fill: "rgba(255,255,255,0.05)" }}
                />
                <Legend
                  wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
                />
                <Bar
                  dataKey="ouro"
                  name="Ouro (1º)"
                  stackId="a"
                  fill="#F59E0B"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="prata"
                  name="Prata (2º)"
                  stackId="a"
                  fill="#CBD5E1"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="bronze"
                  name="Bronze (3º)"
                  stackId="a"
                  fill="#EA580C"
                  radius={[0, 6, 6, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}

