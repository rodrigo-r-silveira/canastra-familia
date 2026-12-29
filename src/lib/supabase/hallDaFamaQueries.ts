import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type {
  HallEdicao,
  HallJogador,
  HallRegistro,
} from "@/lib/analytics/hallDaFama";
import type {
  PartidaGranular,
  TimeGranular,
} from "@/lib/analytics/canastraStats";
import type { SexoJogador, StatusJogador } from "@/types/domain";

interface RawCampRow {
  id: string;
  nome: string;
  ano: number | null;
  status: "ATIVO" | "FINALIZADO";
  origem: "SISTEMA" | "IMPORTADO";
  minimo_jogos: number | null;
  total_partidas_finalizadas: number | null;
  dados_mascarados: boolean;
}

interface RawRankingRow {
  campeonato_id: string;
  jogador_id: string;
  posicao: number | null;
  jogos: number | null;
  vitorias: number | null;
  derrotas: number | null;
  cortes: number | null;
  pontos_campeonato: number | null;
  elegivel_ranking_oficial: boolean | null;
  ranking_mascarado: boolean;
}

export interface HallDaFamaDataset {
  edicoes: HallEdicao[];
  jogadores: HallJogador[];
  registros: HallRegistro[];
  referenceDateIso: string;
}

export const loadHallDaFamaDataset = cache(
  async (): Promise<HallDaFamaDataset> => {
  const supabase = await createClient();

  const [{ data: campsData }, { data: jogsData }, { data: rankingData }] =
    await Promise.all([
      supabase
        .from("vw_campeonatos_publicos")
        .select(
          "id, nome, ano, status, origem, minimo_jogos, total_partidas_finalizadas, dados_mascarados"
        )
        .eq("status", "FINALIZADO")
        .eq("dados_mascarados", false)
        .order("ano", { ascending: true, nullsFirst: false }),
      supabase
        .from("jogadores")
        .select("id, nome, apelido, ativo, status, sexo, data_nascimento")
        .order("nome", { ascending: true }),
      supabase
        .from("vw_dashboard_publico_ranking")
        .select(
          "campeonato_id, jogador_id, posicao, jogos, vitorias, derrotas, cortes, pontos_campeonato, elegivel_ranking_oficial, ranking_mascarado"
        )
        .eq("campeonato_status", "FINALIZADO")
        .eq("ranking_mascarado", false),
    ]);

  const edicoes: HallEdicao[] = ((campsData ?? []) as RawCampRow[])
    .filter((c) => !c.dados_mascarados)
    .map((c) => ({
      id: c.id,
      nome: c.nome,
      ano: c.ano ?? new Date().getFullYear(),
      status: c.status,
      origem: c.origem,
      minimo_jogos: c.minimo_jogos,
      total_partidas_finalizadas: c.total_partidas_finalizadas,
    }));

  const jogadores: HallJogador[] = (
    (jogsData ?? []) as {
      id: string;
      nome: string;
      apelido: string | null;
      ativo: boolean;
      status?: StatusJogador | null;
      sexo: SexoJogador | null;
      data_nascimento: string | null;
    }[]
  ).map((j) => ({
    id: j.id,
    nome: j.nome,
    apelido: j.apelido,
    ativo: j.ativo,
    status: (j.status ?? (j.ativo ? "ATIVO" : "INATIVO")) as StatusJogador,
    sexo: j.sexo,
    data_nascimento: j.data_nascimento,
  }));

  const registros: HallRegistro[] = ((rankingData ?? []) as RawRankingRow[])
    .filter((r) => !r.ranking_mascarado)
    .map((r) => ({
      campeonato_id: r.campeonato_id,
      jogador_id: r.jogador_id,
      posicao: r.posicao,
      jogos: r.jogos ?? 0,
      vitorias: r.vitorias ?? 0,
      derrotas: r.derrotas ?? 0,
      cortes: r.cortes ?? 0,
      pontos_campeonato: r.pontos_campeonato,
      elegivel_ranking: r.elegivel_ranking_oficial,
    }));

  const referenceDateIso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  return {
    edicoes,
    jogadores,
    registros,
    referenceDateIso,
  };
});

interface RawPartidaGranularRow {
  id: string;
  campeonato_id: string;
  view_key: string;
  data_partida: string;
  iniciada_em: string;
  finalizada_em: string | null;
  status: "EM_ANDAMENTO" | "FINALIZADA";
  time_vencedor_numero: 1 | 2 | null;
  vitoria_antecipada: boolean;
  duracao_segundos: number | null;
  comentario_admin?: string | null;
  times_partida: {
    id: string;
    numero_time: 1 | 2;
    nome: string;
    total_pontos: number;
    time_jogadores: {
      jogadores: {
        id: string;
        nome: string;
        apelido: string | null;
      } | null;
    }[];
    rodadas: {
      pontos_corte: number;
      corte_jogador_id: string | null;
    }[];
  }[];
}

function mapRawPartidasGranulares(
  rows: RawPartidaGranularRow[] | null | undefined
): PartidaGranular[] {
  return (rows ?? []).map((p) => {
    const times: TimeGranular[] = (p.times_partida ?? [])
      .map((t) => ({
        id: t.id,
        numero_time: t.numero_time,
        nome: t.nome,
        total_pontos: t.total_pontos,
        jogadores: (t.time_jogadores ?? [])
          .map((tj) => tj.jogadores)
          .filter(
            (j): j is { id: string; nome: string; apelido: string | null } =>
              j !== null
          )
          .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
        cortes: (t.rodadas ?? [])
          .filter((r) => r.pontos_corte > 0)
          .map((r) => ({
            jogador_id: r.corte_jogador_id,
            pontos_corte: r.pontos_corte,
          })),
      }))
      .sort((a, b) => a.numero_time - b.numero_time);

    return {
      id: p.id,
      campeonato_id: p.campeonato_id,
      view_key: p.view_key,
      data_partida: p.data_partida,
      iniciada_em: p.iniciada_em,
      finalizada_em: p.finalizada_em,
      status: p.status,
      time_vencedor_numero: p.time_vencedor_numero,
      vitoria_antecipada: p.vitoria_antecipada,
      duracao_segundos: p.duracao_segundos,
      comentario_admin: p.comentario_admin ?? null,
      times,
    };
  });
}

const PARTIDA_GRANULAR_SELECT =
  "id, campeonato_id, view_key, data_partida, iniciada_em, finalizada_em, status, time_vencedor_numero, vitoria_antecipada, duracao_segundos, times_partida(id, numero_time, nome, total_pontos, time_jogadores(jogadores(id, nome, apelido)), rodadas(pontos_corte, corte_jogador_id))";

/**
 * Carrega todas as partidas granulares finalizadas visíveis ao usuário atual (respeita RLS do Modo Suspense).
 */
export const loadPartidasGranularesPublicas = cache(
  async (): Promise<PartidaGranular[]> => {
    const supabase = await createClient();
    const { data } = await supabase
      .from("partidas")
      .select(PARTIDA_GRANULAR_SELECT)
      .eq("status", "FINALIZADA")
      .order("iniciada_em", { ascending: false });

    return mapRawPartidasGranulares(
      data as unknown as RawPartidaGranularRow[] | null
    );
  }
);

const PARTIDA_GRANULAR_SELECT_ADMIN =
  "id, campeonato_id, view_key, data_partida, iniciada_em, finalizada_em, status, time_vencedor_numero, vitoria_antecipada, duracao_segundos, comentario_admin, times_partida(id, numero_time, nome, total_pontos, time_jogadores(jogadores(id, nome, apelido)), rodadas(pontos_corte, corte_jogador_id))";

/**
 * Carrega partidas granulares (ao vivo + finalizadas) de um campeonato específico (respeita RLS).
 * Inclui comentario_admin SOMENTE quando solicitado por Admin/Secretário autorizado.
 */
export const loadPartidasEdicao = cache(
  async (
    campeonatoId: string,
    includeComentarioAdmin = false
  ): Promise<PartidaGranular[]> => {
    const supabase = await createClient();
    const { data } = await supabase
      .from("partidas")
      .select(
        includeComentarioAdmin
          ? PARTIDA_GRANULAR_SELECT_ADMIN
          : PARTIDA_GRANULAR_SELECT
      )
      .eq("campeonato_id", campeonatoId)
      .order("iniciada_em", { ascending: false });

    return mapRawPartidasGranulares(
      data as unknown as RawPartidaGranularRow[] | null
    );
  }
);
