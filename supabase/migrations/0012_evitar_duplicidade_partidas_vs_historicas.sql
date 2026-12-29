-- =============================================================================
-- Migration 0012: Evita duplicidade entre partidas detalhadas e estatísticas históricas
-- =============================================================================
-- Regra em vw_dashboard_publico_ranking:
-- - Quando um campeonato possui partidas finalizadas em `partidas` (> 0):
--   * jogos, vitorias e pontos de cartas vêm EXCLUSIVAMENTE de `partidas` (nunca somam com `estatisticas_historicas`);
--   * cortes vêm EXCLUSIVAMENTE de `rodadas` se o campeonato tiver cortes registrados nas partidas,
--     ou preservam `estatisticas_historicas.cortes` como fallback caso as partidas importadas não tragam cortes;
--   * pontos_campeonato, posicao e elegivel_ranking continuam preservados de `estatisticas_historicas`.
-- - Quando o campeonato NÃO possui partidas em `partidas` (2005-2023):
--   * usa `estatisticas_historicas` integralmente como antes.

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
cortes_totais_camp AS (
  SELECT
    campeonato_id,
    COALESCE(sum(cortes), 0)::integer AS total_cortes_partidas
  FROM cortes_partidas
  GROUP BY campeonato_id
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
    CASE
      WHEN COALESCE(pc.total_partidas_finalizadas, 0) > 0 THEN COALESCE(sp.jogos, 0)
      ELSE COALESCE(eh.jogos, 0)
    END AS jogos_real,
    CASE
      WHEN COALESCE(pc.total_partidas_finalizadas, 0) > 0 THEN COALESCE(sp.vitorias, 0)
      ELSE COALESCE(eh.vitorias, 0)
    END AS vitorias_real,
    CASE
      WHEN COALESCE(pc.total_partidas_finalizadas, 0) > 0 THEN sp.pontos
      ELSE eh.pontos
    END AS pontos_real,
    CASE
      WHEN COALESCE(pc.total_partidas_finalizadas, 0) > 0 AND COALESCE(ctc.total_cortes_partidas, 0) > 0
        THEN COALESCE(cp.cortes, 0)
      WHEN COALESCE(pc.total_partidas_finalizadas, 0) > 0
        THEN COALESCE(eh.cortes, 0)
      ELSE COALESCE(eh.cortes, 0)
    END AS cortes_real
  FROM public.campeonatos c
  JOIN public.campeonato_jogadores cj ON cj.campeonato_id = c.id
  JOIN public.jogadores j ON j.id = cj.jogador_id
  LEFT JOIN partidas_por_camp pc ON pc.campeonato_id = c.id
  LEFT JOIN stats_partidas sp ON sp.campeonato_id = c.id AND sp.jogador_id = j.id
  LEFT JOIN cortes_partidas cp ON cp.campeonato_id = c.id AND cp.jogador_id = j.id
  LEFT JOIN cortes_totais_camp ctc ON ctc.campeonato_id = c.id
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

