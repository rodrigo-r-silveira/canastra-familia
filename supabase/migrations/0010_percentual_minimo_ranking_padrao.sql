-- =============================================================================
-- Migration 0010: Percentual mínimo padrão de participação no ranking (20%)
-- =============================================================================
-- Usado apenas como valor sugerido/padrão ao abrir um novo campeonato;
-- o administrador do campeonato continua podendo alterar livremente por edição.

ALTER TABLE public.configuracoes_partida
  ADD COLUMN IF NOT EXISTS min_participacao_ranking_padrao INTEGER NOT NULL DEFAULT 20;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'configuracoes_partida_min_part_padrao_check'
      AND conrelid = 'public.configuracoes_partida'::regclass
  ) THEN
    ALTER TABLE public.configuracoes_partida
      ADD CONSTRAINT configuracoes_partida_min_part_padrao_check
      CHECK (min_participacao_ranking_padrao BETWEEN 0 AND 100);
  END IF;
END $$;

UPDATE public.configuracoes_partida
SET min_participacao_ranking_padrao = 20
WHERE id = 1;

