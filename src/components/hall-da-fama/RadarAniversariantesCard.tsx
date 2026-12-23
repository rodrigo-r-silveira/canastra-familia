"use client";

import { Cake, CalendarClock, Sparkles } from "lucide-react";
import type { RadarAniversariantes } from "@/lib/analytics/demografiaDuelos";

interface RadarAniversariantesCardProps {
  radar: RadarAniversariantes;
  apenasAtivos: boolean;
  onSelectPlayer?: (jogadorId: string) => void;
}

function formatDiasRestantes(dias: number): string {
  if (dias === 0) return "É hoje! 🎉";
  if (dias === 1) return "Amanhã";
  return `em ${dias} dias`;
}

export function RadarAniversariantesCard({
  radar,
  apenasAtivos,
  onSelectPlayer,
}: RadarAniversariantesCardProps) {
  return (
    <div className="rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-6">
      <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-extrabold text-white">
            <Cake className="h-5 w-5 text-amber-400" />
            Radar de Aniversariantes da Mesa
          </h3>
          <p className="mt-0.5 text-xs text-white/60">
            Calendário de celebrações de {radar.mesAtualNome}/{radar.anoAtual}{" "}
            ({radar.totalComData}{" "}
            {apenasAtivos ? "jogadores ativos" : "jogadores"} com data
            cadastrada).
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Aniversariantes do Mês Atual */}
        <div className="rounded-2xl border border-amber-400/25 bg-brand-dark/80 p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
              <Sparkles className="h-4 w-4" />
              Aniversariantes de {radar.mesAtualNome}
            </span>
            <span className="rounded-full bg-amber-400/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300">
              {radar.aniversariantesDoMes.length}
            </span>
          </div>

          {radar.aniversariantesDoMes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-xs text-white/50">
              Nenhum aniversariante cadastrado em {radar.mesAtualNome}.
            </div>
          ) : (
            <ul className="space-y-2">
              {radar.aniversariantesDoMes.map((item) => (
                <li
                  key={item.jogador_id}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-xs ${
                    item.ehHoje
                      ? "border-amber-300/60 bg-amber-400/20"
                      : "border-white/10 bg-black/35"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="shrink-0 rounded-lg bg-black/50 px-2 py-1 font-mono text-xs font-extrabold text-amber-300">
                      {item.dataFormatada}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-bold text-white">
                        {onSelectPlayer ? (
                          <button
                            type="button"
                            onClick={() => onSelectPlayer(item.jogador_id)}
                            className="text-left underline-offset-4 transition hover:text-amber-300 hover:underline"
                          >
                            {item.nome}
                          </button>
                        ) : (
                          item.nome
                        )}
                        {!item.ativo && (
                          <span className="ml-1.5 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-normal text-white/55">
                            Histórico
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-white/60">
                        {item.ehHoje
                          ? `Completa ${item.idadeEsteAno} anos hoje!`
                          : item.jaPassouEsteAno
                          ? `Completou ${item.idadeEsteAno} anos`
                          : `Completa ${item.idadeEsteAno} anos`}
                      </p>
                    </div>
                  </div>

                  {item.ehHoje ? (
                    <span className="shrink-0 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-extrabold text-black">
                      Hoje! 🎂
                    </span>
                  ) : item.jaPassouEsteAno ? (
                    <span className="shrink-0 text-[10px] font-semibold text-white/45">
                      Já comemorou
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                      {formatDiasRestantes(item.diasRestantes)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Próximos 3 Aniversários */}
        <div className="rounded-2xl border border-emerald-400/25 bg-brand-dark/80 p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-300">
              <CalendarClock className="h-4 w-4" />
              Próximos 3 Aniversários
            </span>
            <span className="text-[11px] text-white/50">Por proximidade</span>
          </div>

          {radar.proximosTres.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-xs text-white/50">
              Nenhuma data de nascimento disponível neste filtro.
            </div>
          ) : (
            <ul className="space-y-2">
              {radar.proximosTres.map((item, idx) => (
                <li
                  key={item.jogador_id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/35 px-3 py-2.5 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 font-mono text-[11px] font-extrabold text-emerald-300">
                      {idx + 1}
                    </span>
                    <span className="shrink-0 rounded-lg bg-black/50 px-2 py-1 font-mono text-xs font-extrabold text-white">
                      {item.dataFormatada}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-bold text-white">
                        {onSelectPlayer ? (
                          <button
                            type="button"
                            onClick={() => onSelectPlayer(item.jogador_id)}
                            className="text-left underline-offset-4 transition hover:text-amber-300 hover:underline"
                          >
                            {item.nome}
                          </button>
                        ) : (
                          item.nome
                        )}
                        {!item.ativo && (
                          <span className="ml-1.5 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-normal text-white/55">
                            Histórico
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-white/60">
                        Vai fazer{" "}
                        <strong className="text-white/85">
                          {item.idadeProximoAniversario} anos
                        </strong>
                      </p>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      item.ehHoje
                        ? "bg-amber-400 text-black"
                        : "bg-emerald-500/20 text-emerald-300"
                    }`}
                  >
                    {formatDiasRestantes(item.diasRestantes)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

