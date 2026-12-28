-- =============================================================================
-- Migration 0011: Elegibilidade percentual truncada/arredondada para baixo (FLOOR)
-- =============================================================================
-- Exemplo: 127 partidas * 20% = 25,4 -> FLOOR = 25 jogos mínimos.
-- Quando min_participacao_ranking > 0, mantém mínimo de 1 jogo em edições recém-iniciadas.

-- 1. Atualiza vw_campeonatos_publicos
CREATE OR REPLACE VIEW public.vw_campeonatos_publicos
WITH (security_invoker = true) AS
WITH partidas_resumo AS (
  SELECT
    p.campeonato_id,
    count(*) FILTER (WHERE p.status = 'FINALIZADA'::text)::integer AS total_finalizadas,
    count(*) FILTER (WHERE p.status = 'EM_ANDAMENTO'::text)::integer AS total_ao_vivo
  FROM public.partidas p
  GROUP BY p.campeonato_id
)
SELECT
  c.id,
  c.nome,
  c.ano,
  c.data_inicio,
  c.data_fim,
  c.status,
  c.min_participacao_ranking,
  c.modo_elegibilidade,
  c.suspense_mode,
  c.suspense_mode_data_agendada,
  c.origem,
  c.criado_em,
  public.campeonato_em_suspense(c.id) AS em_suspense,
  public.campeonato_em_suspense(c.id) AND NOT public.pode_ver_campeonato_admin(c.id) AS dados_mascarados,
  COALESCE(pr.total_ao_vivo, 0) AS partidas_ao_vivo,
  CASE
    WHEN public.campeonato_em_suspense(c.id) AND NOT public.pode_ver_campeonato_admin(c.id) THEN NULL::integer
    ELSE COALESCE(pr.total_finalizadas, 0)
  END AS total_partidas_finalizadas,
  CASE
    WHEN public.campeonato_em_suspense(c.id) AND NOT public.pode_ver_campeonato_admin(c.id) THEN NULL::integer
    WHEN c.minimo_jogos IS NOT NULL THEN c.minimo_jogos
    WHEN COALESCE(pr.total_finalizadas, 0) > 0 AND c.modo_elegibilidade = 'PERCENTUAL'::text THEN
      CASE
        WHEN c.min_participacao_ranking > 0
          THEN GREATEST(1, floor((COALESCE(pr.total_finalizadas, 0) * c.min_participacao_ranking)::numeric / 100.0)::integer)
        ELSE 0
      END
    ELSE c.min_participacao_ranking
  END AS min_partidas_necessarias,
  CASE
    WHEN public.campeonato_em_suspense(c.id) AND NOT public.pode_ver_campeonato_admin(c.id) THEN NULL::boolean
    WHEN c.minimo_jogos IS NOT NULL THEN true
    ELSE NOT (COALESCE(pr.total_finalizadas, 0) > 0 AND c.modo_elegibilidade = 'PERCENTUAL'::text)
  END AS is_historic_mode,
  c.minimo_jogos
FROM public.campeonatos c
LEFT JOIN partidas_resumo pr ON pr.campeonato_id = c.id;

-- 2. Atualiza vw_dashboard_publico_ranking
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
      WHEN COALESCE(pc.total_partidas_finalizadas, 0) > 0 AND c.modo_elegibilidade = 'PERCENTUAL'::text THEN
        CASE
          WHEN c.min_participacao_ranking > 0
            THEN GREATEST(1, floor((COALESCE(pc.total_partidas_finalizadas, 0) * c.min_participacao_ranking)::numeric / 100.0)::integer)
          ELSE 0
        END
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

-- 3. Atualiza fn_computar_pontuacao_fim_campeonato (FLOOR + exclui jogadores INATIVOS)
CREATE OR REPLACE FUNCTION public.fn_computar_pontuacao_fim_campeonato()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tabela_pts JSONB;
  v_total_part INTEGER;
  v_min_part   INTEGER;
  v_pos        INTEGER := 0;
  v_rec        RECORD;
  v_pts        INTEGER;
BEGIN
  IF OLD.status = 'ATIVO' AND NEW.status = 'FINALIZADO' AND NEW.origem = 'SISTEMA' THEN
    SELECT COALESCE(
      NEW.pontuacao_fim_campeonato,
      (SELECT pontuacao_fim_campeonato FROM public.configuracoes_partida WHERE id = 1),
      '[20, 15, 12, 10, 8, 7, 6, 5, 4, 3, 2, 1]'::jsonb
    ) INTO v_tabela_pts;

    SELECT COUNT(*)::INTEGER INTO v_total_part
    FROM public.partidas
    WHERE campeonato_id = NEW.id AND status = 'FINALIZADA';

    IF v_total_part = 0 THEN
      RETURN NEW;
    END IF;

    v_min_part := CASE
      WHEN NEW.minimo_jogos IS NOT NULL THEN NEW.minimo_jogos
      WHEN NEW.modo_elegibilidade = 'PERCENTUAL' THEN
        CASE
          WHEN NEW.min_participacao_ranking > 0
            THEN GREATEST(1, FLOOR((v_total_part * NEW.min_participacao_ranking)::NUMERIC / 100.0)::INTEGER)
          ELSE 0
        END
      ELSE NEW.min_participacao_ranking
    END;

    FOR v_rec IN
      WITH sp AS (
        SELECT
          tj.jogador_id,
          COUNT(DISTINCT p.id)::INTEGER AS jogos,
          COUNT(DISTINCT p.id) FILTER (WHERE p.time_vencedor_numero = tp.numero_time)::INTEGER AS vitorias,
          COALESCE(SUM(tp.total_pontos), 0)::INTEGER AS pontos
        FROM public.partidas p
        JOIN public.times_partida tp ON tp.partida_id = p.id
        JOIN public.time_jogadores tj ON tj.time_partida_id = tp.id
        WHERE p.campeonato_id = NEW.id AND p.status = 'FINALIZADA'
        GROUP BY tj.jogador_id
      )
      SELECT
        sp.jogador_id,
        sp.jogos,
        sp.vitorias,
        sp.pontos,
        (sp.jogos >= v_min_part) AS elegivel
      FROM sp
      JOIN public.jogadores j ON j.id = sp.jogador_id
      WHERE j.status <> 'INATIVO'
      ORDER BY
        (sp.jogos >= v_min_part) DESC,
        CASE WHEN sp.jogos > 0 THEN ROUND(100.0 * sp.vitorias / sp.jogos, 2) ELSE 0 END DESC,
        sp.jogos DESC,
        sp.pontos DESC,
        j.data_nascimento ASC NULLS LAST,
        j.nome ASC
    LOOP
      v_pos := v_pos + 1;
      IF v_rec.elegivel AND v_pos <= jsonb_array_length(v_tabela_pts) THEN
        v_pts := COALESCE((v_tabela_pts->>(v_pos - 1))::INTEGER, 0);
      ELSE
        v_pts := 0;
      END IF;

      INSERT INTO public.estatisticas_historicas (
        campeonato_id, jogador_id, jogos, vitorias, pontos, cortes,
        posicao, pontos_campeonato, elegivel_ranking
      )
      VALUES (
        NEW.id, v_rec.jogador_id, 0, 0, NULL, 0,
        v_pos, v_pts, v_rec.elegivel
      )
      ON CONFLICT (campeonato_id, jogador_id) DO UPDATE SET
        posicao           = EXCLUDED.posicao,
        pontos_campeonato = EXCLUDED.pontos_campeonato,
        elegivel_ranking  = EXCLUDED.elegivel_ranking;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;

