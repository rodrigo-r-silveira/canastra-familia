import { notFound } from "next/navigation";
import { createClient, getPortalUser } from "@/lib/supabase/server";
import type { RankingEntry, StatusCampeonato } from "@/types/domain";
import { SuspenseBanner } from "@/components/layout/SuspenseBanner";
import {
  EdicaoDashboardClient,
  type EdicaoHeaderInfo,
} from "@/components/campeonato/EdicaoDashboardClient";
import {
  loadHallDaFamaDataset,
  loadPartidasEdicao,
  loadPartidasGranularesPublicas,
} from "@/lib/supabase/hallDaFamaQueries";
import { sortRankingGeralDesempate } from "@/lib/analytics/canastraStats";
import { formatTeamPlayers } from "@/lib/utils/format";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string }>;
}

interface CampeonatoPublicoViewRow {
  id: string;
  nome: string;
  ano: number | null;
  data_inicio: string | null;
  data_fim: string | null;
  status: StatusCampeonato;
  min_participacao_ranking: number;
  em_suspense: boolean;
  dados_mascarados: boolean;
  total_partidas_finalizadas: number | null;
  min_partidas_necessarias: number | null;
  is_historic_mode: boolean | null;
}

interface RankingPublicoViewRow {
  jogador_id: string;
  nome: string;
  apelido: string | null;
  data_nascimento: string | null;
  posicao: number | null;
  ranking_mascarado: boolean;
  jogos: number | null;
  vitorias: number | null;
  derrotas: number | null;
  pontos: number | null;
  pontos_campeonato: number | null;
  cortes: number | null;
  percentual_vitorias: number | null;
  elegivel_ranking_oficial: boolean | null;
}

export default async function PublicCampeonatoPage({
  params,
  searchParams,
}: PageProps) {
  const { id } = await params;
  const { view } = await searchParams;
  const viewMode: "oficial" | "geral" = view === "geral" ? "geral" : "oficial";

  const supabase = await createClient();

  const { data: campData, error: campError } = await supabase
    .from("vw_campeonatos_publicos")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (campError || !campData) {
    notFound();
  }

  const camp = campData as CampeonatoPublicoViewRow;

  // MODO SUSPENSE (Crítico): quando dados_mascarados = true no servidor,
  // NÃO envia placares finais, vitórias, derrotas, ranking ou trios ao cliente.
  if (camp.dados_mascarados) {
    const [{ data: nomesMascarados }, { data: aoVivoData }] = await Promise.all(
      [
        supabase
          .from("vw_dashboard_publico_ranking")
          .select("nome")
          .eq("campeonato_id", id)
          .order("nome", { ascending: true }),
        supabase
          .from("partidas")
          .select(
            "id, view_key, times_partida(numero_time, nome, time_jogadores(jogadores(nome)))"
          )
          .eq("campeonato_id", id)
          .eq("status", "EM_ANDAMENTO")
          .order("iniciada_em", { ascending: false }),
      ]
    );

    const participantesNomes = Array.from(
      new Set(
        ((nomesMascarados ?? []) as { nome: string }[]).map((r) => r.nome)
      )
    );

    const partidasAoVivo = (
      (aoVivoData ?? []) as unknown as {
        id: string;
        view_key: string;
        times_partida: {
          numero_time: number;
          nome: string;
          time_jogadores?: { jogadores: { nome: string } | null }[];
        }[];
      }[]
    ).map((m) => {
      const t1 = m.times_partida.find((t) => t.numero_time === 1);
      const t2 = m.times_partida.find((t) => t.numero_time === 2);
      return {
        id: m.id,
        view_key: m.view_key,
        time1Nome: formatTeamPlayers(
          (t1?.time_jogadores ?? [])
            .map((tj) => tj.jogadores)
            .filter((j): j is { nome: string } => j !== null),
          t1?.nome ?? "Equipe 1"
        ),
        time2Nome: formatTeamPlayers(
          (t2?.time_jogadores ?? [])
            .map((tj) => tj.jogadores)
            .filter((j): j is { nome: string } => j !== null),
          t2?.nome ?? "Equipe 2"
        ),
      };
    });

    return (
      <SuspenseBanner
        campeonatoId={camp.id}
        campeonatoNome={camp.nome}
        campeonatoAtivo={camp.status === "ATIVO"}
        totalPartidasConcluidas={camp.total_partidas_finalizadas ?? 0}
        participantesNomes={participantesNomes}
        partidasAoVivo={partidasAoVivo}
      />
    );
  }

  // Verifica se o usuário autenticado é Admin Geral, Admin do Campeonato dono ou Secretário delegado
  const portalUser = await getPortalUser();
  let canViewComments = Boolean(portalUser?.isAdminGeral);
  let canEditComments = Boolean(portalUser?.isAdminGeral);

  if (portalUser && !canViewComments && portalUser.role !== "SEM_PERMISSAO") {
    const { data: campMeta } = await supabase
      .from("campeonatos")
      .select("id, admin_id, status, data_fim")
      .eq("id", id)
      .maybeSingle();

    if (campMeta) {
      const isDonoOuSec =
        campMeta.admin_id === portalUser.id ||
        portalUser.secretarioCampeonatoIds.includes(campMeta.id as string);
      if (isDonoOuSec) {
        canViewComments = true;
        const todayIso = new Date().toISOString().slice(0, 10);
        const dentroPrazo =
          campMeta.status === "ATIVO" &&
          (campMeta.data_fim === null || todayIso <= (campMeta.data_fim as string));
        canEditComments = dentroPrazo;
      }
    }
  }

  const [
    { data: rankingRows },
    partidasEdicao,
    partidasTodasApp,
    hallDataset,
  ] = await Promise.all([
    supabase
      .from("vw_dashboard_publico_ranking")
      .select(
        "jogador_id, nome, apelido, data_nascimento, posicao, ranking_mascarado, jogos, vitorias, derrotas, pontos, pontos_campeonato, cortes, percentual_vitorias, elegivel_ranking_oficial"
      )
      .eq("campeonato_id", id),
    loadPartidasEdicao(id, canViewComments),
    loadPartidasGranularesPublicas(),
    loadHallDaFamaDataset(),
  ]);

  const rankingGeral: RankingEntry[] = sortRankingGeralDesempate(
    ((rankingRows ?? []) as RankingPublicoViewRow[]).map((r) => ({
      jogador_id: r.jogador_id,
      nome: r.nome,
      apelido: r.apelido,
      data_nascimento: r.data_nascimento,
      posicao: r.posicao,
      jogos: r.jogos ?? 0,
      vitorias: r.vitorias ?? 0,
      derrotas: r.derrotas ?? 0,
      pontos: r.pontos,
      pontos_campeonato: r.pontos_campeonato,
      cortes: r.cortes ?? 0,
      percentual_vitorias: Number(r.percentual_vitorias ?? 0),
      elegivel_ranking: r.elegivel_ranking_oficial,
    }))
  );

  const campeonatoInfo: EdicaoHeaderInfo = {
    id: camp.id,
    nome: camp.nome,
    ano: camp.ano,
    data_inicio: camp.data_inicio,
    data_fim: camp.data_fim,
    status: camp.status,
    min_participacao_ranking: camp.min_participacao_ranking,
    min_partidas_necessarias: camp.min_partidas_necessarias ?? 0,
    total_partidas_finalizadas: camp.total_partidas_finalizadas ?? 0,
    is_historic_mode: Boolean(camp.is_historic_mode),
    em_suspense: camp.em_suspense,
  };

  return (
    <EdicaoDashboardClient
      campeonato={campeonatoInfo}
      initialViewMode={viewMode}
      rankingGeral={rankingGeral}
      partidasEdicao={partidasEdicao}
      partidasTodasApp={partidasTodasApp}
      hallEdicoes={hallDataset.edicoes}
      hallJogadores={hallDataset.jogadores}
      hallRegistros={hallDataset.registros}
      referenceDateIso={hallDataset.referenceDateIso}
      canViewComments={canViewComments}
      canEditComments={canEditComments}
    />
  );
}
