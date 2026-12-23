-- ============================================================================
-- CANASTRA WEB - MIGRATION 0006: DEMOGRAFIA, DURAÇÃO DE PARTIDA E PARÂMETROS
-- ============================================================================

ALTER TABLE public.jogadores
  ADD COLUMN IF NOT EXISTS sexo TEXT NULL CHECK (sexo IN ('M', 'F', 'OUTRO')),
  ADD COLUMN IF NOT EXISTS data_nascimento DATE NULL
    CHECK (data_nascimento IS NULL OR (data_nascimento >= '1900-01-01' AND data_nascimento <= CURRENT_DATE));

ALTER TABLE public.partidas
  ADD COLUMN IF NOT EXISTS duracao_segundos INTEGER NULL
    CHECK (duracao_segundos IS NULL OR duracao_segundos >= 0),
  ADD COLUMN IF NOT EXISTS regra_pontos_corte INTEGER NOT NULL DEFAULT 300
    CHECK (regra_pontos_corte >= 0),
  ADD COLUMN IF NOT EXISTS regra_meta_vitoria INTEGER NOT NULL DEFAULT 10000
    CHECK (regra_meta_vitoria >= 1000),
  ADD COLUMN IF NOT EXISTS regra_min_vitoria_antecipada INTEGER NOT NULL DEFAULT 2000
    CHECK (regra_min_vitoria_antecipada >= 0);

ALTER TABLE public.rodadas DROP CONSTRAINT IF EXISTS rodadas_pontos_corte_check;
ALTER TABLE public.rodadas ADD CONSTRAINT rodadas_pontos_corte_check CHECK (pontos_corte >= 0);

CREATE TABLE IF NOT EXISTS public.configuracoes_partida (
  id                            SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  pontos_corte                  INTEGER NOT NULL DEFAULT 300 CHECK (pontos_corte >= 0),
  pontos_meta_vitoria           INTEGER NOT NULL DEFAULT 10000 CHECK (pontos_meta_vitoria >= 1000),
  pontos_min_vitoria_antecipada INTEGER NOT NULL DEFAULT 2000 CHECK (pontos_min_vitoria_antecipada >= 0),
  atualizado_em                 TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.configuracoes_partida (id, pontos_corte, pontos_meta_vitoria, pontos_min_vitoria_antecipada)
VALUES (1, 300, 10000, 2000)
ON CONFLICT (id) DO NOTHING;

