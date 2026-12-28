export type StatusCampeonato = "ATIVO" | "FINALIZADO";
export type ModoElegibilidade = "PERCENTUAL" | "ABSOLUTO";
export type OrigemDados = "SISTEMA" | "IMPORTADO";
export type StatusPartida = "EM_ANDAMENTO" | "FINALIZADA" | "CANCELADA";
export type FormatoImportacao = "CSV" | "JSON";
export type TipoDadosImportacao = "RANKING_CONSOLIDADO" | "PARTIDAS_DETALHADAS";
export type SexoJogador = "M" | "F" | "OUTRO";
export type StatusJogador = "ATIVO" | "LENDA" | "INATIVO";
export type AdminRole = "ADMIN_GERAL" | "ADMIN_CAMPEONATO";
export type PortalRole = AdminRole | "SECRETARIO" | "SEM_PERMISSAO";

export interface PortalUser {
  id: string;
  email: string;
  nome: string;
  role: PortalRole;
  isAdminGeral: boolean;
  canCreateCampeonato: boolean;
  secretarioCampeonatoIds: string[];
}

export interface SecretarioCampeonato {
  campeonato_id: string;
  user_id: string;
  email: string;
  nome: string | null;
  delegado_por: string | null;
  criado_em: string;
}

export interface UsuarioSistemaRow {
  user_id: string;
  email: string;
  nome: string | null;
  criado_em: string;
  admin_role: AdminRole | null;
}

export interface ConfiguracoesPartida {
  id: number;
  pontos_corte: number;
  pontos_meta_vitoria: number;
  pontos_min_vitoria_antecipada: number;
  min_participacao_ranking_padrao: number;
  pontuacao_fim_campeonato: number[];
  atualizado_em: string;
}

export interface CampeonatoRow {
  id: string;
  nome: string;
  ano: number | null;
  admin_id: string | null;
  data_inicio: string | null;
  data_fim: string | null;
  status: StatusCampeonato;
  min_participacao_ranking: number;
  minimo_jogos: number | null;
  modo_elegibilidade: ModoElegibilidade;
  suspense_mode: boolean;
  suspense_mode_data_agendada: string | null;
  regra_pontos_corte?: number | null;
  regra_meta_vitoria?: number | null;
  regra_min_vitoria_antecipada?: number | null;
  pontuacao_fim_campeonato?: number[] | null;
  origem: OrigemDados;
  criado_em: string;
  atualizado_em: string;
}

export interface JogadorRow {
  id: string;
  nome: string;
  apelido: string | null;
  sexo: SexoJogador | null;
  data_nascimento: string | null;
  nome_normalizado: string;
  ativo: boolean;
  status: StatusJogador;
  criado_em: string;
}

export interface PartidaResumo {
  id: string;
  campeonato_id: string;
  campeonato_nome?: string;
  status: StatusPartida;
  time_vencedor_numero: 1 | 2 | null;
  vitoria_antecipada: boolean;
  data_partida: string;
  iniciada_em: string;
  finalizada_em: string | null;
  duracao_segundos: number | null;
  regra_pontos_corte: number;
  regra_meta_vitoria: number;
  regra_min_vitoria_antecipada: number;
  view_key: string;
  marker_version: number;
  comentario_admin?: string | null;
}

export type EtapaRodada = "CANASTRAS" | "CARTAS";

export interface AuditLogRow {
  id: string;
  tipo_mudanca: "EDICAO" | "EXCLUSAO";
  tabela_origem: string;
  registro_id: string | null;
  resumo: string;
  dados_anteriores: Record<string, unknown> | null;
  dados_novos: Record<string, unknown> | null;
  usuario_id: string | null;
  usuario_email: string;
  ip_origem: string | null;
  criado_em: string;
}

export interface JogadorSimplificado {
  id: string;
  nome: string;
  apelido: string | null;
}

export interface RodadaPartida {
  id: string;
  numero_rodada: number;
  pontos_canastra: number;
  pontos_cartas: number;
  pontos_corte: number;
  corte_jogador_id: string | null;
  corte_jogador_nome?: string | null;
  pontuacao_lancada: boolean;
  canastra_lancada?: boolean;
  cartas_lancadas?: boolean;
  total_rodada: number;
}

export interface TimePartidaCompleto {
  id: string;
  numero_time: 1 | 2;
  nome: string;
  total_pontos: number;
  jogadores: JogadorSimplificado[];
  rodadas: RodadaPartida[];
}

export interface PartidaCompleta extends PartidaResumo {
  campeonato_nome: string;
  times: [TimePartidaCompleto, TimePartidaCompleto] | TimePartidaCompleto[];
}

export interface RankingEntry {
  jogador_id: string;
  nome: string;
  apelido: string | null;
  status?: StatusJogador;
  data_nascimento?: string | null;
  posicao?: number | null;
  jogos: number;
  vitorias: number;
  derrotas: number;
  pontos: number | null;
  pontos_campeonato?: number | null;
  cortes: number;
  percentual_vitorias: number;
  elegivel_ranking?: boolean | null;
}

export interface RankingCampeonatoResponse {
  campeonato: {
    id: string;
    nome: string;
    ano: number | null;
    status: StatusCampeonato;
    data_inicio: string | null;
    data_fim: string | null;
    min_participacao_ranking: number;
    minimo_jogos?: number | null;
  };
  em_suspense: boolean;
  modo: "oficial" | "geral";
  total_partidas: number;
  min_partidas_necessarias: number;
  is_historic_mode: boolean;
  ranking: RankingEntry[];
}

export interface CriarPartidaResult {
  partida_id: string;
  view_key: string;
  marker_key: string;
  transfer_key: string;
  marker_version: number;
}

export interface RegistrarRodadaResult {
  partida_id: string;
  total_time1: number;
  total_time2: number;
  partida_finalizada: boolean;
  time_vencedor_numero: 1 | 2 | null;
  empate_acima_10000: boolean;
}

export interface TransferirMarcadorResult {
  partida_id: string;
  view_key: string;
  marker_key: string;
  transfer_key: string;
  marker_version: number;
}

export interface ValidarMarkerKeyResult {
  valida: boolean;
  marker_version?: number;
  status?: StatusPartida;
  motivo?: string;
}

export interface ImportacaoHistoricoLog {
  id: string;
  admin_id: string | null;
  formato: FormatoImportacao;
  tipo_dados: TipoDadosImportacao;
  nome_arquivo: string;
  resumo: {
    campeonatos_criados?: number;
    jogadores_criados?: number;
    registros_gravados?: number;
  };
  criado_em: string;
}

export interface ImportacaoHistoricoResult {
  lote_id: string;
  campeonatos_criados: number;
  jogadores_criados: number;
  registros_gravados: number;
}

export interface StoredMarkerSession {
  view_key: string;
  marker_key: string;
  transfer_key?: string;
  marker_version: number;
  saved_at: string;
}

