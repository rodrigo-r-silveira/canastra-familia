-- ============================================================================
-- CANASTRA WEB - MIGRATION 0003: HARDENING DE RLS E PRIVILÉGIOS DE FUNÇÕES
-- ============================================================================

DROP POLICY IF EXISTS "campeonatos_admin_write" ON public.campeonatos;
CREATE POLICY "campeonatos_admin_insert" ON public.campeonatos FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "campeonatos_admin_update" ON public.campeonatos FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "campeonatos_admin_delete" ON public.campeonatos FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "jogadores_admin_write" ON public.jogadores;
CREATE POLICY "jogadores_admin_insert" ON public.jogadores FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "jogadores_admin_update" ON public.jogadores FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "jogadores_admin_delete" ON public.jogadores FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "campeonato_jogadores_admin_write" ON public.campeonato_jogadores;
CREATE POLICY "campeonato_jogadores_admin_insert" ON public.campeonato_jogadores FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "campeonato_jogadores_admin_update" ON public.campeonato_jogadores FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "campeonato_jogadores_admin_delete" ON public.campeonato_jogadores FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "estatisticas_hist_admin_write" ON public.estatisticas_historicas;
CREATE POLICY "estatisticas_hist_admin_insert" ON public.estatisticas_historicas FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "estatisticas_hist_admin_update" ON public.estatisticas_historicas FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "estatisticas_hist_admin_delete" ON public.estatisticas_historicas FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "partidas_admin_write" ON public.partidas;
CREATE POLICY "partidas_admin_insert" ON public.partidas FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "partidas_admin_update" ON public.partidas FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "partidas_admin_delete" ON public.partidas FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "times_partida_admin_write" ON public.times_partida;
CREATE POLICY "times_partida_admin_insert" ON public.times_partida FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "times_partida_admin_update" ON public.times_partida FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "times_partida_admin_delete" ON public.times_partida FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "time_jogadores_admin_write" ON public.time_jogadores;
CREATE POLICY "time_jogadores_admin_insert" ON public.time_jogadores FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "time_jogadores_admin_update" ON public.time_jogadores FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "time_jogadores_admin_delete" ON public.time_jogadores FOR DELETE TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "rodadas_admin_write" ON public.rodadas;
CREATE POLICY "rodadas_admin_insert" ON public.rodadas FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY "rodadas_admin_update" ON public.rodadas FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "rodadas_admin_delete" ON public.rodadas FOR DELETE TO authenticated USING (public.is_admin());

REVOKE EXECUTE ON FUNCTION public.importar_historico(TEXT, TEXT, TEXT, JSONB) FROM anon;
REVOKE EXECUTE ON FUNCTION public.verificar_acesso_marcador(UUID, TEXT) FROM PUBLIC, anon, authenticated;

ALTER FUNCTION public.campeonato_em_suspense(UUID) SECURITY INVOKER;
ALTER FUNCTION public.obter_ranking_campeonato(UUID, TEXT) SECURITY INVOKER;
ALTER FUNCTION public.obter_ranking_historico_geral(INTEGER) SECURITY INVOKER;

