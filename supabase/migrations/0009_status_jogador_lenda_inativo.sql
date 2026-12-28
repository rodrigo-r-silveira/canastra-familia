-- =============================================================================
-- Migration 0009: Diferenciação de Jogadores (ATIVO / LENDA / INATIVO)
-- =============================================================================
-- ATIVO:   participa de novos jogos, rankings e radar de aniversariantes.
-- LENDA:   membros falecidos ("★ LENDA ★") — aparecem nos rankings e Hall da Fama,
--          mas NÃO aparecem para novos jogos nem no radar de aniversariantes.
-- INATIVO: ex-participantes — NÃO aparecem em nenhum ranking, nem em novos jogos,
--          nem no radar de aniversariantes (visíveis apenas na gestão do Admin Geral).

-- 1. Nova coluna status com constraint de domínio
ALTER TABLE public.jogadores
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'ATIVO';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'jogadores_status_check'
      AND conrelid = 'public.jogadores'::regclass
  ) THEN
    ALTER TABLE public.jogadores
      ADD CONSTRAINT jogadores_status_check
      CHECK (status IN ('ATIVO', 'LENDA', 'INATIVO'));
  END IF;
END $$;

-- Backfill seguro a partir do booleano ativo existente
UPDATE public.jogadores
SET status = CASE WHEN ativo THEN 'ATIVO' ELSE 'INATIVO' END
WHERE status = 'ATIVO' AND ativo = FALSE;

-- 2. Trigger para manter ativo <-> status sempre sincronizados (ativo = (status = 'ATIVO'))
CREATE OR REPLACE FUNCTION public.fn_sync_jogador_status_ativo()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status IS NULL THEN
      NEW.status := CASE WHEN COALESCE(NEW.ativo, TRUE) THEN 'ATIVO' ELSE 'INATIVO' END;
    END IF;
    NEW.ativo := (NEW.status = 'ATIVO');
    RETURN NEW;
  END IF;

  -- UPDATE: se status mudou explicitamente, status manda em ativo
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    NEW.ativo := (NEW.status = 'ATIVO');
  ELSIF NEW.ativo IS DISTINCT FROM OLD.ativo THEN
    -- Compatibilidade com updates legados apenas em ativo
    NEW.status := CASE
      WHEN NEW.ativo THEN 'ATIVO'
      WHEN OLD.status = 'LENDA' THEN 'LENDA'
      ELSE 'INATIVO'
    END;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_jogador_status_ativo ON public.jogadores;
CREATE TRIGGER trg_sync_jogador_status_ativo
  BEFORE INSERT OR UPDATE ON public.jogadores
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_sync_jogador_status_ativo();

-- 3. Atualiza vw_dashboard_publico_ranking:
--    - Exclui j.status = 'INATIVO' de TODOS os rankings (edição e histórico)
--    - Mantém ATIVO e LENDA
--    - Anexa jogador_status ao final da view (preservando ordem das colunas existentes)
CREATE OR REPLACE VIEW public.vw_dashboard_publico_ranking
WITH (security_invoker = true) AS
WITH partidas_por_camp AS (
  SELECT
    p.campeonato_id,
    count(*)::integer AS total_partidas_finalizadas
  FROM public.partidas p
  WHERE p.status = 'FINALIZADA'::text
  GROUP BY p.campeonato_id
),
stats_partidas AS (
  SELECT
    p.campeonato_id,
    tj.jogador_id,
    count(DISTINCT p.id)::integer AS jogos,
    count(DISTINCT p.id) FILTER (
      WHERE p.time_vencedor_numero = tp.numero_time
    )::integer AS vitorias,
    COALESCE(sum(tp.total_pontos), 0::bigint)::integer AS pontos
  FROM public.partidas p
  JOIN public.times_partida tp ON tp.partida_id = p.id
  JOIN public.time_jogadores tj ON tj.time_partida_id = tp.id
  WHERE p.status = 'FINALIZADA'::text
  GROUP BY p.campeonato_id, tj.jogador_id
),
cortes_partidas AS (
  SELECT
    p.campeonato_id,
    r.corte_jogador_id AS jogador_id,
    count(*)::integer AS cortes
  FROM public.rodadas r
  JOIN public.partidas p ON p.id = r.partida_id
  WHERE p.status = 'FINALIZADA'::text
    AND r.pontos_corte > 0
    AND r.corte_jogador_id IS NOT NULL
  GROUP BY p.campeonato_id, r.corte_jogador_id
),
base AS (
  SELECT
    c.id AS campeonato_id,
    c.nome AS campeonato_nome,
    c.status AS campeonato_status,
    public.campeonato_em_suspense(c.id) AS em_suspense,
    public.campeonato_em_suspense(c.id) AND NOT public.pode_ver_campeonato_admin(c.id) AS mascarado,
    COALESCE(pc.total_partidas_finalizadas, 0) AS total_partidas_finalizadas,
    CASE
      WHEN c.minimo_jogos IS NOT NULL THEN c.minimo_jogos
      WHEN COALESCE(pc.total_partidas_finalizadas, 0) > 0 AND c.modo_elegibilidade = 'PERCENTUAL'::text
        THEN ceil((COALESCE(pc.total_partidas_finalizadas, 0) * c.min_participacao_ranking)::numeric / 100.0)::integer
      ELSE c.min_participacao_ranking
    END AS min_partidas_calc,
    j.id AS jogador_id,
    j.nome,
    j.apelido,
    j.data_nascimento,
    j.status AS jogador_status,
    eh.posicao AS posicao_hist,
    eh.pontos_campeonato AS pontos_camp_real,
    eh.elegivel_ranking AS elegivel_hist,
    COALESCE(sp.jogos, 0) + COALESCE(eh.jogos, 0) AS jogos_real,
    COALESCE(sp.vitorias, 0) + COALESCE(eh.vitorias, 0) AS vitorias_real,
    CASE
      WHEN sp.pontos IS NULL AND eh.pontos IS NULL THEN NULL::integer
      ELSE COALESCE(sp.pontos, 0) + COALESCE(eh.pontos, 0)
    END AS pontos_real,
    COALESCE(cp.cortes, 0) + COALESCE(eh.cortes, 0) AS cortes_real
  FROM public.campeonatos c
  JOIN public.campeonato_jogadores cj ON cj.campeonato_id = c.id
  JOIN public.jogadores j ON j.id = cj.jogador_id
  LEFT JOIN partidas_por_camp pc ON pc.campeonato_id = c.id
  LEFT JOIN stats_partidas sp ON sp.campeonato_id = c.id AND sp.jogador_id = j.id
  LEFT JOIN cortes_partidas cp ON cp.campeonato_id = c.id AND cp.jogador_id = j.id
  LEFT JOIN public.estatisticas_historicas eh ON eh.campeonato_id = c.id AND eh.jogador_id = j.id
  WHERE j.status <> 'INATIVO'
)
SELECT
  campeonato_id,
  campeonato_nome,
  campeonato_status,
  em_suspense,
  mascarado AS ranking_mascarado,
  jogador_id,
  nome,
  apelido,
  CASE WHEN mascarado THEN NULL::integer ELSE jogos_real END AS jogos,
  CASE WHEN mascarado THEN NULL::integer ELSE vitorias_real END AS vitorias,
  CASE WHEN mascarado THEN NULL::integer ELSE jogos_real - vitorias_real END AS derrotas,
  CASE WHEN mascarado THEN NULL::integer ELSE pontos_real END AS pontos,
  CASE WHEN mascarado THEN NULL::integer ELSE cortes_real END AS cortes,
  CASE
    WHEN mascarado THEN NULL::numeric
    WHEN jogos_real > 0 THEN round(100.0 * vitorias_real::numeric / jogos_real::numeric, 2)
    ELSE 0.00
  END AS percentual_vitorias,
  CASE WHEN mascarado THEN NULL::integer ELSE min_partidas_calc END AS min_partidas_necessarias,
  CASE WHEN mascarado THEN NULL::boolean ELSE COALESCE(elegivel_hist, jogos_real >= min_partidas_calc) END AS elegivel_ranking_oficial,
  CASE WHEN mascarado THEN NULL::integer ELSE pontos_camp_real END AS pontos_campeonato,
  CASE WHEN mascarado THEN NULL::integer ELSE posicao_hist END AS posicao,
  data_nascimento,
  jogador_status
FROM base b;

-- 4. Atualiza obter_ranking_campeonato para expor o campo status de cada jogador
CREATE OR REPLACE FUNCTION public.obter_ranking_campeonato(
  p_campeonato_id UUID,
  p_modo TEXT DEFAULT 'oficial'::TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  v_camp    public.vw_campeonatos_publicos%ROWTYPE;
  v_ranking JSONB;
BEGIN
  SELECT * INTO v_camp
  FROM public.vw_campeonatos_publicos
  WHERE id = p_campeonato_id;

  IF v_camp.id IS NULL THEN
    RAISE EXCEPTION 'Campeonato não encontrado.';
  END IF;

  IF v_camp.dados_mascarados THEN
    RETURN jsonb_build_object(
      'campeonato', jsonb_build_object(
        'id', v_camp.id, 'nome', v_camp.nome, 'ano', v_camp.ano,
        'status', v_camp.status, 'data_inicio', v_camp.data_inicio,
        'data_fim', v_camp.data_fim,
        'min_participacao_ranking', v_camp.min_participacao_ranking,
        'minimo_jogos', v_camp.minimo_jogos
      ),
      'em_suspense', TRUE,
      'modo', p_modo,
      'total_partidas', 0,
      'min_partidas_necessarias', 0,
      'is_historic_mode', FALSE,
      'ranking', '[]'::jsonb
    );
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'jogador_id',          r.jogador_id,
      'nome',                r.nome,
      'apelido',             r.apelido,
      'status',              r.jogador_status,
      'data_nascimento',     r.data_nascimento,
      'posicao',             r.posicao,
      'jogos',               r.jogos,
      'vitorias',            r.vitorias,
      'derrotas',            r.derrotas,
      'pontos',              r.pontos,
      'pontos_campeonato',   r.pontos_campeonato,
      'cortes',              r.cortes,
      'percentual_vitorias', r.percentual_vitorias,
      'elegivel_ranking',    r.elegivel_ranking_oficial
    )
    ORDER BY
      r.percentual_vitorias DESC NULLS LAST,
      r.jogos DESC NULLS LAST,
      COALESCE(r.pontos, r.pontos_campeonato, 0) DESC,
      r.pontos_campeonato DESC NULLS LAST,
      r.data_nascimento ASC NULLS LAST,
      r.nome ASC
  ), '[]'::jsonb)
  INTO v_ranking
  FROM public.vw_dashboard_publico_ranking r
  WHERE r.campeonato_id = p_campeonato_id
    AND (p_modo <> 'oficial' OR r.elegivel_ranking_oficial = TRUE);

  RETURN jsonb_build_object(
    'campeonato', jsonb_build_object(
      'id',                       v_camp.id,
      'nome',                     v_camp.nome,
      'ano',                      v_camp.ano,
      'status',                   v_camp.status,
      'data_inicio',              v_camp.data_inicio,
      'data_fim',                 v_camp.data_fim,
      'min_participacao_ranking', v_camp.min_participacao_ranking,
      'minimo_jogos',             v_camp.minimo_jogos
    ),
    'em_suspense',              v_camp.em_suspense,
    'modo',                     p_modo,
    'total_partidas',           COALESCE(v_camp.total_partidas_finalizadas, 0),
    'min_partidas_necessarias', COALESCE(v_camp.min_partidas_necessarias, 0),
    'is_historic_mode',         COALESCE(v_camp.is_historic_mode, FALSE),
    'ranking',                  v_ranking
  );
END;
$$;

