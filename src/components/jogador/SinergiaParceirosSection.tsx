"use client";

import { useMemo, useState } from "react";
import { Handshake, CloudLightning, Swords } from "lucide-react";
import {
  computePlayerSynergy,
  type PartidaGranular,
} from "@/lib/analytics/canastraStats";
import { formatPercent } from "@/lib/utils/format";

interface SinergiaParceirosSectionProps {
  jogadorId: string;
  partidasGranulares: PartidaGranular[];
  edicaoAtualId?: string | null;
  edicaoAtualNome?: string | null;
}

export function SinergiaParceirosSection({
  jogadorId,
  partidasGranulares,
  edicaoAtualId = null,
  edicaoAtualNome = null,
}: SinergiaParceirosSectionProps) {
  const hasEdicaoFilter = Boolean(edicaoAtualId);
  const [escopo, setEscopo] = useState<"edicao" | "todas">(
    hasEdicaoFilter ? "edicao" : "todas"
  );

  const synergy = useMemo(
    () =>
      computePlayerSynergy(
        jogadorId,
        partidasGranulares,
        escopo === "edicao" && edicaoAtualId ? edicaoAtualId : null
      ),
    [jogadorId, partidasGranulares, escopo, edicaoAtualId]
  );

  return (
    <section className="rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-5">
      <div className="mb-4 flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
        <div>
          <h3 className="flex items-center gap-2 text-base font-extrabold text-white">
            <Handshake className="h-4 w-4 text-emerald-400" />
            Sinergia &amp; Parceiros de Mesa
          </h3>
          <p className="mt-0.5 text-[11px] text-white/55">
            Baseado nas partidas 3×3 registradas no app (
            {synergy.totalPartidasAnalisadas}{" "}
            {synergy.totalPartidasAnalisadas === 1
              ? "partida analisada"
              : "partidas analisadas"}
            ).
          </p>
        </div>

        {hasEdicaoFilter && (
          <div className="inline-flex rounded-xl border border-white/15 bg-black/50 p-1 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setEscopo("edicao")}
              title={edicaoAtualNome ?? "Edição atual"}
              className={`rounded-lg px-2.5 py-1 transition ${
                escopo === "edicao"
                  ? "bg-amber-400 text-black"
                  : "text-white/65 hover:text-white"
              }`}
            >
              Edição Atual
            </button>
            <button
              type="button"
              onClick={() => setEscopo("todas")}
              className={`rounded-lg px-2.5 py-1 transition ${
                escopo === "todas"
                  ? "bg-emerald-500 text-black"
                  : "text-white/65 hover:text-white"
              }`}
            >
              Todas no App
            </button>
          </div>
        )}
      </div>

      {synergy.totalPartidasAnalisadas === 0 ? (
        <div className="rounded-xl border border-dashed border-white/15 bg-black/25 px-4 py-6 text-center text-xs text-white/55">
          Aguardando partidas 3×3 finalizadas no app{" "}
          {escopo === "edicao" ? "nesta edição" : "para este jogador"} para
          calcular parceiros da sorte, parceiros de zica e maior carrasco.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {/* 🤝 Parceiros da Sorte (Top 2) */}
          <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-3.5">
            <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">
              <Handshake className="h-4 w-4" />
              Parceiros da Sorte
            </div>
            {synergy.parceirosSorte.length === 0 ? (
              <p className="text-xs text-white/50">
                Sem vitórias registradas ainda neste filtro.
              </p>
            ) : (
              <ul className="space-y-2">
                {synergy.parceirosSorte.map((p, idx) => (
                  <li
                    key={p.jogador_id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-black/40 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-white">
                        {idx + 1}. {p.nome}
                      </p>
                      <p className="text-[11px] text-white/60">
                        {p.vitoriasJuntos}V em {p.jogosJuntos}J juntos
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md bg-emerald-500/20 px-2 py-0.5 font-mono text-[11px] font-extrabold text-emerald-300">
                      {formatPercent(p.aproveitamento)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* ⛈️ Parceiros de Zica (Top 2) */}
          <div className="rounded-2xl border border-brand-red/35 bg-brand-red/10 p-3.5">
            <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-rose-300">
              <CloudLightning className="h-4 w-4" />
              Parceiros de Zica
            </div>
            {synergy.parceirosZica.length === 0 ? (
              <p className="text-xs text-white/50">
                Nenhuma derrota registrada com parceiros neste filtro!
              </p>
            ) : (
              <ul className="space-y-2">
                {synergy.parceirosZica.map((p, idx) => (
                  <li
                    key={p.jogador_id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-black/40 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-white">
                        {idx + 1}. {p.nome}
                      </p>
                      <p className="text-[11px] text-white/60">
                        {p.derrotasJuntos}D em {p.jogosJuntos}J juntos
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md bg-brand-red/20 px-2 py-0.5 font-mono text-[11px] font-extrabold text-rose-300">
                      {formatPercent(p.aproveitamento)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* ⚔️ Maior Carrasco (Adversário) */}
          <div className="rounded-2xl border border-amber-400/35 bg-amber-400/10 p-3.5">
            <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
              <Swords className="h-4 w-4" />
              Maior Carrasco
            </div>
            {synergy.maiorCarrasco ? (
              <div className="rounded-xl bg-black/40 p-3">
                <p className="text-sm font-extrabold text-white">
                  {synergy.maiorCarrasco.nome}
                </p>
                <p className="mt-1 text-xs text-white/75">
                  Venceu{" "}
                  <strong className="text-amber-300">
                    {synergy.maiorCarrasco.derrotasParaEle}{" "}
                    {synergy.maiorCarrasco.derrotasParaEle === 1
                      ? "vez"
                      : "vezes"}
                  </strong>{" "}
                  contra em {synergy.maiorCarrasco.jogosContra}{" "}
                  {synergy.maiorCarrasco.jogosContra === 1
                    ? "confronto"
                    : "confrontos"}
                </p>
                <p className="mt-1 text-[11px] text-rose-300">
                  Taxa de derrota frente a ele:{" "}
                  <strong className="font-mono">
                    {formatPercent(synergy.maiorCarrasco.taxaDerrota)}
                  </strong>
                </p>
              </div>
            ) : (
              <p className="text-xs text-white/50">
                Invicto frente a todos os adversários neste filtro!
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

