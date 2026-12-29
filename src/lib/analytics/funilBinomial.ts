import type { HallEdicao, HallPlayerSummary } from "@/lib/analytics/hallDaFama";
import type { StatusJogador } from "@/types/domain";

export type FunilDistribuicaoStatus =
  | "acima_normal"
  | "dentro_normal"
  | "abaixo_normal";

export type FunilFaixaCota = "abaixo_15" | "entre_15_20" | "acima_20";

export type FunilEixoXMode = "jogos" | "percentual";

export interface FunilEdicaoInfo {
  id: string;
  ano: number;
  nome: string;
  totalPartidas: number;
  corte15: number;
  corte20: number;
  elencoAtivo: number;
}

export interface FunilBinomialPoint {
  key: string;
  campeonato_id: string;
  ano: number;
  campeonato_nome: string;
  jogador_id: string;
  nome: string;
  status: StatusJogador;
  jogos: number;
  vitorias: number;
  derrotas: number;
  aproveitamento: number; // 0..100
  totalPartidasEdicao: number;
  participacaoPct: number; // 0..100
  corte15Edicao: number;
  corte20Edicao: number;
  upper95: number; // 0..100
  lower95: number; // 0..100
  zScore: number;
  statusDistribuicao: FunilDistribuicaoStatus;
  faixaCota: FunilFaixaCota;
  posicao: number | null;
  elegivel_ranking: boolean;
}

export interface FunilJogadorOption {
  id: string;
  nome: string;
  status: StatusJogador;
}

export interface FunilBinomialDataset {
  points: FunilBinomialPoint[];
  edicoesComJogos: FunilEdicaoInfo[];
  jogadoresDisponiveis: FunilJogadorOption[];
  mediaPartidasEdicoes: number;
}

const Z_95 = 1.96;

/**
 * Calcula limites do intervalo de confiança de 95% para uma binomial p = 0,50 com v jogos.
 */
export function binomialBounds95(jogos: number): {
  lower95: number;
  upper95: number;
  sePct: number;
} {
  if (jogos <= 0) {
    return { lower95: 0, upper95: 100, sePct: 50 };
  }
  const sePct = 50 / Math.sqrt(jogos);
  const margin = Z_95 * sePct;
  return {
    lower95: Math.max(0, 50 - margin),
    upper95: Math.min(100, 50 + margin),
    sePct,
  };
}

/**
 * Constrói o dataset do gráfico de Funil Binomial a partir dos dados já carregados no Hall da Fama.
 */
export function computeFunilBinomialData(
  edicoes: ReadonlyArray<HallEdicao>,
  jogadores: ReadonlyArray<HallPlayerSummary>
): FunilBinomialDataset {
  // 1. Calcula o total de partidas N por edição (usa total_partidas_finalizadas se > 0, ou soma(jogos)/6)
  const edicaoInfoMap = new Map<string, FunilEdicaoInfo>();

  for (const ed of edicoes) {
    let somaJogos = 0;
    let elenco = 0;
    for (const j of jogadores) {
      const cell = j.porEdicao[ed.id];
      if (cell && cell.jogos > 0) {
        somaJogos += cell.jogos;
        elenco += 1;
      }
    }
    if (somaJogos <= 0) continue; // Ignora 2005-2008 sem contagem de partidas

    const totalPartidas =
      ed.total_partidas_finalizadas && ed.total_partidas_finalizadas > 0
        ? ed.total_partidas_finalizadas
        : Math.max(1, Math.round(somaJogos / 6));

    const corte15 = Math.max(1, Math.floor(totalPartidas * 0.15));
    const corte20 = Math.max(1, Math.floor(totalPartidas * 0.2));

    edicaoInfoMap.set(ed.id, {
      id: ed.id,
      ano: ed.ano,
      nome: ed.nome,
      totalPartidas,
      corte15,
      corte20,
      elencoAtivo: elenco,
    });
  }

  const edicoesComJogos = Array.from(edicaoInfoMap.values()).sort(
    (a, b) => b.ano - a.ano
  );

  // 2. Constrói um ponto por (jogador, edição) com jogos > 0
  const points: FunilBinomialPoint[] = [];
  const jogadoresSet = new Map<string, FunilJogadorOption>();

  for (const j of jogadores) {
    for (const edInfo of edicoesComJogos) {
      const cell = j.porEdicao[edInfo.id];
      if (!cell || cell.jogos <= 0) continue;

      jogadoresSet.set(j.jogador_id, {
        id: j.jogador_id,
        nome: j.nome,
        status: j.status,
      });

      const aproveitamento = Number(
        ((cell.vitorias / cell.jogos) * 100).toFixed(2)
      );
      const participacaoPct = Number(
        ((cell.jogos / edInfo.totalPartidas) * 100).toFixed(1)
      );
      const { lower95, upper95, sePct } = binomialBounds95(cell.jogos);
      const zScore =
        sePct > 0 ? Number(((aproveitamento - 50) / sePct).toFixed(2)) : 0;

      let statusDistribuicao: FunilDistribuicaoStatus = "dentro_normal";
      if (aproveitamento > upper95) {
        statusDistribuicao = "acima_normal";
      } else if (aproveitamento < lower95) {
        statusDistribuicao = "abaixo_normal";
      }

      let faixaCota: FunilFaixaCota = "acima_20";
      if (cell.jogos < edInfo.corte15) {
        faixaCota = "abaixo_15";
      } else if (cell.jogos < edInfo.corte20) {
        faixaCota = "entre_15_20";
      }

      points.push({
        key: `${edInfo.id}:${j.jogador_id}`,
        campeonato_id: edInfo.id,
        ano: edInfo.ano,
        campeonato_nome: edInfo.nome,
        jogador_id: j.jogador_id,
        nome: j.nome,
        status: j.status,
        jogos: cell.jogos,
        vitorias: cell.vitorias,
        derrotas: cell.derrotas,
        aproveitamento,
        totalPartidasEdicao: edInfo.totalPartidas,
        participacaoPct,
        corte15Edicao: edInfo.corte15,
        corte20Edicao: edInfo.corte20,
        upper95: Number(upper95.toFixed(1)),
        lower95: Number(lower95.toFixed(1)),
        zScore,
        statusDistribuicao,
        faixaCota,
        posicao: cell.posicao,
        elegivel_ranking: cell.elegivel_ranking,
      });
    }
  }

  const jogadoresDisponiveis = Array.from(jogadoresSet.values()).sort((a, b) =>
    a.nome.localeCompare(b.nome, "pt-BR")
  );

  const mediaPartidasEdicoes =
    edicoesComJogos.length > 0
      ? Math.round(
          edicoesComJogos.reduce((s, e) => s + e.totalPartidas, 0) /
            edicoesComJogos.length
        )
      : 120;

  return {
    points,
    edicoesComJogos,
    jogadoresDisponiveis,
    mediaPartidasEdicoes,
  };
}

