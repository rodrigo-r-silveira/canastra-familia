"use client";

interface LendaBadgeProps {
  compact?: boolean;
  className?: string;
}

export function LendaBadge({
  compact = false,
  className = "",
}: LendaBadgeProps) {
  return (
    <span
      title="★ LENDA ★ — Membro eternizado no Hall da Fama da família"
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-amber-400/60 bg-gradient-to-r from-amber-500/25 via-yellow-400/20 to-amber-500/25 font-extrabold tracking-wide text-amber-300 shadow-[0_0_8px_rgba(245,158,11,0.2)] ${
        compact ? "px-1.5 py-0.5 text-[9px]" : "px-2 py-0.5 text-[10px]"
      } ${className}`}
    >
      ★ LENDA ★
    </span>
  );
}

