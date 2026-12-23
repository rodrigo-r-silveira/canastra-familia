"use client";

import Link from "next/link";
import { Trophy, Award, Home, Clock } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import type { PartidaCompleta } from "@/types/domain";
import { formatDuration, formatPoints } from "@/lib/utils/format";

interface VitoriaModalProps {
  open: boolean;
  onClose: () => void;
  partida: PartidaCompleta;
}

export function VitoriaModal({ open, onClose, partida }: VitoriaModalProps) {
  const vencedora = partida.times.find(
    (t) => t.numero_time === partida.time_vencedor_numero
  );
  const perdedora = partida.times.find(
    (t) => t.numero_time !== partida.time_vencedor_numero
  );

  if (!vencedora) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Partida Finalizada!"
      maxWidthClass="max-w-md"
    >
      <div className="text-center">
        <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-amber-400/20 text-amber-300 ring-2 ring-amber-400/50">
          <Trophy className="h-10 w-10" />
        </div>

        <p className="text-xs font-bold uppercase tracking-widest text-amber-300">
          {partida.vitoria_antecipada
            ? "Vitória Antecipada Confirmada"
            : `Meta de ${formatPoints(partida.regra_meta_vitoria ?? 10000)} Pontos Atingida`}
        </p>

        <h3 className="mt-2 text-2xl font-extrabold text-white">
          Parabéns à {vencedora.nome}!
        </h3>

        <p className="mt-2 text-sm font-medium text-emerald-300">
          {vencedora.jogadores.map((j) => j.nome).join(" · ")}
        </p>

        {partida.duracao_segundos !== null &&
          partida.duracao_segundos !== undefined && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1 text-xs font-semibold text-white/75">
              <Clock className="h-3.5 w-3.5 text-emerald-400" />
              Duração da partida: {formatDuration(partida.duracao_segundos)}
            </p>
          )}

        <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-black/45 p-4">
          <div>
            <p className="text-xs text-white/60">{vencedora.nome}</p>
            <p className="mt-1 text-2xl font-extrabold text-amber-300">
              {formatPoints(vencedora.total_pontos)}
            </p>
          </div>
          {perdedora && (
            <div className="border-l border-white/10">
              <p className="text-xs text-white/60">{perdedora.nome}</p>
              <p className="mt-1 text-2xl font-bold text-white/80">
                {formatPoints(perdedora.total_pontos)}
              </p>
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <Link
            href={`/campeonato/${partida.campeonato_id}`}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-red py-3 text-sm font-bold text-white transition hover:bg-brand-red-dark"
          >
            <Award className="h-4 w-4" />
            Ver Ranking do Campeonato
          </Link>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-white/15 py-2.5 text-xs font-semibold text-white/80 hover:bg-white/10"
            >
              Ver Placar Detalhado
            </button>
            <Link
              href="/"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/10 py-2.5 text-xs font-semibold text-white hover:bg-white/20"
            >
              <Home className="h-3.5 w-3.5" />
              Início
            </Link>
          </div>
        </div>
      </div>
    </Modal>
  );
}

