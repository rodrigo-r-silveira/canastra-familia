"use client";

import { useMemo, useState } from "react";
import { Handshake, CloudLightning, Swords, Search, X } from "lucide-react";
import {
  computePlayerSynergy,
  type PartidaGranular,
} from "@/lib/analytics/canastraStats";
import { formatPercent, normalizeText } from "@/lib/utils/format";

function getSynergyColorScheme(pct: number | null) {
  if (pct === null) {
    return {
      card: "border-white/10 bg-black/40",
      badge: "bg-white/10 text-white/65",
      pctText: "text-white/60",
      bar: "bg-white/30",
      label: "Só adversários",
    };
  }
  if (pct >= 52) {
    return {
      card: "border-emerald-400/40 bg-emerald-500/12",
      badge: "bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/40",
      pctText: "text-emerald-300",
      bar: "bg-emerald-400",
      label: "Boa sinergia",
    };
  }
  if (pct >= 45) {
    return {
      card: "border-amber-400/40 bg-amber-400/12",
      badge: "bg-amber-400/25 text-amber-200 ring-1 ring-amber-400/40",
      pctText: "text-amber-300",
      bar: "bg-amber-400",
      label: "Equilibrada",
    };
  }
  return {
    card: "border-brand-red/45 bg-brand-red/12",
    badge: "bg-brand-red/25 text-rose-200 ring-1 ring-brand-red/45",
    pctText: "text-rose-300",
    bar: "bg-brand-red",
    label: "Sinergia baixa",
  };
}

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
  const [searchPartner, setSearchPartner] = useState("");

  const synergy = useMemo(
    () =>
      computePlayerSynergy(
        jogadorId,
        partidasGranulares,
        escopo === "edicao" && edicaoAtualId ? edicaoAtualId : null
      ),
    [jogadorId, partidasGranulares, escopo, edicaoAtualId]
  );

  const filteredRelacionamentos = useMemo(() => {
    const q = normalizeText(searchPartner);
    if (!q) return synergy.todosRelacionamentos;
    return synergy.todosRelacionamentos.filter((r) =>
      normalizeText(r.nome).includes(q)
    );
  }, [synergy.todosRelacionamentos, searchPartner]);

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
                        {p.jogosJuntos}{" "}
                        {p.jogosJuntos === 1 ? "jogo juntos" : "jogos juntos"}
                      </p>
                    </div>
                    <span className="shrink-0 whitespace-nowrap rounded-md bg-emerald-500/20 px-2 py-0.5 font-mono text-[11px] font-extrabold text-emerald-300">
                      {p.vitoriasJuntos}{" "}
                      {p.vitoriasJuntos === 1 ? "vitória" : "vitórias"}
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
                        {p.jogosJuntos}{" "}
                        {p.jogosJuntos === 1 ? "jogo juntos" : "jogos juntos"}
                      </p>
                    </div>
                    <span className="shrink-0 whitespace-nowrap rounded-md bg-brand-red/20 px-2 py-0.5 font-mono text-[11px] font-extrabold text-rose-300">
                      {p.derrotasJuntos}{" "}
                      {p.derrotasJuntos === 1 ? "derrota" : "derrotas"}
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

      {/* Lista Pesquisável de Sinergia por Jogador (Verde / Amarelo / Vermelho) */}
      {synergy.todosRelacionamentos.length > 0 && (
        <div className="mt-4 rounded-2xl border border-white/10 bg-black/40 p-3.5 sm:p-4">
          <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
            <div>
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-white/85">
                Pesquisar Sinergia com Outro Jogador (
                {synergy.todosRelacionamentos.length})
              </h4>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-white/60">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  ≥ 52% Boa
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                  45%–51,9% Equilibrada
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-brand-red" />
                  &lt; 45% Baixa
                </span>
              </div>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/45" />
              <input
                type="text"
                value={searchPartner}
                onChange={(e) => setSearchPartner(e.target.value)}
                placeholder="Buscar jogador..."
                className="w-full rounded-xl border border-white/15 bg-brand-dark py-2 pl-8 pr-8 text-xs text-white placeholder:text-white/40 focus:border-emerald-400 focus:outline-none"
              />
              {searchPartner && (
                <button
                  type="button"
                  onClick={() => setSearchPartner("")}
                  aria-label="Limpar busca"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-white/45 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {filteredRelacionamentos.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-white/10 py-5 text-center text-xs text-white/50">
              Nenhum histórico encontrado com &ldquo;{searchPartner}&rdquo;
              neste filtro.
            </p>
          ) : (
            <div className="mt-3 grid max-h-72 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {filteredRelacionamentos.map((item) => {
                const scheme = getSynergyColorScheme(item.aproveitamentoJuntos);
                const contraScheme = getSynergyColorScheme(
                  item.aproveitamentoContra
                );
                return (
                  <div
                    key={item.jogador_id}
                    className={`rounded-xl border p-3 transition ${scheme.card}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-extrabold text-white sm:text-sm">
                        {item.nome}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${scheme.badge}`}
                      >
                        {scheme.label}
                      </span>
                    </div>

                    {item.jogosJuntos > 0 ? (
                      <div className="mt-2">
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <span className="text-white/75">
                            Juntos:{" "}
                            <strong className="text-white">
                              {item.vitoriasJuntos}V · {item.derrotasJuntos}D
                            </strong>{" "}
                            <span className="text-[11px] text-white/55">
                              ({item.jogosJuntos}J)
                            </span>
                          </span>
                          <span
                            className={`font-mono text-sm font-black ${scheme.pctText}`}
                          >
                            {item.aproveitamentoJuntos !== null
                              ? formatPercent(item.aproveitamentoJuntos)
                              : "—"}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/50">
                          <div
                            className={`h-full rounded-full ${scheme.bar}`}
                            style={{
                              width: `${Math.max(
                                4,
                                item.aproveitamentoJuntos ?? 0
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    ) : (
                      <p className="mt-1.5 text-[11px] text-white/50">
                        Ainda não jogaram no mesmo trio.
                      </p>
                    )}

                    {item.jogosContra > 0 && (
                      <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-1.5 text-[11px] text-white/65">
                        <span>
                          Contra: {item.vitoriasContra}V · {item.derrotasContra}D
                          ({item.jogosContra}J)
                        </span>
                        <span
                          className={`font-mono font-bold ${contraScheme.pctText}`}
                        >
                          {item.aproveitamentoContra !== null
                            ? formatPercent(item.aproveitamentoContra)
                            : "—"}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

