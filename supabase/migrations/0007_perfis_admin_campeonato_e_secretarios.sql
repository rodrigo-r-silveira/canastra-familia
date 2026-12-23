-- Migration 0007 aplicada diretamente no Supabase via perfis_e_admin_campeonato_schema e perfis_e_admin_campeonato_rpcs.
-- Inclui: public.perfis (trigger auth.users), public.admins.role (ADMIN_GERAL | ADMIN_CAMPEONATO),
-- public.campeonato_secretarios, bloqueio automático após data_fim, delegar_secretario,
-- remover_secretario, gerenciar_admin_usuario e importar_historico com escopo por perfil.

