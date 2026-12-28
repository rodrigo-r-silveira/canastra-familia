-- =============================================================================
-- Migration 0008: Monitoramento de Armazenamento do Banco (Supabase Free Tier)
-- =============================================================================
-- Retorna o consumo total do cluster PostgreSQL (SUM(pg_database_size(datname)),
-- alinhado exatamente à métrica "Database" do painel do Supabase vs limite de
-- 500 MB = 524288000 bytes) + detalhamento por tabela do schema public.

CREATE OR REPLACE FUNCTION public.get_database_storage_stats()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_total_bytes      BIGINT;
  v_current_db_bytes BIGINT;
  v_templates_bytes  BIGINT;
  v_limit_bytes      CONSTANT BIGINT := 524288000; -- 500 MB exatos (500 * 1024 * 1024)
  v_tables           JSONB := '[]'::JSONB;
  v_rec              RECORD;
  v_row_count        BIGINT;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Autenticação obrigatória para consultar o uso do banco.';
  END IF;

  IF NOT public.is_admin_geral() THEN
    RAISE EXCEPTION 'Apenas o Administrador Geral pode consultar o uso de armazenamento.';
  END IF;

  -- Alinhado ao painel oficial do Supabase (postgres + template0 + template1)
  SELECT COALESCE(SUM(pg_database_size(datname)), 0)::BIGINT
    INTO v_total_bytes
    FROM pg_database;

  SELECT pg_database_size(current_database()) INTO v_current_db_bytes;
  v_templates_bytes := GREATEST(0, v_total_bytes - v_current_db_bytes);

  FOR v_rec IN
    SELECT
      c.oid,
      c.relname AS table_name,
      pg_total_relation_size(c.oid) AS total_bytes,
      pg_relation_size(c.oid) AS data_bytes,
      GREATEST(0, pg_table_size(c.oid) - pg_relation_size(c.oid)) AS toast_bytes,
      pg_indexes_size(c.oid) AS index_bytes
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind = 'r'
    ORDER BY pg_total_relation_size(c.oid) DESC, c.relname ASC
  LOOP
    EXECUTE format('SELECT count(*)::BIGINT FROM public.%I', v_rec.table_name)
      INTO v_row_count;

    v_tables := v_tables || jsonb_build_object(
      'table_name',  v_rec.table_name,
      'row_count',   v_row_count,
      'total_bytes', v_rec.total_bytes,
      'data_bytes',  v_rec.data_bytes,
      'toast_bytes', v_rec.toast_bytes,
      'index_bytes', v_rec.index_bytes
    );
  END LOOP;

  RETURN jsonb_build_object(
    'total_bytes',      v_total_bytes,
    'current_db_bytes', v_current_db_bytes,
    'templates_bytes',  v_templates_bytes,
    'limit_bytes',      v_limit_bytes,
    'collected_at',     NOW(),
    'tables',           v_tables
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_database_storage_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_database_storage_stats() TO authenticated;
