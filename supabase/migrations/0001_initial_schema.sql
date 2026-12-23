-- ============================================================================
-- CANASTRA WEB - MIGRATION 0001: SCHEMA, RLS, REALTIME E RPCs (SUPABASE)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- ============================================================================
-- 1. TABELAS PRINCIPAIS
-- ============================================================================

CREATE TABLE public.admins (
  user_id   UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nome      TEXT,
  email     TEXT NOT NULL UNIQUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.campeonatos (
  id                           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome                         TEXT NOT NULL CHECK (char_length(trim(nome)) > 0),
  ano                          INTEGER CHECK (ano IS NULL OR ano BETWEEN 1990 AND 2100),
  admin_id                     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  data_inicio                  DATE,
  data_fim                     DATE,
  status                       TEXT NOT NULL DEFAULT 'ATIVO'
                                 CHECK (status IN ('ATIVO', 'FINALIZADO')),
  min_participacao_ranking     INTEGER NOT NULL DEFAULT 25
                                 CHECK (min_participacao_ranking >= 0),
  modo_elegibilidade           TEXT NOT NULL DEFAULT 'PERCENTUAL'
                                 CHECK (modo_elegibilidade IN ('PERCENTUAL', 'ABSOLUTO')),
  suspense_mode                BOOLEAN NOT NULL DEFAULT FALSE,
  suspense_mode_data_agendada  DATE,
  origem                       TEXT NOT NULL DEFAULT 'SISTEMA'
                                 CHECK (origem IN ('SISTEMA', 'IMPORTADO')),
  criado_em                    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_campeonatos_status ON public.campeonatos (status, criado_em DESC);
CREATE INDEX idx_campeonatos_admin  ON public.campeonatos (admin_id);

CREATE TABLE public.jogadores (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nome             TEXT NOT NULL CHECK (char_length(trim(nome)) > 0),
  apelido          TEXT,
  nome_normalizado TEXT GENERATED ALWAYS AS (lower(trim(nome))) STORED,
  ativo            BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_jogadores_nome_normalizado UNIQUE (nome_normalizado)
);

CREATE INDEX idx_jogadores_nome ON public.jogadores (nome);

CREATE TABLE public.campeonato_jogadores (
  campeonato_id UUID NOT NULL REFERENCES public.campeonatos(id) ON DELETE CASCADE,
  jogador_id    UUID NOT NULL REFERENCES public.jogadores(id) ON DELETE RESTRICT,
  ativo         BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (campeonato_id, jogador_id)
);

CREATE INDEX idx_camp_jogadores_jogador ON public.campeonato_jogadores (jogador_id);

CREATE TABLE public.importacoes_historico (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  formato      TEXT NOT NULL CHECK (formato IN ('CSV', 'JSON')),
  tipo_dados   TEXT NOT NULL CHECK (tipo_dados IN ('RANKING_CONSOLIDADO', 'PARTIDAS_DETALHADAS')),
  nome_arquivo TEXT NOT NULL,
  resumo       JSONB NOT NULL DEFAULT '{}'::jsonb,
  criado_em    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_importacoes_admin ON public.importacoes_historico (admin_id);

CREATE TABLE public.estatisticas_historicas (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campeonato_id      UUID NOT NULL REFERENCES public.campeonatos(id) ON DELETE CASCADE,
  jogador_id         UUID NOT NULL REFERENCES public.jogadores(id) ON DELETE RESTRICT,
  jogos              INTEGER NOT NULL DEFAULT 0 CHECK (jogos >= 0),
  vitorias           INTEGER NOT NULL DEFAULT 0 CHECK (vitorias >= 0 AND vitorias <= jogos),
  pontos             INTEGER NOT NULL DEFAULT 0,
  cortes             INTEGER NOT NULL DEFAULT 0 CHECK (cortes >= 0),
  importacao_lote_id UUID REFERENCES public.importacoes_historico(id) ON DELETE SET NULL,
  criado_em          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_estatisticas_hist_camp_jogador UNIQUE (campeonato_id, jogador_id)
);

CREATE INDEX idx_estatisticas_hist_camp    ON public.estatisticas_historicas (campeonato_id);
CREATE INDEX idx_estatisticas_hist_jogador ON public.estatisticas_historicas (jogador_id);
CREATE INDEX idx_estatisticas_hist_lote    ON public.estatisticas_historicas (importacao_lote_id);

CREATE TABLE public.partidas (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campeonato_id        UUID NOT NULL REFERENCES public.campeonatos(id) ON DELETE CASCADE,
  status               TEXT NOT NULL DEFAULT 'EM_ANDAMENTO'
                         CHECK (status IN ('EM_ANDAMENTO', 'FINALIZADA', 'CANCELADA')),
  time_vencedor_numero SMALLINT CHECK (time_vencedor_numero IN (1, 2)),
  vitoria_antecipada   BOOLEAN NOT NULL DEFAULT FALSE,
  data_partida         DATE NOT NULL DEFAULT CURRENT_DATE,
  iniciada_em          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finalizada_em        TIMESTAMPTZ,
  atualizada_em        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  view_key             TEXT NOT NULL UNIQUE,
  marker_version       INTEGER NOT NULL DEFAULT 1,
  origem               TEXT NOT NULL DEFAULT 'SISTEMA'
                         CHECK (origem IN ('SISTEMA', 'IMPORTADO')),
  importacao_lote_id   UUID REFERENCES public.importacoes_historico(id) ON DELETE SET NULL
);

CREATE INDEX idx_partidas_campeonato_status ON public.partidas (campeonato_id, status);
CREATE INDEX idx_partidas_lote              ON public.partidas (importacao_lote_id);

CREATE TABLE public.partida_chaves (
  partida_id         UUID PRIMARY KEY REFERENCES public.partidas(id) ON DELETE CASCADE,
  marker_key_hash    TEXT NOT NULL,
  transfer_key_hash  TEXT NOT NULL,
  rotacionada_em     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.times_partida (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partida_id   UUID NOT NULL REFERENCES public.partidas(id) ON DELETE CASCADE,
  numero_time  SMALLINT NOT NULL CHECK (numero_time IN (1, 2)),
  nome         TEXT NOT NULL CHECK (char_length(trim(nome)) > 0),
  total_pontos INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT uq_times_partida_numero UNIQUE (partida_id, numero_time)
);

CREATE INDEX idx_times_partida_partida ON public.times_partida (partida_id);

CREATE TABLE public.time_jogadores (
  time_partida_id UUID NOT NULL REFERENCES public.times_partida(id) ON DELETE CASCADE,
  partida_id      UUID NOT NULL REFERENCES public.partidas(id) ON DELETE CASCADE,
  jogador_id      UUID NOT NULL REFERENCES public.jogadores(id) ON DELETE RESTRICT,
  PRIMARY KEY (time_partida_id, jogador_id),
  CONSTRAINT uq_time_jogadores_partida_unico UNIQUE (partida_id, jogador_id)
);

CREATE INDEX idx_time_jogadores_partida ON public.time_jogadores (partida_id);
CREATE INDEX idx_time_jogadores_jogador ON public.time_jogadores (jogador_id);

CREATE TABLE public.rodadas (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partida_id        UUID NOT NULL REFERENCES public.partidas(id) ON DELETE CASCADE,
  time_partida_id   UUID NOT NULL REFERENCES public.times_partida(id) ON DELETE CASCADE,
  numero_rodada     INTEGER NOT NULL CHECK (numero_rodada >= 1),
  pontos_canastra   INTEGER NOT NULL DEFAULT 0,
  pontos_cartas     INTEGER NOT NULL DEFAULT 0,
  pontos_corte      INTEGER NOT NULL DEFAULT 0 CHECK (pontos_corte IN (0, 300)),
  corte_jogador_id  UUID REFERENCES public.jogadores(id) ON DELETE SET NULL,
  pontuacao_lancada BOOLEAN NOT NULL DEFAULT FALSE,
  total_rodada      INTEGER GENERATED ALWAYS AS (pontos_canastra + pontos_cartas + pontos_corte) STORED,
  criada_em         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizada_em     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_rodadas_time_numero UNIQUE (time_partida_id, numero_rodada)
);

CREATE UNIQUE INDEX idx_rodadas_corte_unico_por_rodada
  ON public.rodadas (partida_id, numero_rodada)
  WHERE pontos_corte > 0;

CREATE INDEX idx_rodadas_partida       ON public.rodadas (partida_id, numero_rodada);
CREATE INDEX idx_rodadas_corte_jogador ON public.rodadas (corte_jogador_id) WHERE corte_jogador_id IS NOT NULL;

-- ============================================================================
-- 2. FUNÇÕES AUXILIARES
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL
     AND EXISTS (SELECT 1 FROM public.admins a WHERE a.user_id = (SELECT auth.uid()));
$$;

CREATE OR REPLACE FUNCTION public.campeonato_em_suspense(p_campeonato_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((
    SELECT c.suspense_mode
        OR (c.suspense_mode_data_agendada IS NOT NULL AND CURRENT_DATE >= c.suspense_mode_data_agendada)
    FROM public.campeonatos c
    WHERE c.id = p_campeonato_id
  ), FALSE);
$$;

CREATE OR REPLACE FUNCTION public.sha256_hex(p_valor TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = public, extensions
AS $$
  SELECT encode(extensions.digest(convert_to(p_valor, 'UTF8'), 'sha256'), 'hex');
$$;

CREATE OR REPLACE FUNCTION public.gerar_token_hex(p_bytes INTEGER DEFAULT 16)
RETURNS TEXT
LANGUAGE sql
VOLATILE
SET search_path = public, extensions
AS $$
  SELECT encode(extensions.gen_random_bytes(p_bytes), 'hex');
$$;

CREATE OR REPLACE FUNCTION public.gerar_codigo_transferencia()
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
SET search_path = public, extensions
AS $$
DECLARE
  v_alfabeto CONSTANT TEXT := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  v_bytes    BYTEA := extensions.gen_random_bytes(12);
  v_codigo   TEXT := '';
  v_idx      INTEGER;
  i          INTEGER;
BEGIN
  FOR i IN 0..11 LOOP
    IF i IN (4, 8) THEN
      v_codigo := v_codigo || '-';
    END IF;
    v_idx := (get_byte(v_bytes, i) % length(v_alfabeto)) + 1;
    v_codigo := v_codigo || substr(v_alfabeto, v_idx, 1);
  END LOOP;
  RETURN v_codigo;
END;
$$;

CREATE OR REPLACE FUNCTION public.verificar_acesso_marcador(
  p_partida_id UUID,
  p_marker_key TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_hash_salvo TEXT;
BEGIN
  IF public.is_admin() THEN
    RETURN TRUE;
  END IF;

  IF p_marker_key IS NULL OR trim(p_marker_key) = '' THEN
    RETURN FALSE;
  END IF;

  SELECT pc.marker_key_hash
    INTO v_hash_salvo
  FROM public.partida_chaves pc
  WHERE pc.partida_id = p_partida_id;

  IF v_hash_salvo IS NULL THEN
    RETURN FALSE;
  END IF;

  RETURN v_hash_salvo = public.sha256_hex(trim(p_marker_key));
END;
$$;

CREATE OR REPLACE FUNCTION public.set_atualizado_em()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.atualizado_em := NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_campeonatos_atualizado_em
  BEFORE UPDATE ON public.campeonatos
  FOR EACH ROW EXECUTE FUNCTION public.set_atualizado_em();

-- ============================================================================
-- 3. GRANTS E ROW LEVEL SECURITY (RLS)
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT ON public.campeonatos, public.jogadores, public.campeonato_jogadores,
  public.estatisticas_historicas, public.partidas, public.times_partida,
  public.time_jogadores, public.rodadas TO anon, authenticated;

GRANT SELECT ON public.admins TO authenticated;

GRANT INSERT, UPDATE, DELETE ON public.campeonatos, public.jogadores,
  public.campeonato_jogadores, public.estatisticas_historicas,
  public.importacoes_historico, public.partidas, public.times_partida,
  public.time_jogadores, public.rodadas TO authenticated;

GRANT SELECT ON public.importacoes_historico TO authenticated;

REVOKE INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON public.partida_chaves FROM anon, authenticated;
REVOKE ALL ON public.importacoes_historico FROM anon;
REVOKE ALL ON public.admins FROM anon;

ALTER TABLE public.admins                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campeonatos             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jogadores               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campeonato_jogadores    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.importacoes_historico   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.estatisticas_historicas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partidas                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partida_chaves          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.times_partida           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.time_jogadores          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rodadas                 ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admins_select_self"
  ON public.admins FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "campeonatos_select_public"
  ON public.campeonatos FOR SELECT TO anon, authenticated
  USING (TRUE);

CREATE POLICY "campeonatos_admin_write"
  ON public.campeonatos FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "jogadores_select_public"
  ON public.jogadores FOR SELECT TO anon, authenticated
  USING (TRUE);

CREATE POLICY "jogadores_admin_write"
  ON public.jogadores FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "campeonato_jogadores_select_public"
  ON public.campeonato_jogadores FOR SELECT TO anon, authenticated
  USING (TRUE);

CREATE POLICY "campeonato_jogadores_admin_write"
  ON public.campeonato_jogadores FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "importacoes_admin_all"
  ON public.importacoes_historico FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "estatisticas_hist_select_respeita_suspense"
  ON public.estatisticas_historicas FOR SELECT TO anon, authenticated
  USING (
    public.is_admin()
    OR NOT public.campeonato_em_suspense(campeonato_id)
  );

CREATE POLICY "estatisticas_hist_admin_write"
  ON public.estatisticas_historicas FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "partidas_select_respeita_suspense"
  ON public.partidas FOR SELECT TO anon, authenticated
  USING (
    public.is_admin()
    OR NOT public.campeonato_em_suspense(campeonato_id)
    OR status = 'EM_ANDAMENTO'
    OR (status = 'FINALIZADA' AND finalizada_em >= NOW() - INTERVAL '10 minutes')
  );

CREATE POLICY "partidas_admin_write"
  ON public.partidas FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "times_partida_select_via_partida"
  ON public.times_partida FOR SELECT TO anon, authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.partidas p
      WHERE p.id = times_partida.partida_id
        AND (
          NOT public.campeonato_em_suspense(p.campeonato_id)
          OR p.status = 'EM_ANDAMENTO'
          OR (p.status = 'FINALIZADA' AND p.finalizada_em >= NOW() - INTERVAL '10 minutes')
        )
    )
  );

CREATE POLICY "times_partida_admin_write"
  ON public.times_partida FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "time_jogadores_select_via_partida"
  ON public.time_jogadores FOR SELECT TO anon, authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.partidas p
      WHERE p.id = time_jogadores.partida_id
        AND (
          NOT public.campeonato_em_suspense(p.campeonato_id)
          OR p.status = 'EM_ANDAMENTO'
          OR (p.status = 'FINALIZADA' AND p.finalizada_em >= NOW() - INTERVAL '10 minutes')
        )
    )
  );

CREATE POLICY "time_jogadores_admin_write"
  ON public.time_jogadores FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "rodadas_select_via_partida"
  ON public.rodadas FOR SELECT TO anon, authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.partidas p
      WHERE p.id = rodadas.partida_id
        AND (
          NOT public.campeonato_em_suspense(p.campeonato_id)
          OR p.status = 'EM_ANDAMENTO'
          OR (p.status = 'FINALIZADA' AND p.finalizada_em >= NOW() - INTERVAL '10 minutes')
        )
    )
  );

CREATE POLICY "rodadas_admin_write"
  ON public.rodadas FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ============================================================================
-- 4. REALTIME
-- ============================================================================

ALTER TABLE public.partidas       REPLICA IDENTITY FULL;
ALTER TABLE public.times_partida  REPLICA IDENTITY FULL;
ALTER TABLE public.time_jogadores REPLICA IDENTITY FULL;
ALTER TABLE public.rodadas        REPLICA IDENTITY FULL;

ALTER PUBLICATION supabase_realtime ADD TABLE public.partidas;
ALTER PUBLICATION supabase_realtime ADD TABLE public.times_partida;
ALTER PUBLICATION supabase_realtime ADD TABLE public.time_jogadores;
ALTER PUBLICATION supabase_realtime ADD TABLE public.rodadas;

-- ============================================================================
-- 5. FUNÇÕES RPC (SECURITY DEFINER)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.criar_partida(
  p_campeonato_id   UUID,
  p_time1_jogadores UUID[],
  p_time2_jogadores UUID[],
  p_time1_nome      TEXT DEFAULT 'Equipe 1',
  p_time2_nome      TEXT DEFAULT 'Equipe 2',
  p_data_partida    DATE DEFAULT CURRENT_DATE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_camp_status      TEXT;
  v_total_distintos  INTEGER;
  v_existentes       INTEGER;
  v_partida_id       UUID;
  v_time1_id         UUID;
  v_time2_id         UUID;
  v_view_key         TEXT;
  v_marker_key       TEXT;
  v_transfer_key     TEXT;
BEGIN
  SELECT status INTO v_camp_status
  FROM public.campeonatos
  WHERE id = p_campeonato_id;

  IF v_camp_status IS NULL THEN
    RAISE EXCEPTION 'Campeonato não encontrado.';
  END IF;

  IF v_camp_status <> 'ATIVO' THEN
    RAISE EXCEPTION 'Não é possível iniciar partidas em um campeonato finalizado.';
  END IF;

  IF COALESCE(array_length(p_time1_jogadores, 1), 0) <> 3
     OR COALESCE(array_length(p_time2_jogadores, 1), 0) <> 3 THEN
    RAISE EXCEPTION 'Cada equipe deve ter exatamente 3 jogadores.';
  END IF;

  SELECT COUNT(DISTINCT j_id) INTO v_total_distintos
  FROM unnest(p_time1_jogadores || p_time2_jogadores) AS j_id;

  IF v_total_distintos <> 6 THEN
    RAISE EXCEPTION 'Um jogador não pode estar repetido na mesma equipe ou em ambas as equipes.';
  END IF;

  SELECT COUNT(*) INTO v_existentes
  FROM public.jogadores
  WHERE id = ANY(p_time1_jogadores || p_time2_jogadores);

  IF v_existentes <> 6 THEN
    RAISE EXCEPTION 'Um ou mais jogadores selecionados não existem.';
  END IF;

  INSERT INTO public.campeonato_jogadores (campeonato_id, jogador_id)
  SELECT p_campeonato_id, j_id
  FROM unnest(p_time1_jogadores || p_time2_jogadores) AS j_id
  ON CONFLICT (campeonato_id, jogador_id) DO NOTHING;

  v_view_key     := public.gerar_token_hex(8);
  v_marker_key   := public.gerar_token_hex(24);
  v_transfer_key := public.gerar_codigo_transferencia();

  INSERT INTO public.partidas (campeonato_id, data_partida, view_key)
  VALUES (p_campeonato_id, COALESCE(p_data_partida, CURRENT_DATE), v_view_key)
  RETURNING id INTO v_partida_id;

  INSERT INTO public.partida_chaves (partida_id, marker_key_hash, transfer_key_hash)
  VALUES (
    v_partida_id,
    public.sha256_hex(v_marker_key),
    public.sha256_hex(v_transfer_key)
  );

  INSERT INTO public.times_partida (partida_id, numero_time, nome)
  VALUES (v_partida_id, 1, COALESCE(NULLIF(trim(p_time1_nome), ''), 'Equipe 1'))
  RETURNING id INTO v_time1_id;

  INSERT INTO public.times_partida (partida_id, numero_time, nome)
  VALUES (v_partida_id, 2, COALESCE(NULLIF(trim(p_time2_nome), ''), 'Equipe 2'))
  RETURNING id INTO v_time2_id;

  INSERT INTO public.time_jogadores (time_partida_id, partida_id, jogador_id)
  SELECT v_time1_id, v_partida_id, j_id FROM unnest(p_time1_jogadores) AS j_id;

  INSERT INTO public.time_jogadores (time_partida_id, partida_id, jogador_id)
  SELECT v_time2_id, v_partida_id, j_id FROM unnest(p_time2_jogadores) AS j_id;

  RETURN jsonb_build_object(
    'partida_id',     v_partida_id,
    'view_key',       v_view_key,
    'marker_key',     v_marker_key,
    'transfer_key',   v_transfer_key,
    'marker_version', 1
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.registrar_ou_editar_rodada(
  p_view_key         TEXT,
  p_marker_key       TEXT,
  p_numero_time      SMALLINT,
  p_numero_rodada    INTEGER,
  p_pontos_canastra  INTEGER,
  p_pontos_cartas    INTEGER,
  p_pontos_corte     INTEGER DEFAULT NULL,
  p_corte_jogador_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_partida        public.partidas%ROWTYPE;
  v_time_id        UUID;
  v_outro_time_id  UUID;
  v_total_t1       INTEGER;
  v_total_t2       INTEGER;
  v_max_rodada     INTEGER;
  v_ambos_lancados BOOLEAN;
  v_finalizada     BOOLEAN := FALSE;
  v_vencedor       SMALLINT := NULL;
BEGIN
  IF p_numero_time NOT IN (1, 2) THEN
    RAISE EXCEPTION 'Número de time inválido (use 1 ou 2).';
  END IF;

  IF p_numero_rodada IS NULL OR p_numero_rodada < 1 THEN
    RAISE EXCEPTION 'Número da rodada deve ser >= 1.';
  END IF;

  IF p_pontos_corte IS NOT NULL AND p_pontos_corte NOT IN (0, 300) THEN
    RAISE EXCEPTION 'Pontos de corte devem ser 0 ou 300.';
  END IF;

  SELECT * INTO v_partida
  FROM public.partidas
  WHERE view_key = p_view_key
  FOR UPDATE;

  IF v_partida.id IS NULL THEN
    RAISE EXCEPTION 'Partida não encontrada.';
  END IF;

  IF NOT public.verificar_acesso_marcador(v_partida.id, p_marker_key) THEN
    RAISE EXCEPTION 'Chave de marcador inválida ou expirada.';
  END IF;

  IF v_partida.status <> 'EM_ANDAMENTO' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Esta partida já foi encerrada e não aceita mais alterações.';
  END IF;

  SELECT id INTO v_time_id
  FROM public.times_partida
  WHERE partida_id = v_partida.id AND numero_time = p_numero_time;

  SELECT id INTO v_outro_time_id
  FROM public.times_partida
  WHERE partida_id = v_partida.id AND numero_time <> p_numero_time;

  IF COALESCE(p_pontos_corte, 0) = 300 THEN
    IF EXISTS (
      SELECT 1 FROM public.rodadas
      WHERE partida_id = v_partida.id
        AND numero_rodada = p_numero_rodada
        AND time_partida_id = v_outro_time_id
        AND pontos_corte > 0
    ) THEN
      RAISE EXCEPTION 'O corte (+300 pts) da rodada % já foi registrado para a outra equipe.', p_numero_rodada;
    END IF;
  END IF;

  INSERT INTO public.rodadas (
    partida_id, time_partida_id, numero_rodada,
    pontos_canastra, pontos_cartas, pontos_corte,
    corte_jogador_id, pontuacao_lancada
  )
  VALUES (
    v_partida.id, v_time_id, p_numero_rodada,
    COALESCE(p_pontos_canastra, 0),
    COALESCE(p_pontos_cartas, 0),
    COALESCE(p_pontos_corte, 0),
    CASE WHEN COALESCE(p_pontos_corte, 0) = 300 THEN p_corte_jogador_id ELSE NULL END,
    TRUE
  )
  ON CONFLICT (time_partida_id, numero_rodada) DO UPDATE SET
    pontos_canastra   = EXCLUDED.pontos_canastra,
    pontos_cartas     = EXCLUDED.pontos_cartas,
    pontos_corte      = COALESCE(p_pontos_corte, public.rodadas.pontos_corte),
    corte_jogador_id  = CASE
                          WHEN p_pontos_corte IS NULL THEN public.rodadas.corte_jogador_id
                          WHEN p_pontos_corte = 300 THEN COALESCE(p_corte_jogador_id, public.rodadas.corte_jogador_id)
                          ELSE NULL
                        END,
    pontuacao_lancada = TRUE,
    atualizada_em     = NOW();

  UPDATE public.times_partida tp
  SET total_pontos = COALESCE((
    SELECT SUM(r.total_rodada)
    FROM public.rodadas r
    WHERE r.time_partida_id = tp.id
  ), 0)
  WHERE tp.partida_id = v_partida.id;

  SELECT
    MAX(CASE WHEN numero_time = 1 THEN total_pontos END),
    MAX(CASE WHEN numero_time = 2 THEN total_pontos END)
  INTO v_total_t1, v_total_t2
  FROM public.times_partida
  WHERE partida_id = v_partida.id;

  IF v_partida.status = 'EM_ANDAMENTO' THEN
    SELECT MAX(numero_rodada) INTO v_max_rodada
    FROM public.rodadas
    WHERE partida_id = v_partida.id AND pontuacao_lancada = TRUE;

    SELECT (COUNT(*) = 2) INTO v_ambos_lancados
    FROM public.rodadas
    WHERE partida_id = v_partida.id
      AND numero_rodada = v_max_rodada
      AND pontuacao_lancada = TRUE;

    IF v_ambos_lancados AND (v_total_t1 >= 10000 OR v_total_t2 >= 10000) AND (v_total_t1 <> v_total_t2) THEN
      v_finalizada := TRUE;
      v_vencedor := CASE WHEN v_total_t1 > v_total_t2 THEN 1 ELSE 2 END;

      UPDATE public.partidas
      SET status               = 'FINALIZADA',
          time_vencedor_numero = v_vencedor,
          vitoria_antecipada   = FALSE,
          finalizada_em        = NOW(),
          atualizada_em        = NOW()
      WHERE id = v_partida.id;
    ELSE
      UPDATE public.partidas
      SET atualizada_em = NOW()
      WHERE id = v_partida.id;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'partida_id',           v_partida.id,
    'total_time1',          v_total_t1,
    'total_time2',          v_total_t2,
    'partida_finalizada',   v_finalizada,
    'time_vencedor_numero', v_vencedor,
    'empate_acima_10000',   (v_total_t1 >= 10000 AND v_total_t1 = v_total_t2)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.registrar_corte(
  p_view_key         TEXT,
  p_marker_key       TEXT,
  p_numero_time      SMALLINT,
  p_numero_rodada    INTEGER DEFAULT NULL,
  p_corte_jogador_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_partida     public.partidas%ROWTYPE;
  v_time_id     UUID;
  v_rodada_alvo INTEGER;
  v_total_time  INTEGER;
BEGIN
  IF p_numero_time NOT IN (1, 2) THEN
    RAISE EXCEPTION 'Número de time inválido (use 1 ou 2).';
  END IF;

  SELECT * INTO v_partida
  FROM public.partidas
  WHERE view_key = p_view_key
  FOR UPDATE;

  IF v_partida.id IS NULL THEN
    RAISE EXCEPTION 'Partida não encontrada.';
  END IF;

  IF NOT public.verificar_acesso_marcador(v_partida.id, p_marker_key) THEN
    RAISE EXCEPTION 'Chave de marcador inválida ou expirada.';
  END IF;

  IF v_partida.status <> 'EM_ANDAMENTO' THEN
    RAISE EXCEPTION 'Não é possível registrar corte em uma partida encerrada.';
  END IF;

  SELECT id INTO v_time_id
  FROM public.times_partida
  WHERE partida_id = v_partida.id AND numero_time = p_numero_time;

  IF p_numero_rodada IS NOT NULL THEN
    v_rodada_alvo := p_numero_rodada;
  ELSE
    SELECT COALESCE(MAX(numero_rodada), 1) INTO v_rodada_alvo
    FROM public.rodadas
    WHERE partida_id = v_partida.id;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.rodadas
    WHERE partida_id = v_partida.id
      AND numero_rodada = v_rodada_alvo
      AND pontos_corte > 0
  ) THEN
    RAISE EXCEPTION 'O corte (+300 pts) para a rodada % já foi registrado.', v_rodada_alvo;
  END IF;

  INSERT INTO public.rodadas (
    partida_id, time_partida_id, numero_rodada,
    pontos_canastra, pontos_cartas, pontos_corte,
    corte_jogador_id, pontuacao_lancada
  )
  VALUES (
    v_partida.id, v_time_id, v_rodada_alvo,
    0, 0, 300, p_corte_jogador_id, FALSE
  )
  ON CONFLICT (time_partida_id, numero_rodada) DO UPDATE SET
    pontos_corte     = 300,
    corte_jogador_id = COALESCE(p_corte_jogador_id, public.rodadas.corte_jogador_id),
    atualizada_em    = NOW();

  UPDATE public.times_partida tp
  SET total_pontos = COALESCE((
    SELECT SUM(r.total_rodada) FROM public.rodadas r WHERE r.time_partida_id = tp.id
  ), 0)
  WHERE tp.id = v_time_id
  RETURNING total_pontos INTO v_total_time;

  UPDATE public.partidas SET atualizada_em = NOW() WHERE id = v_partida.id;

  RETURN jsonb_build_object(
    'partida_id',    v_partida.id,
    'numero_time',   p_numero_time,
    'numero_rodada', v_rodada_alvo,
    'total_time',    v_total_time
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.editar_jogadores_partida(
  p_view_key        TEXT,
  p_marker_key      TEXT,
  p_time1_jogadores UUID[],
  p_time2_jogadores UUID[],
  p_time1_nome      TEXT DEFAULT NULL,
  p_time2_nome      TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_partida         public.partidas%ROWTYPE;
  v_time1_id        UUID;
  v_time2_id        UUID;
  v_total_distintos INTEGER;
  v_existentes      INTEGER;
BEGIN
  SELECT * INTO v_partida
  FROM public.partidas
  WHERE view_key = p_view_key
  FOR UPDATE;

  IF v_partida.id IS NULL THEN
    RAISE EXCEPTION 'Partida não encontrada.';
  END IF;

  IF NOT public.verificar_acesso_marcador(v_partida.id, p_marker_key) THEN
    RAISE EXCEPTION 'Chave de marcador inválida ou expirada.';
  END IF;

  IF v_partida.status <> 'EM_ANDAMENTO' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Não é possível alterar jogadores de uma partida finalizada.';
  END IF;

  IF COALESCE(array_length(p_time1_jogadores, 1), 0) <> 3
     OR COALESCE(array_length(p_time2_jogadores, 1), 0) <> 3 THEN
    RAISE EXCEPTION 'Cada equipe deve ter exatamente 3 jogadores.';
  END IF;

  SELECT COUNT(DISTINCT j_id) INTO v_total_distintos
  FROM unnest(p_time1_jogadores || p_time2_jogadores) AS j_id;

  IF v_total_distintos <> 6 THEN
    RAISE EXCEPTION 'Todos os 6 jogadores da partida devem ser distintos.';
  END IF;

  SELECT COUNT(*) INTO v_existentes
  FROM public.jogadores
  WHERE id = ANY(p_time1_jogadores || p_time2_jogadores);

  IF v_existentes <> 6 THEN
    RAISE EXCEPTION 'Um ou mais jogadores informados não existem.';
  END IF;

  INSERT INTO public.campeonato_jogadores (campeonato_id, jogador_id)
  SELECT v_partida.campeonato_id, j_id
  FROM unnest(p_time1_jogadores || p_time2_jogadores) AS j_id
  ON CONFLICT (campeonato_id, jogador_id) DO NOTHING;

  SELECT id INTO v_time1_id
  FROM public.times_partida WHERE partida_id = v_partida.id AND numero_time = 1;

  SELECT id INTO v_time2_id
  FROM public.times_partida WHERE partida_id = v_partida.id AND numero_time = 2;

  IF p_time1_nome IS NOT NULL AND trim(p_time1_nome) <> '' THEN
    UPDATE public.times_partida SET nome = trim(p_time1_nome) WHERE id = v_time1_id;
  END IF;

  IF p_time2_nome IS NOT NULL AND trim(p_time2_nome) <> '' THEN
    UPDATE public.times_partida SET nome = trim(p_time2_nome) WHERE id = v_time2_id;
  END IF;

  DELETE FROM public.time_jogadores WHERE partida_id = v_partida.id;

  INSERT INTO public.time_jogadores (time_partida_id, partida_id, jogador_id)
  SELECT v_time1_id, v_partida.id, j_id FROM unnest(p_time1_jogadores) AS j_id;

  INSERT INTO public.time_jogadores (time_partida_id, partida_id, jogador_id)
  SELECT v_time2_id, v_partida.id, j_id FROM unnest(p_time2_jogadores) AS j_id;

  UPDATE public.partidas SET atualizada_em = NOW() WHERE id = v_partida.id;

  RETURN jsonb_build_object('ok', TRUE, 'partida_id', v_partida.id);
END;
$$;

CREATE OR REPLACE FUNCTION public.encerrar_partida(
  p_view_key             TEXT,
  p_marker_key           TEXT,
  p_time_vencedor_numero SMALLINT,
  p_vitoria_antecipada   BOOLEAN DEFAULT TRUE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_partida         public.partidas%ROWTYPE;
  v_pontos_vencedor INTEGER;
BEGIN
  IF p_time_vencedor_numero NOT IN (1, 2) THEN
    RAISE EXCEPTION 'Equipe vencedora inválida (use 1 ou 2).';
  END IF;

  SELECT * INTO v_partida
  FROM public.partidas
  WHERE view_key = p_view_key
  FOR UPDATE;

  IF v_partida.id IS NULL THEN
    RAISE EXCEPTION 'Partida não encontrada.';
  END IF;

  IF NOT public.verificar_acesso_marcador(v_partida.id, p_marker_key) THEN
    RAISE EXCEPTION 'Chave de marcador inválida ou expirada.';
  END IF;

  IF v_partida.status <> 'EM_ANDAMENTO' THEN
    RAISE EXCEPTION 'Esta partida já está encerrada.';
  END IF;

  SELECT total_pontos INTO v_pontos_vencedor
  FROM public.times_partida
  WHERE partida_id = v_partida.id AND numero_time = p_time_vencedor_numero;

  IF p_vitoria_antecipada AND v_pontos_vencedor <= 2000 AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Vitória antecipada só pode ser declarada quando a equipe ultrapassa 2.000 pontos.';
  END IF;

  UPDATE public.partidas
  SET status               = 'FINALIZADA',
      time_vencedor_numero = p_time_vencedor_numero,
      vitoria_antecipada   = p_vitoria_antecipada,
      finalizada_em        = NOW(),
      atualizada_em        = NOW()
  WHERE id = v_partida.id;

  RETURN jsonb_build_object(
    'partida_id',           v_partida.id,
    'status',               'FINALIZADA',
    'time_vencedor_numero', p_time_vencedor_numero,
    'vitoria_antecipada',   p_vitoria_antecipada
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.transferir_marcador(
  p_view_key     TEXT,
  p_transfer_key TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_partida         public.partidas%ROWTYPE;
  v_hash_transfer   TEXT;
  v_nova_marker_key TEXT;
  v_nova_transfer   TEXT;
  v_nova_versao     INTEGER;
BEGIN
  IF p_transfer_key IS NULL OR trim(p_transfer_key) = '' THEN
    RAISE EXCEPTION 'Informe a chave de transferência.';
  END IF;

  SELECT * INTO v_partida
  FROM public.partidas
  WHERE view_key = p_view_key
  FOR UPDATE;

  IF v_partida.id IS NULL THEN
    RAISE EXCEPTION 'Partida não encontrada.';
  END IF;

  IF v_partida.status <> 'EM_ANDAMENTO' THEN
    RAISE EXCEPTION 'Não é possível transferir a marcação de uma partida encerrada.';
  END IF;

  SELECT transfer_key_hash INTO v_hash_transfer
  FROM public.partida_chaves
  WHERE partida_id = v_partida.id
  FOR UPDATE;

  IF v_hash_transfer IS NULL
     OR v_hash_transfer <> public.sha256_hex(upper(trim(p_transfer_key))) THEN
    RAISE EXCEPTION 'Chave de transferência inválida ou já utilizada.';
  END IF;

  v_nova_marker_key := public.gerar_token_hex(24);
  v_nova_transfer   := public.gerar_codigo_transferencia();

  UPDATE public.partida_chaves
  SET marker_key_hash   = public.sha256_hex(v_nova_marker_key),
      transfer_key_hash = public.sha256_hex(v_nova_transfer),
      rotacionada_em    = NOW()
  WHERE partida_id = v_partida.id;

  UPDATE public.partidas
  SET marker_version = marker_version + 1,
      atualizada_em  = NOW()
  WHERE id = v_partida.id
  RETURNING marker_version INTO v_nova_versao;

  RETURN jsonb_build_object(
    'partida_id',     v_partida.id,
    'view_key',       v_partida.view_key,
    'marker_key',     v_nova_marker_key,
    'transfer_key',   v_nova_transfer,
    'marker_version', v_nova_versao
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.rotacionar_transfer_key(
  p_view_key   TEXT,
  p_marker_key TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_partida       public.partidas%ROWTYPE;
  v_nova_transfer TEXT;
BEGIN
  SELECT * INTO v_partida
  FROM public.partidas
  WHERE view_key = p_view_key
  FOR UPDATE;

  IF v_partida.id IS NULL THEN
    RAISE EXCEPTION 'Partida não encontrada.';
  END IF;

  IF NOT public.verificar_acesso_marcador(v_partida.id, p_marker_key) THEN
    RAISE EXCEPTION 'Sem permissão para gerar chave de transferência.';
  END IF;

  IF v_partida.status <> 'EM_ANDAMENTO' THEN
    RAISE EXCEPTION 'Partida já encerrada.';
  END IF;

  v_nova_transfer := public.gerar_codigo_transferencia();

  UPDATE public.partida_chaves
  SET transfer_key_hash = public.sha256_hex(v_nova_transfer),
      rotacionada_em    = NOW()
  WHERE partida_id = v_partida.id;

  RETURN jsonb_build_object(
    'partida_id',   v_partida.id,
    'view_key',     v_partida.view_key,
    'transfer_key', v_nova_transfer
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.validar_marker_key(
  p_view_key   TEXT,
  p_marker_key TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_partida public.partidas%ROWTYPE;
BEGIN
  SELECT * INTO v_partida
  FROM public.partidas
  WHERE view_key = p_view_key;

  IF v_partida.id IS NULL THEN
    RETURN jsonb_build_object('valida', FALSE, 'motivo', 'NAO_ENCONTRADA');
  END IF;

  RETURN jsonb_build_object(
    'valida',         public.verificar_acesso_marcador(v_partida.id, p_marker_key),
    'marker_version', v_partida.marker_version,
    'status',         v_partida.status
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.obter_partida_publica(p_view_key TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_resultado JSONB;
BEGIN
  SELECT jsonb_build_object(
    'id',                   p.id,
    'campeonato_id',        p.campeonato_id,
    'campeonato_nome',      c.nome,
    'status',               p.status,
    'time_vencedor_numero', p.time_vencedor_numero,
    'vitoria_antecipada',   p.vitoria_antecipada,
    'data_partida',         p.data_partida,
    'iniciada_em',          p.iniciada_em,
    'finalizada_em',        p.finalizada_em,
    'view_key',             p.view_key,
    'marker_version',       p.marker_version,
    'times', (
      SELECT jsonb_agg(
        jsonb_build_object(
          'id',           tp.id,
          'numero_time',  tp.numero_time,
          'nome',         tp.nome,
          'total_pontos', tp.total_pontos,
          'jogadores', COALESCE((
            SELECT jsonb_agg(
              jsonb_build_object('id', j.id, 'nome', j.nome, 'apelido', j.apelido)
              ORDER BY j.nome
            )
            FROM public.time_jogadores tj
            JOIN public.jogadores j ON j.id = tj.jogador_id
            WHERE tj.time_partida_id = tp.id
          ), '[]'::jsonb),
          'rodadas', COALESCE((
            SELECT jsonb_agg(
              jsonb_build_object(
                'id',                r.id,
                'numero_rodada',     r.numero_rodada,
                'pontos_canastra',   r.pontos_canastra,
                'pontos_cartas',     r.pontos_cartas,
                'pontos_corte',      r.pontos_corte,
                'corte_jogador_id',  r.corte_jogador_id,
                'pontuacao_lancada', r.pontuacao_lancada,
                'total_rodada',      r.total_rodada
              )
              ORDER BY r.numero_rodada ASC
            )
            FROM public.rodadas r
            WHERE r.time_partida_id = tp.id
          ), '[]'::jsonb)
        )
        ORDER BY tp.numero_time ASC
      )
      FROM public.times_partida tp
      WHERE tp.partida_id = p.id
    )
  )
  INTO v_resultado
  FROM public.partidas p
  JOIN public.campeonatos c ON c.id = p.campeonato_id
  WHERE p.view_key = p_view_key;

  RETURN v_resultado;
END;
$$;

CREATE OR REPLACE FUNCTION public.obter_ranking_campeonato(
  p_campeonato_id UUID,
  p_modo          TEXT DEFAULT 'oficial'
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_camp             public.campeonatos%ROWTYPE;
  v_em_suspense      BOOLEAN;
  v_total_partidas   INTEGER;
  v_min_partidas     INTEGER;
  v_is_historic_mode BOOLEAN;
  v_ranking          JSONB;
BEGIN
  SELECT * INTO v_camp
  FROM public.campeonatos
  WHERE id = p_campeonato_id;

  IF v_camp.id IS NULL THEN
    RAISE EXCEPTION 'Campeonato não encontrado.';
  END IF;

  v_em_suspense := public.campeonato_em_suspense(p_campeonato_id);

  IF v_em_suspense AND NOT public.is_admin() THEN
    RETURN jsonb_build_object(
      'campeonato', jsonb_build_object(
        'id', v_camp.id, 'nome', v_camp.nome, 'ano', v_camp.ano,
        'status', v_camp.status, 'data_inicio', v_camp.data_inicio,
        'data_fim', v_camp.data_fim, 'min_participacao_ranking', v_camp.min_participacao_ranking
      ),
      'em_suspense', TRUE,
      'modo', p_modo,
      'total_partidas', 0,
      'min_partidas_necessarias', 0,
      'is_historic_mode', FALSE,
      'ranking', '[]'::jsonb
    );
  END IF;

  SELECT COUNT(*) INTO v_total_partidas
  FROM public.partidas
  WHERE campeonato_id = p_campeonato_id
    AND status = 'FINALIZADA';

  IF v_total_partidas > 0 AND v_camp.modo_elegibilidade = 'PERCENTUAL' THEN
    v_is_historic_mode := FALSE;
    v_min_partidas := CEIL((v_total_partidas * v_camp.min_participacao_ranking)::numeric / 100.0)::INTEGER;
  ELSE
    v_is_historic_mode := TRUE;
    v_min_partidas := v_camp.min_participacao_ranking;
  END IF;

  WITH stats_partidas AS (
    SELECT
      tj.jogador_id,
      COUNT(DISTINCT p.id)::INTEGER AS jogos,
      COUNT(DISTINCT p.id) FILTER (WHERE p.time_vencedor_numero = tp.numero_time)::INTEGER AS vitorias,
      COALESCE(SUM(tp.total_pontos), 0)::INTEGER AS pontos,
      COALESCE((
        SELECT COUNT(*)
        FROM public.rodadas r
        WHERE r.corte_jogador_id = tj.jogador_id
          AND r.pontos_corte > 0
          AND r.partida_id IN (
            SELECT p2.id FROM public.partidas p2
            WHERE p2.campeonato_id = p_campeonato_id AND p2.status = 'FINALIZADA'
          )
      ), 0)::INTEGER AS cortes
    FROM public.partidas p
    JOIN public.times_partida tp ON tp.partida_id = p.id
    JOIN public.time_jogadores tj ON tj.time_partida_id = tp.id
    WHERE p.campeonato_id = p_campeonato_id
      AND p.status = 'FINALIZADA'
    GROUP BY tj.jogador_id
  ),
  stats_historicas AS (
    SELECT eh.jogador_id, eh.jogos, eh.vitorias, eh.pontos, eh.cortes
    FROM public.estatisticas_historicas eh
    WHERE eh.campeonato_id = p_campeonato_id
  ),
  consolidado AS (
    SELECT
      j.id AS jogador_id,
      j.nome,
      j.apelido,
      (COALESCE(sp.jogos, 0) + COALESCE(sh.jogos, 0)) AS jogos,
      (COALESCE(sp.vitorias, 0) + COALESCE(sh.vitorias, 0)) AS vitorias,
      ((COALESCE(sp.jogos, 0) + COALESCE(sh.jogos, 0)) - (COALESCE(sp.vitorias, 0) + COALESCE(sh.vitorias, 0))) AS derrotas,
      (COALESCE(sp.pontos, 0) + COALESCE(sh.pontos, 0)) AS pontos,
      (COALESCE(sp.cortes, 0) + COALESCE(sh.cortes, 0)) AS cortes,
      CASE
        WHEN (COALESCE(sp.jogos, 0) + COALESCE(sh.jogos, 0)) > 0
          THEN ROUND((100.0 * (COALESCE(sp.vitorias, 0) + COALESCE(sh.vitorias, 0))
                / (COALESCE(sp.jogos, 0) + COALESCE(sh.jogos, 0)))::numeric, 2)
        ELSE 0.00
      END AS percentual_vitorias
    FROM public.campeonato_jogadores cj
    JOIN public.jogadores j ON j.id = cj.jogador_id
    LEFT JOIN stats_partidas sp ON sp.jogador_id = j.id
    LEFT JOIN stats_historicas sh ON sh.jogador_id = j.id
    WHERE cj.campeonato_id = p_campeonato_id
  )
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'jogador_id',          c.jogador_id,
      'nome',                c.nome,
      'apelido',             c.apelido,
      'jogos',               c.jogos,
      'vitorias',            c.vitorias,
      'derrotas',            c.derrotas,
      'pontos',              c.pontos,
      'cortes',              c.cortes,
      'percentual_vitorias', c.percentual_vitorias
    )
    ORDER BY c.percentual_vitorias DESC, c.vitorias DESC, c.pontos DESC, c.nome ASC
  ), '[]'::jsonb)
  INTO v_ranking
  FROM consolidado c
  WHERE (p_modo <> 'oficial' OR c.jogos >= v_min_partidas);

  RETURN jsonb_build_object(
    'campeonato', jsonb_build_object(
      'id',                       v_camp.id,
      'nome',                     v_camp.nome,
      'ano',                      v_camp.ano,
      'status',                   v_camp.status,
      'data_inicio',              v_camp.data_inicio,
      'data_fim',                 v_camp.data_fim,
      'min_participacao_ranking', v_camp.min_participacao_ranking
    ),
    'em_suspense',              v_em_suspense,
    'modo',                     p_modo,
    'total_partidas',           v_total_partidas,
    'min_partidas_necessarias', v_min_partidas,
    'is_historic_mode',         v_is_historic_mode,
    'ranking',                  v_ranking
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.obter_ranking_historico_geral(
  p_min_jogos INTEGER DEFAULT 1
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ranking JSONB;
BEGIN
  WITH camps_visiveis AS (
    SELECT id FROM public.campeonatos
    WHERE public.is_admin() OR NOT public.campeonato_em_suspense(id)
  ),
  por_partidas AS (
    SELECT
      tj.jogador_id,
      COUNT(DISTINCT p.id)::INTEGER AS jogos,
      COUNT(DISTINCT p.id) FILTER (WHERE p.time_vencedor_numero = tp.numero_time)::INTEGER AS vitorias,
      COALESCE(SUM(tp.total_pontos), 0)::INTEGER AS pontos
    FROM public.partidas p
    JOIN camps_visiveis cv ON cv.id = p.campeonato_id
    JOIN public.times_partida tp ON tp.partida_id = p.id
    JOIN public.time_jogadores tj ON tj.time_partida_id = tp.id
    WHERE p.status = 'FINALIZADA'
    GROUP BY tj.jogador_id
  ),
  por_historico AS (
    SELECT
      eh.jogador_id,
      SUM(eh.jogos)::INTEGER AS jogos,
      SUM(eh.vitorias)::INTEGER AS vitorias,
      SUM(eh.pontos)::INTEGER AS pontos
    FROM public.estatisticas_historicas eh
    JOIN camps_visiveis cv ON cv.id = eh.campeonato_id
    GROUP BY eh.jogador_id
  ),
  total AS (
    SELECT
      j.id AS jogador_id,
      j.nome,
      j.apelido,
      (COALESCE(pp.jogos, 0) + COALESCE(ph.jogos, 0)) AS jogos,
      (COALESCE(pp.vitorias, 0) + COALESCE(ph.vitorias, 0)) AS vitorias,
      (COALESCE(pp.pontos, 0) + COALESCE(ph.pontos, 0)) AS pontos
    FROM public.jogadores j
    LEFT JOIN por_partidas pp ON pp.jogador_id = j.id
    LEFT JOIN por_historico ph ON ph.jogador_id = j.id
    WHERE (COALESCE(pp.jogos, 0) + COALESCE(ph.jogos, 0)) >= GREATEST(COALESCE(p_min_jogos, 1), 0)
  )
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'jogador_id',          t.jogador_id,
      'nome',                t.nome,
      'apelido',             t.apelido,
      'jogos',               t.jogos,
      'vitorias',            t.vitorias,
      'derrotas',            t.jogos - t.vitorias,
      'pontos',              t.pontos,
      'cortes',              0,
      'percentual_vitorias', CASE WHEN t.jogos > 0 THEN ROUND((100.0 * t.vitorias / t.jogos)::numeric, 2) ELSE 0.00 END
    )
    ORDER BY
      (CASE WHEN t.jogos > 0 THEN (100.0 * t.vitorias / t.jogos) ELSE 0 END) DESC,
      t.vitorias DESC,
      t.pontos DESC,
      t.nome ASC
  ), '[]'::jsonb)
  INTO v_ranking
  FROM total t;

  RETURN v_ranking;
END;
$$;

CREATE OR REPLACE FUNCTION public.importar_historico(
  p_formato      TEXT,
  p_tipo_dados   TEXT,
  p_nome_arquivo TEXT,
  p_payload      JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_lote_id       UUID;
  v_item          JSONB;
  v_camp_id       UUID;
  v_camp_nome     TEXT;
  v_camp_ano      INTEGER;
  v_jogador_id    UUID;
  v_jogador_nome  TEXT;
  v_camps_criados INTEGER := 0;
  v_jogs_criados  INTEGER := 0;
  v_regs_gravados INTEGER := 0;
  v_partida_id    UUID;
  v_time1_id      UUID;
  v_time2_id      UUID;
  v_t1_ids        UUID[];
  v_t2_ids        UUID[];
  v_nome_j        TEXT;
  v_pontos_t1     INTEGER;
  v_pontos_t2     INTEGER;
  v_vencedor_num  SMALLINT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Acesso negado: apenas o Administrador Geral pode importar históricos.';
  END IF;

  IF jsonb_typeof(p_payload) <> 'array' OR jsonb_array_length(p_payload) = 0 THEN
    RAISE EXCEPTION 'Payload de importação vazio ou inválido.';
  END IF;

  INSERT INTO public.importacoes_historico (admin_id, formato, tipo_dados, nome_arquivo)
  VALUES ((SELECT auth.uid()), p_formato, p_tipo_dados, p_nome_arquivo)
  RETURNING id INTO v_lote_id;

  IF p_tipo_dados = 'RANKING_CONSOLIDADO' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_payload) LOOP
      v_camp_nome    := trim(v_item->>'campeonato');
      v_camp_ano     := NULLIF(v_item->>'ano', '')::INTEGER;
      v_jogador_nome := trim(v_item->>'jogador');

      SELECT id INTO v_camp_id
      FROM public.campeonatos
      WHERE lower(trim(nome)) = lower(v_camp_nome)
      LIMIT 1;

      IF v_camp_id IS NULL THEN
        INSERT INTO public.campeonatos (
          nome, ano, admin_id, status, modo_elegibilidade, min_participacao_ranking, origem
        )
        VALUES (
          v_camp_nome, v_camp_ano, (SELECT auth.uid()), 'FINALIZADO', 'ABSOLUTO', 1, 'IMPORTADO'
        )
        RETURNING id INTO v_camp_id;
        v_camps_criados := v_camps_criados + 1;
      END IF;

      SELECT id INTO v_jogador_id
      FROM public.jogadores
      WHERE nome_normalizado = lower(v_jogador_nome);

      IF v_jogador_id IS NULL THEN
        INSERT INTO public.jogadores (nome, apelido)
        VALUES (v_jogador_nome, NULLIF(trim(v_item->>'apelido'), ''))
        RETURNING id INTO v_jogador_id;
        v_jogs_criados := v_jogs_criados + 1;
      END IF;

      INSERT INTO public.campeonato_jogadores (campeonato_id, jogador_id)
      VALUES (v_camp_id, v_jogador_id)
      ON CONFLICT DO NOTHING;

      INSERT INTO public.estatisticas_historicas (
        campeonato_id, jogador_id, jogos, vitorias, pontos, cortes, importacao_lote_id
      )
      VALUES (
        v_camp_id,
        v_jogador_id,
        COALESCE((v_item->>'jogos')::INTEGER, 0),
        COALESCE((v_item->>'vitorias')::INTEGER, 0),
        COALESCE((v_item->>'pontos')::INTEGER, 0),
        COALESCE((v_item->>'cortes')::INTEGER, 0),
        v_lote_id
      )
      ON CONFLICT (campeonato_id, jogador_id) DO UPDATE SET
        jogos              = EXCLUDED.jogos,
        vitorias           = EXCLUDED.vitorias,
        pontos             = EXCLUDED.pontos,
        cortes             = EXCLUDED.cortes,
        importacao_lote_id = v_lote_id;

      v_regs_gravados := v_regs_gravados + 1;
    END LOOP;

  ELSIF p_tipo_dados = 'PARTIDAS_DETALHADAS' THEN
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_payload) LOOP
      v_camp_nome := trim(v_item->>'campeonato');
      v_camp_ano  := NULLIF(v_item->>'ano', '')::INTEGER;

      SELECT id INTO v_camp_id
      FROM public.campeonatos
      WHERE lower(trim(nome)) = lower(v_camp_nome)
      LIMIT 1;

      IF v_camp_id IS NULL THEN
        INSERT INTO public.campeonatos (nome, ano, admin_id, status, origem)
        VALUES (v_camp_nome, v_camp_ano, (SELECT auth.uid()), 'FINALIZADO', 'IMPORTADO')
        RETURNING id INTO v_camp_id;
        v_camps_criados := v_camps_criados + 1;
      END IF;

      v_t1_ids := ARRAY[]::UUID[];
      FOR v_nome_j IN SELECT jsonb_array_elements_text(v_item->'equipe1') LOOP
        SELECT id INTO v_jogador_id FROM public.jogadores WHERE nome_normalizado = lower(trim(v_nome_j));
        IF v_jogador_id IS NULL THEN
          INSERT INTO public.jogadores (nome) VALUES (trim(v_nome_j)) RETURNING id INTO v_jogador_id;
          v_jogs_criados := v_jogs_criados + 1;
        END IF;
        INSERT INTO public.campeonato_jogadores (campeonato_id, jogador_id) VALUES (v_camp_id, v_jogador_id) ON CONFLICT DO NOTHING;
        v_t1_ids := array_append(v_t1_ids, v_jogador_id);
      END LOOP;

      v_t2_ids := ARRAY[]::UUID[];
      FOR v_nome_j IN SELECT jsonb_array_elements_text(v_item->'equipe2') LOOP
        SELECT id INTO v_jogador_id FROM public.jogadores WHERE nome_normalizado = lower(trim(v_nome_j));
        IF v_jogador_id IS NULL THEN
          INSERT INTO public.jogadores (nome) VALUES (trim(v_nome_j)) RETURNING id INTO v_jogador_id;
          v_jogs_criados := v_jogs_criados + 1;
        END IF;
        INSERT INTO public.campeonato_jogadores (campeonato_id, jogador_id) VALUES (v_camp_id, v_jogador_id) ON CONFLICT DO NOTHING;
        v_t2_ids := array_append(v_t2_ids, v_jogador_id);
      END LOOP;

      v_pontos_t1    := COALESCE((v_item->>'pontos_equipe1')::INTEGER, 0);
      v_pontos_t2    := COALESCE((v_item->>'pontos_equipe2')::INTEGER, 0);
      v_vencedor_num := COALESCE((v_item->>'vencedor')::SMALLINT, CASE WHEN v_pontos_t1 >= v_pontos_t2 THEN 1 ELSE 2 END);

      INSERT INTO public.partidas (
        campeonato_id, status, time_vencedor_numero, data_partida,
        finalizada_em, view_key, origem, importacao_lote_id
      )
      VALUES (
        v_camp_id, 'FINALIZADA', v_vencedor_num,
        COALESCE((v_item->>'data_partida')::DATE, CURRENT_DATE),
        NOW(), public.gerar_token_hex(8), 'IMPORTADO', v_lote_id
      )
      RETURNING id INTO v_partida_id;

      INSERT INTO public.times_partida (partida_id, numero_time, nome, total_pontos)
      VALUES (v_partida_id, 1, 'Equipe 1', v_pontos_t1) RETURNING id INTO v_time1_id;

      INSERT INTO public.times_partida (partida_id, numero_time, nome, total_pontos)
      VALUES (v_partida_id, 2, 'Equipe 2', v_pontos_t2) RETURNING id INTO v_time2_id;

      INSERT INTO public.time_jogadores (time_partida_id, partida_id, jogador_id)
      SELECT v_time1_id, v_partida_id, id FROM unnest(v_t1_ids) AS id;

      INSERT INTO public.time_jogadores (time_partida_id, partida_id, jogador_id)
      SELECT v_time2_id, v_partida_id, id FROM unnest(v_t2_ids) AS id;

      v_regs_gravados := v_regs_gravados + 1;
    END LOOP;
  END IF;

  UPDATE public.importacoes_historico
  SET resumo = jsonb_build_object(
    'campeonatos_criados', v_camps_criados,
    'jogadores_criados',   v_jogs_criados,
    'registros_gravados',  v_regs_gravados
  )
  WHERE id = v_lote_id;

  RETURN jsonb_build_object(
    'lote_id',             v_lote_id,
    'campeonatos_criados', v_camps_criados,
    'jogadores_criados',   v_jogs_criados,
    'registros_gravados',  v_regs_gravados
  );
END;
$$;

-- ============================================================================
-- 6. PERMISSÕES DE EXECUÇÃO NOS RPCs
-- ============================================================================

REVOKE ALL ON FUNCTION public.criar_partida(UUID, UUID[], UUID[], TEXT, TEXT, DATE) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.criar_partida(UUID, UUID[], UUID[], TEXT, TEXT, DATE) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.registrar_ou_editar_rodada(TEXT, TEXT, SMALLINT, INTEGER, INTEGER, INTEGER, INTEGER, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.registrar_ou_editar_rodada(TEXT, TEXT, SMALLINT, INTEGER, INTEGER, INTEGER, INTEGER, UUID) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.registrar_corte(TEXT, TEXT, SMALLINT, INTEGER, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.registrar_corte(TEXT, TEXT, SMALLINT, INTEGER, UUID) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.editar_jogadores_partida(TEXT, TEXT, UUID[], UUID[], TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.editar_jogadores_partida(TEXT, TEXT, UUID[], UUID[], TEXT, TEXT) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.encerrar_partida(TEXT, TEXT, SMALLINT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.encerrar_partida(TEXT, TEXT, SMALLINT, BOOLEAN) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.transferir_marcador(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.transferir_marcador(TEXT, TEXT) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.rotacionar_transfer_key(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rotacionar_transfer_key(TEXT, TEXT) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.validar_marker_key(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.validar_marker_key(TEXT, TEXT) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.obter_partida_publica(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.obter_partida_publica(TEXT) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.obter_ranking_campeonato(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.obter_ranking_campeonato(UUID, TEXT) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.obter_ranking_historico_geral(INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.obter_ranking_historico_geral(INTEGER) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.importar_historico(TEXT, TEXT, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.importar_historico(TEXT, TEXT, TEXT, JSONB) TO authenticated;

