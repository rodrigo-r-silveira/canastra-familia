-- ============================================================================
-- CANASTRA WEB - MIGRATION 0005: PERÍODO PADRÃO (01/01 - 24/12) E ORDEM POR % VITÓRIAS
-- ============================================================================

UPDATE public.campeonatos
SET
  data_inicio = COALESCE(data_inicio, make_date(ano, 1, 1)),
  data_fim    = COALESCE(data_fim,    make_date(ano, 12, 24))
WHERE origem = 'IMPORTADO'
  AND ano IS NOT NULL
  AND (data_inicio IS NULL OR data_fim IS NULL);

