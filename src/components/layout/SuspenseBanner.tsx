import Link from "next/link";
import { EyeOff, ArrowLeft, Sparkles, PlayCircle, Radio, Users } from "lucide-react";

interface SuspenseLiveMatch {
  id: string;
  view_key: string;
  time1Nome: string;
  time2Nome: string;
}

interface SuspenseBannerProps {
  campeonatoId: string;
  campeonatoNome: string;
  campeonatoAtivo: boolean;
  totalPartidasConcluidas?: number;
  participantesNomes?: string[];
  partidasAoVivo?: SuspenseLiveMatch[];
}

export function SuspenseBanner({
  campeonatoId,
  campeonatoNome,
  campeonatoAtivo,
  totalPartidasConcluidas = 0,
  participantesNomes = [],
  partidasAoVivo = [],
}: SuspenseBannerProps) {
  return (
    <div className="mx-auto max-w-2xl py-6">
      <div className="mb-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-lg bg-black/40 px-3.5 py-2 text-sm font-medium text-white/80 transition hover:bg-black/60 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar aos Campeonatos
        </Link>
      </div>

      <div className="overflow-hidden rounded-2xl border-2 border-brand-red bg-brand-dark/95 p-6 text-center shadow-felt sm:p-10">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-red/20 text-brand-red ring-2 ring-brand-red/50">
          <EyeOff className="h-8 w-8" />
        </div>

        <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-red">
          {campeonatoNome}
        </p>

        <h1 className="mt-2 text-2xl font-extrabold text-white sm:text-4xl">
          O campeonato entrou em Modo Suspense!
        </h1>

        <p className="mx-auto mt-4 max-w-lg text-base text-white/75">
          As pontuações e o ranking oficial agora são segredo e serão revelados
          na grande final. Boa sorte a todos nessa reta final!
        </p>

        <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-medium text-amber-300">
          <Sparkles className="h-3.5 w-3.5" />
          Os resultados continuam sendo computados normalmente
        </div>

        {totalPartidasConcluidas > 0 && (
          <p className="mt-3 text-xs text-white/55">
            {totalPartidasConcluidas} partida
            {totalPartidasConcluidas === 1 ? "" : "s"} concluída
            {totalPartidasConcluidas === 1 ? "" : "s"} nesta edição (placares
            ocultos até a premiação)
          </p>
        )}

        {partidasAoVivo.length > 0 && (
          <div className="mt-6 border-t border-white/10 pt-5 text-left">
            <p className="mb-2.5 flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-red">
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              Partidas em andamento ({partidasAoVivo.length})
            </p>
            <div className="space-y-2">
              {partidasAoVivo.map((m) => (
                <Link
                  key={m.id}
                  href={`/partida/${m.view_key}`}
                  className="flex items-center justify-between rounded-xl border border-brand-red/35 bg-black/45 px-4 py-2.5 text-xs font-semibold text-white transition hover:border-brand-red"
                >
                  <span>
                    {m.time1Nome} × {m.time2Nome}
                  </span>
                  <span className="font-bold text-brand-red">Acompanhar →</span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {participantesNomes.length > 0 && (
          <div className="mt-6 border-t border-white/10 pt-5">
            <p className="mb-2.5 flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-wider text-white/60">
              <Users className="h-3.5 w-3.5 text-emerald-400" />
              Participantes na disputa ({participantesNomes.length})
            </p>
            <div className="flex flex-wrap justify-center gap-1.5">
              {participantesNomes.map((nome) => (
                <span
                  key={nome}
                  className="rounded-lg bg-white/10 px-2.5 py-1 text-xs font-medium text-white/80"
                >
                  {nome}
                </span>
              ))}
            </div>
          </div>
        )}

        {campeonatoAtivo && (
          <div className="mt-8 border-t border-white/10 pt-6">
            <p className="mb-3 text-sm text-white/60">
              Vai começar uma mesa agora? As partidas continuam liberadas:
            </p>
            <Link
              href={`/campeonato/${campeonatoId}/nova-partida`}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-action px-6 py-3 text-sm font-bold text-black shadow-lg transition hover:bg-emerald-400"
            >
              <PlayCircle className="h-5 w-5" />
              Iniciar Nova Partida na Mesa
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

