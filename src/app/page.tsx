import Link from "next/link";
import {
  Trophy,
  PlayCircle,
  Radio,
  Archive,
  Award,
  EyeOff,
  Calendar,
  ArrowRight,
  AlertTriangle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { OrigemDados, StatusCampeonato } from "@/types/domain";
import { formatDateBR, formatTeamPlayers } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

interface CampeonatoPublicoCard {
  id: string;
  nome: string;
  ano: number | null;
  data_inicio: string | null;
  data_fim: string | null;
  status: StatusCampeonato;
  origem: OrigemDados;
  em_suspense: boolean;
  partidas_ao_vivo: number;
}

interface PartidaAoVivoCard {
  id: string;
  view_key: string;
  data_partida: string;
  campeonato_id: string;
  campeonatos: { nome: string } | null;
  times_partida: {
    numero_time: number;
    nome: string;
    total_pontos: number;
    time_jogadores?: {
      jogadores: { nome: string } | null;
    }[];
  }[];
}

export default async function HomePage() {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-amber-500/40 bg-brand-dark p-8 text-center shadow-felt">
        <AlertTriangle className="mx-auto mb-4 h-12 w-12 text-amber-400" />
        <h1 className="text-2xl font-bold text-white">
          Configure as variáveis do Supabase
        </h1>
        <p className="mt-2 text-sm text-white/70">
          Crie o arquivo <code className="text-emerald-300">.env.local</code>{" "}
          com <code className="text-emerald-300">NEXT_PUBLIC_SUPABASE_URL</code>{" "}
          e{" "}
          <code className="text-emerald-300">
            NEXT_PUBLIC_SUPABASE_ANON_KEY
          </code>{" "}
          e execute a migration SQL para iniciar.
        </p>
      </div>
    );
  }

  const supabase = await createClient();

  const [{ data: campeonatosData }, { data: partidasAoVivoData }] =
    await Promise.all([
      supabase
        .from("vw_campeonatos_publicos")
        .select(
          "id, nome, ano, data_inicio, data_fim, status, origem, em_suspense, partidas_ao_vivo"
        )
        .order("data_inicio", { ascending: false, nullsFirst: false })
        .order("criado_em", { ascending: false }),
      supabase
        .from("partidas")
        .select(
          "id, view_key, data_partida, campeonato_id, campeonatos(nome), times_partida(numero_time, nome, total_pontos, time_jogadores(jogadores(nome)))"
        )
        .eq("status", "EM_ANDAMENTO")
        .order("iniciada_em", { ascending: false })
        .limit(6),
    ]);

  const campeonatos = (campeonatosData ?? []) as CampeonatoPublicoCard[];
  const ativos = campeonatos.filter((c) => c.status === "ATIVO");
  const finalizados = campeonatos.filter((c) => c.status === "FINALIZADO");
  const aoVivo = (partidasAoVivoData ?? []) as unknown as PartidaAoVivoCard[];

  return (
    <div className="space-y-10">
      {/* Hero da Mesa */}
      <section className="relative overflow-hidden rounded-3xl border border-white/15 bg-brand-dark/90 p-6 shadow-felt sm:p-10">
        <div className="pointer-events-none absolute -right-10 -top-10 select-none text-[160px] leading-none text-white/[0.04]">
          ♠
        </div>

        <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-300">
              ♠ ♥ ♦ ♣ Campeonato Oficial da Família
            </span>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Marcador de Canastra ao Vivo
            </h1>
            <p className="mt-2 text-sm text-white/75 sm:text-base">
              Acompanhe o placar das mesas em tempo real no celular, consulte o
              ranking oficial ou abra uma nova partida na hora — sem precisar
              criar conta.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row md:flex-col">
            {ativos[0] && (
              <Link
                href={`/campeonato/${ativos[0].id}/nova-partida`}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-action px-5 py-3 text-sm font-bold text-black shadow-lg transition hover:bg-emerald-400"
              >
                <PlayCircle className="h-5 w-5" />
                Iniciar Nova Partida
              </Link>
            )}
            <Link
              href="/ranking-historico"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              <Award className="h-4 w-4 text-amber-300" />
              Ranking Histórico Geral
            </Link>
          </div>
        </div>
      </section>

      {/* Partidas Ao Vivo Agora */}
      {aoVivo.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-red opacity-75" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-brand-red" />
            </span>
            <h2 className="text-xl font-bold text-white sm:text-2xl">
              Partidas Ao Vivo Agora
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {aoVivo.map((p) => {
              const t1 = p.times_partida.find((t) => t.numero_time === 1);
              const t2 = p.times_partida.find((t) => t.numero_time === 2);
              const t1Label = formatTeamPlayers(
                (t1?.time_jogadores ?? [])
                  .map((tj) => tj.jogadores)
                  .filter((j): j is { nome: string } => j !== null),
                t1?.nome ?? "Equipe 1"
              );
              const t2Label = formatTeamPlayers(
                (t2?.time_jogadores ?? [])
                  .map((tj) => tj.jogadores)
                  .filter((j): j is { nome: string } => j !== null),
                t2?.nome ?? "Equipe 2"
              );
              return (
                <Link
                  key={p.id}
                  href={`/partida/${p.view_key}`}
                  className="group rounded-2xl border border-brand-red/40 bg-brand-dark/90 p-5 shadow-card transition hover:-translate-y-0.5 hover:border-brand-red"
                >
                  <div className="mb-3 flex items-center justify-between text-xs text-white/60">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-brand-red">
                      <Radio className="h-3.5 w-3.5" /> AO VIVO
                    </span>
                    <span>{p.campeonatos?.nome ?? "Campeonato"}</span>
                  </div>

                  <div className="grid grid-cols-2 items-center gap-3 rounded-xl bg-black/40 p-3 text-center">
                    <div>
                      <p
                        className="line-clamp-2 text-xs font-medium text-white/80"
                        title={t1Label}
                      >
                        {t1Label}
                      </p>
                      <p className="mt-1 text-2xl font-extrabold text-white">
                        {t1?.total_pontos ?? 0}
                      </p>
                    </div>
                    <div className="border-l border-white/10 pl-2">
                      <p
                        className="line-clamp-2 text-xs font-medium text-white/80"
                        title={t2Label}
                      >
                        {t2Label}
                      </p>
                      <p className="mt-1 text-2xl font-extrabold text-white">
                        {t2?.total_pontos ?? 0}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs font-semibold text-emerald-300">
                    <span>Acompanhar mesa</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Campeonatos em Andamento */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b-2 border-brand-red pb-2">
          <h2 className="flex items-center gap-2 text-xl font-bold text-white sm:text-2xl">
            <Trophy className="h-5 w-5 text-amber-400" />
            Campeonatos em Andamento
          </h2>
          <span className="text-xs font-semibold text-white/60">
            {ativos.length} ativo{ativos.length === 1 ? "" : "s"}
          </span>
        </div>

        {ativos.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-brand-dark/70 p-8 text-center text-white/60">
            Nenhum campeonato ativo no momento.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {ativos.map((camp) => {
              const suspense = camp.em_suspense;
              return (
                <div
                  key={camp.id}
                  className="flex flex-col justify-between rounded-2xl border border-white/15 bg-brand-dark/90 p-5 shadow-card transition hover:border-white/30"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-xl font-bold text-white">
                        {camp.nome}
                      </h3>
                      {suspense ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-red/20 px-2.5 py-1 text-xs font-bold text-red-300 ring-1 ring-brand-red/40">
                          <EyeOff className="h-3 w-3" /> Suspense
                        </span>
                      ) : (
                        <span className="inline-flex shrink-0 items-center rounded-full bg-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-300">
                          Ativo
                        </span>
                      )}
                    </div>

                    <p className="mt-2 flex items-center gap-1.5 text-xs text-white/60">
                      <Calendar className="h-3.5 w-3.5" />
                      Período: {formatDateBR(camp.data_inicio)} a{" "}
                      {formatDateBR(camp.data_fim)}
                    </p>
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2.5">
                    <Link
                      href={`/campeonato/${camp.id}`}
                      className="flex-1 rounded-xl bg-white/10 px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-white/20"
                    >
                      {suspense ? "Ver Status" : "Ver Ranking"}
                    </Link>
                    <Link
                      href={`/campeonato/${camp.id}/nova-partida`}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-action px-4 py-2.5 text-sm font-bold text-black transition hover:bg-emerald-400"
                    >
                      <PlayCircle className="h-4 w-4" />
                      Nova Partida
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Arquivo de Campeonatos Finalizados */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-white/15 pb-2">
          <h2 className="flex items-center gap-2 text-lg font-bold text-white/90 sm:text-xl">
            <Archive className="h-5 w-5 text-white/60" />
            Arquivo de Campeonatos
          </h2>
          <span className="text-xs text-white/50">
            {finalizados.length} finalizado{finalizados.length === 1 ? "" : "s"}
          </span>
        </div>

        {finalizados.length === 0 ? (
          <p className="py-4 text-center text-sm text-white/50">
            Nenhum campeonato finalizado ou importado ainda.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {finalizados.map((camp) => (
              <Link
                key={camp.id}
                href={`/campeonato/${camp.id}`}
                className="group rounded-2xl border border-white/10 bg-black/35 p-4 transition hover:border-white/25 hover:bg-black/50"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-white/90 group-hover:text-white">
                    {camp.nome}
                  </h3>
                  {camp.ano && (
                    <span className="rounded-md bg-white/10 px-2 py-0.5 text-xs font-semibold text-white/70">
                      {camp.ano}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-xs text-white/50">
                  {camp.data_fim
                    ? `Finalizado em ${formatDateBR(camp.data_fim)}`
                    : camp.origem === "IMPORTADO"
                    ? "Histórico importado"
                    : "Finalizado"}
                </p>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

