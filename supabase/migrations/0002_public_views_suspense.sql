-- ============================================================================
-- CANASTRA WEB - MIGRATION 0002: VIEWS PÚBLICAS COM MASCARAMENTO SERVER-SIDE
-- ============================================================================
-- Ambas as views usam security_invoker = true (Postgres 15+), garantindo que
-- respeitem integralmente as políticas RLS do usuário chamador E mascarando
-- todos os números (NULL) no servidor quando o Modo Suspense estiver ativo.

CREATE OR REPLACE VIEW public.vw_campeonatos_publicos
WITH (security_invoker = true)
AS
WITH partidas_resumo AS (
  SELECT
    p.campeonato_id,
    COUNT(*) FILTER (WHERE p.status = 'FINALIZADA')::INTEGER   AS total_finalizadas,
    COUNT(*) FILTER (WHERE p.status = 'EM_ANDAMENTO')::INTEGER AS total_ao_vivo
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
  (public.campeonato_em_suspense(c.id) AND NOT public.is_admin()) AS dados_mascarados,
  COALESCE(pr.total_ao_vivo, 0) AS partidas_ao_vivo,
  CASE
    WHEN public.campeonato_em_suspense(c.id) AND NOT public.is_admin() THEN NULL
    ELSE COALESCE(pr.total_finalizadas, 0)
  END AS total_partidas_finalizadas,
  CASE
    WHEN public.campeonato_em_suspense(c.id) AND NOT public.is_admin() THEN NULL
    WHEN COALESCE(pr.total_finalizadas, 0) > 0 AND c.modo_elegibilidade = 'PERCENTUAL'
      THEN CEIL((COALESCE(pr.total_finalizadas, 0) * c.min_participacao_ranking)::numeric / 100.0)::INTEGER
    ELSE c.min_participacao_ranking
  END AS min_partidas_necessarias,
  CASE
    WHEN public.campeonato_em_suspense(c.id) AND NOT public.is_admin() THEN NULL
    ELSE NOT (COALESCE(pr.total_finalizadas, 0) > 0 AND c.modo_elegibilidade = 'PERCENTUAL')
  END AS is_historic_mode
FROM public.campeonatos c
LEFT JOIN partidas_resumo pr ON pr.campeonato_id = c.id;

CREATE OR REPLACE VIEW public.vw_dashboard_publico_ranking
WITH (security_invoker = true)
AS
WITH partidas_por_camp AS (
  SELECT
    p.campeonato_id,
    COUNT(*)::INTEGER AS total_partidas_finalizadas
  FROM public.partidas p
  WHERE p.status = 'FINALIZADA'
  GROUP BY p.campeonato_id
),
stats_partidas AS (
  SELECT
    p.campeonato_id,
    tj.jogador_id,
    COUNT(DISTINCT p.id)::INTEGER AS jogos,
    COUNT(DISTINCT p.id) FILTER (WHERE p.time_vencedor_numero = tp.numero_time)::INTEGER AS vitorias,
    COALESCE(SUM(tp.total_pontos), 0)::INTEGER AS pontos
  FROM public.partidas p
  JOIN public.times_partida tp ON tp.partida_id = p.id
  JOIN public.time_jogadores tj ON tj.time_partida_id = tp.id
  WHERE p.status = 'FINALIZADA'
  GROUP BY p.campeonato_id, tj.jogador_id
),
cortes_partidas AS (
  SELECT
    p.campeonato_id,
    r.corte_jogador_id AS jogador_id,
    COUNT(*)::INTEGER AS cortes
  FROM public.rodadas r
  JOIN public.partidas p ON p.id = r.partida_id
  WHERE p.status = 'FINALIZADA'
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
    (public.campeonato_em_suspense(c.id) AND NOT public.is_admin()) AS mascarado,
    COALESCE(pc.total_partidas_finalizadas, 0) AS total_partidas_finalizadas,
    CASE
      WHEN COALESCE(pc.total_partidas_finalizadas, 0) > 0 AND c.modo_elegibilidade = 'PERCENTUAL'
        THEN CEIL((COALESCE(pc.total_partidas_finalizadas, 0) * c.min_participacao_ranking)::numeric / 100.0)::INTEGER
      ELSE c.min_participacao_ranking
    END AS min_partidas_calc,
    j.id AS jogador_id,
    j.nome,
    j.apelido,
    (COALESCE(sp.jogos, 0) + COALESCE(eh.jogos, 0))::INTEGER AS jogos_real,
    (COALESCE(sp.vitorias, 0) + COALESCE(eh.vitorias, 0))::INTEGER AS vitorias_real,
    (COALESCE(sp.pontos, 0) + COALESCE(eh.pontos, 0))::INTEGER AS pontos_real,
    (COALESCE(cp.cortes, 0) + COALESCE(eh.cortes, 0))::INTEGER AS cortes_real
  FROM public.campeonatos c
  JOIN public.campeonato_jogadores cj ON cj.campeonato_id = c.id
  JOIN public.jogadores j ON j.id = cj.jogador_id
  LEFT JOIN partidas_por_camp pc ON pc.campeonato_id = c.id
  LEFT JOIN stats_partidas sp ON sp.campeonato_id = c.id AND sp.jogador_id = j.id
  LEFT JOIN cortes_partidas cp ON cp.campeonato_id = c.id AND cp.jogador_id = j.id
  LEFT JOIN public.estatisticas_historicas eh ON eh.campeonato_id = c.id AND eh.jogador_id = j.id
)
SELECT
  b.campeonato_id,
  b.campeonato_nome,
  b.campeonato_status,
  b.em_suspense,
  b.mascarado AS ranking_mascarado,
  b.jogador_id,
  b.nome,
  b.apelido,
  CASE WHEN b.mascarado THEN NULL ELSE b.jogos_real END AS jogos,
  CASE WHEN b.mascarado THEN NULL ELSE b.vitorias_real END AS vitorias,
  CASE WHEN b.mascarado THEN NULL ELSE (b.jogos_real - b.vitorias_real) END AS derrotas,
  CASE WHEN b.mascarado THEN NULL ELSE b.pontos_real END AS pontos,
  CASE WHEN b.mascarado THEN NULL ELSE b.cortes_real END AS cortes,
  CASE
    WHEN b.mascarado THEN NULL
    WHEN b.jogos_real > 0 THEN ROUND((100.0 * b.vitorias_real / b.jogos_real)::numeric, 2)
    ELSE 0.00
  END AS percentual_vitorias,
  CASE WHEN b.mascarado THEN NULL ELSE b.min_partidas_calc END AS min_partidas_necessarias,
  CASE WHEN b.mascarado THEN NULL ELSE (b.jogos_real >= b.min_partidas_calc) END AS elegivel_ranking_oficial
FROM base b;

GRANT SELECT ON public.vw_campeonatos_publicos TO anon, authenticated;
GRANT SELECT ON public.vw_dashboard_publico_ranking TO anon, authenticated;

