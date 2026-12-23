"use client";

import { useEffect } from "react";
import type { PlayerProfileComputed } from "@/lib/analytics/playerProfile";
import type { PartidaGranular } from "@/lib/analytics/canastraStats";
import { PlayerProfileView } from "@/components/jogador/PlayerProfileView";

interface PlayerProfileModalProps {
  profile: PlayerProfileComputed | null;
  onClose: () => void;
  partidasGranulares?: PartidaGranular[];
  edicaoAtualId?: string | null;
  edicaoAtualNome?: string | null;
}

export function PlayerProfileModal({
  profile,
  onClose,
  partidasGranulares = [],
  edicaoAtualId = null,
  edicaoAtualNome = null,
}: PlayerProfileModalProps) {
  useEffect(() => {
    if (!profile) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [profile, onClose]);

  if (!profile) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Ficha do jogador ${profile.jogador.nome}`}
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-t-3xl border border-white/20 bg-[#01361A] p-4 shadow-2xl sm:rounded-3xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <PlayerProfileView
          profile={profile}
          variant="modal"
          onClose={onClose}
          partidasGranulares={partidasGranulares}
          edicaoAtualId={edicaoAtualId}
          edicaoAtualNome={edicaoAtualNome}
        />
      </div>
    </div>
  );
}
