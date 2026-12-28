"use client";

import {
  Award,
  Crown,
  Flame,
  Gamepad2,
  Medal,
  Scissors,
  Sparkles,
  TrendingUp,
  Trophy,
  Zap,
} from "lucide-react";
import type {
  FaixaGeracionalKey,
  RecordeComQuebras,
  RecordeIndividualEdicao,
  RecordesAbsolutos,
} from "@/lib/analytics/demografiaDuelos";
import { LendaBadge } from "@/components/ui/LendaBadge";
import { formatPercent } from "@/lib/utils/format";

interface RecordesAbsolutosSectionProps {
  recordes: RecordesAbsolutos;
  onSelectPlayer?: (jogadorId: string) => void;
}

const FAIXA_LABELS: { key: FaixaGeracionalKey; label: string }[] = [
  { key: "sub25", label: "Sub-25" },
  { key: "26a45", label: "26–45" },
  { key: "46a60", label: "46–60" },
  { key: "60plus", label: "60+" },
];

interface PlayerNameLinkProps {
  jogadorId: string;
  nome: string;
  status: "ATIVO" | "LENDA" | "INATIVO";
  onSelectPlayer?: (id: string) => void;
  className?: string;
}

function PlayerNameLink({
  jogadorId,
  nome,
  status,
  onSelectPlayer,
  className = "",
}: PlayerNameLinkProps) {
  return (
    <span className={`inline-flex flex-wrap items-center gap-1 ${className}`}>
      {onSelectPlayer ? (
        <button
          type="button"
          onClick={() => onSelectPlayer(jogadorId)}
          className="text-left font-bold text-white underline-offset-4 transition hover:text-amber-300 hover:underline"
        >
          {nome}
        </button>
      ) : (
        <span className="font-bold text-white">{nome}</span>
      )}
      {status === "LENDA" && <LendaBadge compact />}
    </span>
  );
}

interface RecordeBreakdownCardProps {
  titulo: string;
  subtitulo: string;
  accentBorder: string;
  accentText: string;
  icon: React.ReactNode;
  quebras: RecordeComQuebras;
  formatValor: (r: RecordeIndividualEdicao) => string;
  formatDetalhe: (r: RecordeIndividualEdicao) => string;
  onSelectPlayer?: (id: string) => void;
}

function RecordeBreakdownCard({
  titulo,
  subtitulo,
  accentBorder,
  accentText,
  icon,
  quebras,
  formatValor,
  formatDetalhe,
  onSelectPlayer,
}: RecordeBreakdownCardProps) {
  return (
    <div
      className={`flex flex-col justify-between rounded-2xl border bg-brand-dark/85 p-4 shadow-card ${accentBorder}`}
    >
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h4
              className={`flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider ${accentText}`}
            >
              {icon}
              {titulo}
            </h4>
            <p className="mt-0.5 text-[11px] text-white/55">{subtitulo}</p>
          </div>
        </div>

        {/* Destaque Geral */}
        <div className="mt-3 rounded-xl border border-white/10 bg-black/45 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300/90">
              Recorde Geral
            </span>
            {quebras.geral && (
              <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white/80">
                {quebras.geral.ano}
              </span>
            )}
          </div>

          {quebras.geral ? (
            <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-2">
              <div className="min-w-0">
                <PlayerNameLink
                  jogadorId={quebras.geral.jogador_id}
                  nome={quebras.geral.nome}
                  status={quebras.geral.status}
                  onSelectPlayer={onSelectPlayer}
                  className="text-sm"
                />
                <p className="text-[11px] text-white/60">
                  {formatDetalhe(quebras.geral)}
                </p>
              </div>
              <span className="font-mono text-2xl font-black text-white">
                {formatValor(quebras.geral)}
              </span>
            </div>
          ) : (
            <p className="mt-1.5 text-xs text-white/45">
              Sem dados neste período.
            </p>
          )}
        </div>

        {/* Quebra por Sexo: Mulher ♀ vs Homem ♂ */}
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          {[
            {
              label: "Mulher ♀",
              rec: quebras.mulher,
              cls: "border-rose-400/25 bg-rose-500/10 text-rose-200",
            },
            {
              label: "Homem ♂",
              rec: quebras.homem,
              cls: "border-emerald-400/25 bg-emerald-500/10 text-emerald-200",
            },
          ].map(({ label, rec, cls }) => (
            <div key={label} className={`rounded-xl border p-2.5 ${cls}`}>
              <div className="flex items-center justify-between text-[10px] font-extrabold uppercase">
                <span>{label}</span>
                {rec && <span className="font-mono opacity-80">{rec.ano}</span>}
              </div>
              {rec ? (
                <>
                  <p className="mt-1 font-mono text-base font-extrabold text-white">
                    {formatValor(rec)}
                  </p>
                  <div className="mt-0.5 text-[11px]">
                    <PlayerNameLink
                      jogadorId={rec.jogador_id}
                      nome={rec.nome}
                      status={rec.status}
                      onSelectPlayer={onSelectPlayer}
                    />
                  </div>
                  <p className="mt-0.5 text-[10px] text-white/60">
                    {formatDetalhe(rec)}
                  </p>
                </>
              ) : (
                <p className="mt-1 text-[11px] text-white/45">—</p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Quebra por Faixa Etária */}
      <div className="mt-2.5 border-t border-white/10 pt-2.5">
        <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-white/50">
          Por Faixa Etária
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          {FAIXA_LABELS.map(({ key, label }) => {
            const rec = quebras.porFaixa[key];
            return (
              <div
                key={key}
                className="rounded-lg border border-white/10 bg-black/35 px-2.5 py-2 text-[11px]"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-bold text-amber-300/90">{label}</span>
                  {rec && (
                    <span className="font-mono text-[10px] text-white/50">
                      {rec.ano}
                    </span>
                  )}
                </div>
                {rec ? (
                  <div className="mt-0.5">
                    <div className="flex items-baseline justify-between gap-1">
                      <PlayerNameLink
                        jogadorId={rec.jogador_id}
                        nome={rec.nome}
                        status={rec.status}
                        onSelectPlayer={onSelectPlayer}
                        className="text-[11px]"
                      />
                      <span className="shrink-0 font-mono font-extrabold text-emerald-300">
                        {formatValor(rec)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="mt-0.5 text-[10px] text-white/35">—</p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function RecordesAbsolutosSection({
  recordes,
  onSelectPlayer,
}: RecordesAbsolutosSectionProps) {
  return (
    <div className="space-y-6 rounded-2xl border border-amber-400/25 bg-black/35 p-4 sm:p-6">
      <div>
        <h3 className="flex items-center gap-2 text-lg font-extrabold text-white sm:text-xl">
          <Award className="h-5 w-5 text-amber-400" />
          Recordes Absolutos &amp; Marcas Históricas
        </h3>
        <p className="mt-0.5 text-xs text-white/60">
          Maiores marcas em uma única edição (geral, por sexo e por faixa
          etária) e recordes históricos dos torneios no período selecionado.
        </p>
      </div>

      {/* Grupo 1: 4 Cards de Recordes Individuais em 1 Edição (Geral + Sexo + Faixa Etária) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <RecordeBreakdownCard
          titulo="Melhor Aproveitamento em 1 Edição"
          subtitulo="Maior % de vitórias entre elegíveis em uma única edição (2009+)."
          accentBorder="border-emerald-400/35"
          accentText="text-emerald-300"
          icon={<TrendingUp className="h-4 w-4" />}
          quebras={recordes.melhorPercentualEdicao}
          formatValor={(r) => formatPercent(r.valor)}
          formatDetalhe={(r) =>
            `${r.vitorias}V · ${r.derrotas}D em ${r.jogos} jogos${
              !r.elegivel ? " (abaixo corte)" : ""
            }`
          }
          onSelectPlayer={onSelectPlayer}
        />

        <RecordeBreakdownCard
          titulo="Mais Partidas em 1 Edição"
          subtitulo="Maior volume de jogos disputados em um único torneio (2009+)."
          accentBorder="border-sky-400/35"
          accentText="text-sky-300"
          icon={<Gamepad2 className="h-4 w-4" />}
          quebras={recordes.maisPartidasEdicao}
          formatValor={(r) => `${r.valor} jogos`}
          formatDetalhe={(r) =>
            `${r.vitorias}V · ${r.derrotas}D (${
              r.aproveitamento !== null ? formatPercent(r.aproveitamento) : "—"
            })`
          }
          onSelectPlayer={onSelectPlayer}
        />

        <RecordeBreakdownCard
          titulo="Mais Vitórias em 1 Edição"
          subtitulo="Maior número absoluto de vitórias conquistadas em um único ano."
          accentBorder="border-amber-400/35"
          accentText="text-amber-300"
          icon={<Trophy className="h-4 w-4" />}
          quebras={recordes.maisVitoriasEdicao}
          formatValor={(r) => `${r.valor} vit.`}
          formatDetalhe={(r) =>
            `Em ${r.jogos} jogos (${
              r.aproveitamento !== null ? formatPercent(r.aproveitamento) : "—"
            })`
          }
          onSelectPlayer={onSelectPlayer}
        />

        <RecordeBreakdownCard
          titulo="Mais Cortes em 1 Edição"
          subtitulo="Recorde absoluto de cortes de 300 pts em um único ano (2014+)."
          accentBorder="border-orange-400/35"
          accentText="text-orange-300"
          icon={<Scissors className="h-4 w-4" />}
          quebras={recordes.maisCortesEdicao}
          formatValor={(r) =>
            `${r.valor} ${r.valor === 1 ? "corte" : "cortes"}`
          }
          formatDetalhe={(r) =>
            r.jogos > 0 ? `Em ${r.jogos} jogos naquela edição` : "Edição 2014+"
          }
          onSelectPlayer={onSelectPlayer}
        />
      </div>

      {/* Grupo 2: 6 Marcas Históricas das Edições & Sequências */}
      <div>
        <h4 className="mb-3 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
          <Sparkles className="h-4 w-4" />
          Marcas Históricas das Edições &amp; Sequências
        </h4>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {/* 1. Menor diferença % entre Campeão e Vice */}
          <div className="rounded-2xl border border-brand-red/40 bg-brand-red/10 p-4">
            <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-rose-300">
              <span className="inline-flex items-center gap-1.5">
                <Zap className="h-4 w-4" /> Final Mais Apertada
              </span>
              {recordes.menorDiferencaCampeaoVice && (
                <span className="rounded bg-black/40 px-2 py-0.5 font-mono text-[10px] text-white">
                  {recordes.menorDiferencaCampeaoVice.ano}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-white/55">
              Menor diferença % entre campeão e vice
            </p>
            {recordes.menorDiferencaCampeaoVice ? (
              <div className="mt-2.5">
                <p className="font-mono text-2xl font-black text-white">
                  {recordes.menorDiferencaCampeaoVice.diferencaPct
                    .toFixed(2)
                    .replace(".", ",")}{" "}
                  <span className="text-sm font-bold text-rose-300">p.p.</span>
                </p>
                <div className="mt-2 space-y-1 text-xs text-white/80">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1">
                      <span className="text-amber-300">1º</span>
                      <PlayerNameLink
                        jogadorId={
                          recordes.menorDiferencaCampeaoVice.campeao.jogador_id
                        }
                        nome={recordes.menorDiferencaCampeaoVice.campeao.nome}
                        status={
                          recordes.menorDiferencaCampeaoVice.campeao.status
                        }
                        onSelectPlayer={onSelectPlayer}
                      />
                    </span>
                    <span className="font-mono font-bold text-emerald-300">
                      {formatPercent(
                        recordes.menorDiferencaCampeaoVice.campeao
                          .aproveitamento
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1">
                      <span className="text-slate-300">2º</span>
                      <PlayerNameLink
                        jogadorId={
                          recordes.menorDiferencaCampeaoVice.vice.jogador_id
                        }
                        nome={recordes.menorDiferencaCampeaoVice.vice.nome}
                        status={recordes.menorDiferencaCampeaoVice.vice.status}
                        onSelectPlayer={onSelectPlayer}
                      />
                    </span>
                    <span className="font-mono font-semibold text-white/75">
                      {formatPercent(
                        recordes.menorDiferencaCampeaoVice.vice.aproveitamento
                      )}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="mt-2 text-xs text-white/45">Sem dados no período.</p>
            )}
          </div>

          {/* 2. Maior vantagem % (Título Mais Dominante) */}
          <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 p-4">
            <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
              <span className="inline-flex items-center gap-1.5">
                <Crown className="h-4 w-4" /> Título Mais Dominante
              </span>
              {recordes.maiorVantagemCampeaoVice && (
                <span className="rounded bg-black/40 px-2 py-0.5 font-mono text-[10px] text-white">
                  {recordes.maiorVantagemCampeaoVice.ano}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-white/55">
              Maior vantagem % do campeão sobre o vice
            </p>
            {recordes.maiorVantagemCampeaoVice ? (
              <div className="mt-2.5">
                <p className="font-mono text-2xl font-black text-white">
                  +
                  {recordes.maiorVantagemCampeaoVice.diferencaPct
                    .toFixed(2)
                    .replace(".", ",")}{" "}
                  <span className="text-sm font-bold text-amber-300">p.p.</span>
                </p>
                <div className="mt-2 space-y-1 text-xs text-white/80">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1">
                      <span className="text-amber-300">1º</span>
                      <PlayerNameLink
                        jogadorId={
                          recordes.maiorVantagemCampeaoVice.campeao.jogador_id
                        }
                        nome={recordes.maiorVantagemCampeaoVice.campeao.nome}
                        status={
                          recordes.maiorVantagemCampeaoVice.campeao.status
                        }
                        onSelectPlayer={onSelectPlayer}
                      />
                    </span>
                    <span className="font-mono font-bold text-emerald-300">
                      {formatPercent(
                        recordes.maiorVantagemCampeaoVice.campeao.aproveitamento
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1">
                      <span className="text-slate-300">2º</span>
                      <PlayerNameLink
                        jogadorId={
                          recordes.maiorVantagemCampeaoVice.vice.jogador_id
                        }
                        nome={recordes.maiorVantagemCampeaoVice.vice.nome}
                        status={recordes.maiorVantagemCampeaoVice.vice.status}
                        onSelectPlayer={onSelectPlayer}
                      />
                    </span>
                    <span className="font-mono font-semibold text-white/75">
                      {formatPercent(
                        recordes.maiorVantagemCampeaoVice.vice.aproveitamento
                      )}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="mt-2 text-xs text-white/45">Sem dados no período.</p>
            )}
          </div>

          {/* 3. Edição com Mais Cortes (2014+) */}
          <div className="rounded-2xl border border-orange-400/35 bg-orange-500/10 p-4">
            <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-orange-300">
              <span className="inline-flex items-center gap-1.5">
                <Scissors className="h-4 w-4" /> Edição com Mais Cortes
              </span>
              {recordes.edicaoMaisCortes && (
                <span className="rounded bg-black/40 px-2 py-0.5 font-mono text-[10px] text-white">
                  {recordes.edicaoMaisCortes.ano}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-white/55">
              Soma de todos os cortes de 300 pts no ano (2014+)
            </p>
            {recordes.edicaoMaisCortes ? (
              <div className="mt-2.5">
                <p className="font-mono text-2xl font-black text-white">
                  {recordes.edicaoMaisCortes.totalCortes}{" "}
                  <span className="text-sm font-bold text-orange-300">
                    cortes
                  </span>
                </p>
                {recordes.edicaoMaisCortes.destaqueJogador && (
                  <p className="mt-2 text-xs text-white/75">
                    Destaque:{" "}
                    <PlayerNameLink
                      jogadorId={
                        recordes.edicaoMaisCortes.destaqueJogador.jogador_id
                      }
                      nome={recordes.edicaoMaisCortes.destaqueJogador.nome}
                      status={recordes.edicaoMaisCortes.destaqueJogador.status}
                      onSelectPlayer={onSelectPlayer}
                    />{" "}
                    <span className="font-mono text-amber-300">
                      ({recordes.edicaoMaisCortes.destaqueJogador.cortes})
                    </span>
                  </p>
                )}
                <p className="mt-0.5 truncate text-[11px] text-white/50">
                  {recordes.edicaoMaisCortes.campeonatoNome}
                </p>
              </div>
            ) : (
              <p className="mt-2 text-xs text-white/45">Sem cortes no período.</p>
            )}
          </div>

          {/* 4. Edição Mais Movimentada */}
          <div className="rounded-2xl border border-sky-400/35 bg-sky-500/10 p-4">
            <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-sky-300">
              <span className="inline-flex items-center gap-1.5">
                <Flame className="h-4 w-4" /> Edição Mais Movimentada
              </span>
              {recordes.edicaoMaisMovimentada && (
                <span className="rounded bg-black/40 px-2 py-0.5 font-mono text-[10px] text-white">
                  {recordes.edicaoMaisMovimentada.ano}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-white/55">
              Maior volume total de partidas na história
            </p>
            {recordes.edicaoMaisMovimentada ? (
              <div className="mt-2.5">
                <p className="font-mono text-2xl font-black text-white">
                  ~{recordes.edicaoMaisMovimentada.partidasEstimadas}{" "}
                  <span className="text-sm font-bold text-sky-300">
                    partidas
                  </span>
                </p>
                <p className="mt-2 text-xs text-white/75">
                  <strong className="text-white">
                    {recordes.edicaoMaisMovimentada.totalParticipantes}
                  </strong>{" "}
                  jogadores ·{" "}
                  <strong className="font-mono text-sky-200">
                    {recordes.edicaoMaisMovimentada.somaJogosJogadores}
                  </strong>{" "}
                  presenças em mesa
                </p>
                <p className="mt-0.5 truncate text-[11px] text-white/50">
                  {recordes.edicaoMaisMovimentada.campeonatoNome}
                </p>
              </div>
            ) : (
              <p className="mt-2 text-xs text-white/45">Sem dados no período.</p>
            )}
          </div>

          {/* 5. Maior Sequência de Títulos (Dinastia) */}
          <div className="rounded-2xl border border-amber-400/30 bg-black/45 p-4">
            <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
              <span className="inline-flex items-center gap-1.5">
                <Trophy className="h-4 w-4" /> Maior Dinastia
              </span>
              {recordes.maiorSequenciaTitulos && (
                <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] text-white/80">
                  {recordes.maiorSequenciaTitulos.anoInicio ===
                  recordes.maiorSequenciaTitulos.anoFim
                    ? recordes.maiorSequenciaTitulos.anoFim
                    : `${recordes.maiorSequenciaTitulos.anoInicio}–${recordes.maiorSequenciaTitulos.anoFim}`}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-white/55">
              Maior sequência de títulos seguidos (1º lugar)
            </p>
            {recordes.maiorSequenciaTitulos ? (
              <div className="mt-2.5">
                <p className="font-mono text-2xl font-black text-white">
                  {recordes.maiorSequenciaTitulos.quantidade}{" "}
                  <span className="text-sm font-bold text-amber-300">
                    {recordes.maiorSequenciaTitulos.quantidade === 1
                      ? "título"
                      : "seguidos"}
                  </span>
                </p>
                <div className="mt-2 text-xs">
                  <PlayerNameLink
                    jogadorId={recordes.maiorSequenciaTitulos.jogador_id}
                    nome={recordes.maiorSequenciaTitulos.nome}
                    status={recordes.maiorSequenciaTitulos.status}
                    onSelectPlayer={onSelectPlayer}
                  />
                </div>
              </div>
            ) : (
              <p className="mt-2 text-xs text-white/45">Sem títulos no período.</p>
            )}
          </div>

          {/* 6. Maior Sequência de Pódios (Regularidade) */}
          <div className="rounded-2xl border border-emerald-400/30 bg-black/45 p-4">
            <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">
              <span className="inline-flex items-center gap-1.5">
                <Medal className="h-4 w-4" /> Maior Regularidade
              </span>
              {recordes.maiorSequenciaPodios && (
                <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] text-white/80">
                  {recordes.maiorSequenciaPodios.anoInicio ===
                  recordes.maiorSequenciaPodios.anoFim
                    ? recordes.maiorSequenciaPodios.anoFim
                    : `${recordes.maiorSequenciaPodios.anoInicio}–${recordes.maiorSequenciaPodios.anoFim}`}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-white/55">
              Maior sequência de pódios seguidos (1º, 2º ou 3º)
            </p>
            {recordes.maiorSequenciaPodios ? (
              <div className="mt-2.5">
                <p className="font-mono text-2xl font-black text-white">
                  {recordes.maiorSequenciaPodios.quantidade}{" "}
                  <span className="text-sm font-bold text-emerald-300">
                    {recordes.maiorSequenciaPodios.quantidade === 1
                      ? "pódio"
                      : "pódios seguidos"}
                  </span>
                </p>
                <div className="mt-2 text-xs">
                  <PlayerNameLink
                    jogadorId={recordes.maiorSequenciaPodios.jogador_id}
                    nome={recordes.maiorSequenciaPodios.nome}
                    status={recordes.maiorSequenciaPodios.status}
                    onSelectPlayer={onSelectPlayer}
                  />
                </div>
              </div>
            ) : (
              <p className="mt-2 text-xs text-white/45">Sem pódios no período.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

