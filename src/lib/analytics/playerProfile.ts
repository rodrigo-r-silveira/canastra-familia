import {
  computeHallDaFama,
  type HallEdicao,
  type HallJogador,
  type HallRegistro,
} from "@/lib/analytics/hallDaFama";
import {
  calcularIdadeAtual,
  parseIsoDateParts,
} from "@/lib/analytics/demografiaDuelos";
import type { SexoJogador, StatusJogador } from "@/types/domain";

export interface PlayerProfileHeader {
  id: string;
  nome: string;
  apelido: string | null;
  iniciais: string;
  ativo: boolean;
  status: StatusJogador;
  sexo: SexoJogador | null;
  data_nascimento: string | null;
  idadeAtual: number | null;
  posicaoRankingHistorico: number | null;
}

export interface PlayerConquistas {
  ouros: number;
  pratas: number;
  bronzes: number;
  podios: number;
  pontosCampeonato: number;
  edicoesDisputadas: number;
  totalEdicoesHistoria: number;
  jogosCarreira: number;
  vitoriasCarreira: number;
  derrotasCarreira: number;
  aproveitamentoCarreira: number | null;
  cortes2014Plus: number;
  jogosPorCorte2014Plus: number | null;
}

export interface PlayerRecordesPessoais {
  melhorEdicaoPontos: {
    ano: number;
    campeonatoNome: string;
    pontos: number;
    posicao: number | null;
  } | null;
  melhorAproveitamento: {
    ano: number;
    campeonatoNome: string;
    aproveitamento: number;
    jogos: number;
    vitorias: number;
    elegivel: boolean;
  } | null;
  recordeCortesAno: {
    ano: number;
    campeonatoNome: string;
    cortes: number;
    jogos: number;
  } | null;
}

export interface PlayerTrajetoriaPoint {
  campeonato_id: string;
  ano: number;
  anoLabel: string;
  campeonatoNome: string;
  participou: boolean;
  pontos: number | null;
  posicao: number | null;
  jogos: number | null;
  vitorias: number | null;
  derrotas: number | null;
  aproveitamento: number | null;
  cortes: number | null; // null quando ano < 2014 ou não participou
  elegivel: boolean | null;
  semContagemJogos: boolean;
}

export interface PlayerRadarMetric {
  metrica: string;
  shortLabel: string;
  jogadorScore: number; // 0..100
  familiaScore: number; // 0..100
  jogadorValorTexto: string;
  familiaValorTexto: string;
}

export interface PlayerEdicaoCronologica {
  campeonato_id: string;
  ano: number;
  campeonatoNome: string;
  minimoJogos: number | null;
  participou: boolean;
  posicao: number | null;
  pontosCampeonato: number;
  jogos: number;
  vitorias: number;
  derrotas: number;
  aproveitamento: number | null;
  cortes: number | null; // null quando ano < 2014
  elegivel: boolean;
  semContagemJogos: boolean;
}

export interface PlayerProfileComputed {
  jogador: PlayerProfileHeader;
  conquistas: PlayerConquistas;
  recordes: PlayerRecordesPessoais;
  trajetoria: PlayerTrajetoriaPoint[];
  radarComparativo: PlayerRadarMetric[];
  cronologia: PlayerEdicaoCronologica[];
}

function extrairIniciais(nome: string): string {
  const parts = nome
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0);
  if (parts.length === 0) return "?";
  if (parts.length === 1) {
    return (parts[0] ?? "?").slice(0, 2).toUpperCase();
  }
  const first = parts[0]?.[0] ?? "";
  const last = parts[parts.length - 1]?.[0] ?? "";
  return `${first}${last}`.toUpperCase();
}

function clampScore(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  if (value > 100) return 100;
  return Number(value.toFixed(1));
}

export function computePlayerProfile(
  jogadorId: string,
  edicoes: HallEdicao[],
  jogadores: HallJogador[],
  registros: HallRegistro[],
  referenceDateIso: string
): PlayerProfileComputed | null {
  const jogBase = jogadores.find((j) => j.id === jogadorId);
  if (!jogBase) return null;

  // Calcula visão completa da história (2005–Atual, todos os jogadores) para estatísticas de carreira e média da família
  const hallFull = computeHallDaFama(edicoes, jogadores, registros, "all", false);
  const edicoesAsc = hallFull.edicoesFiltradas;
  const totalEdicoesHistoria = edicoesAsc.length;

  const summaryIdx = hallFull.jogadores.findIndex(
    (p) => p.jogador_id === jogadorId
  );
  const summary = summaryIdx >= 0 ? hallFull.jogadores[summaryIdx] ?? null : null;

  const hoje =
    parseIsoDateParts(referenceDateIso) ?? {
      year: new Date().getFullYear(),
      month: new Date().getMonth() + 1,
      day: new Date().getDate(),
    };
  const birthParts = parseIsoDateParts(jogBase.data_nascimento);
  const idadeAtual =
    jogBase.status === "ATIVO" && birthParts
      ? calcularIdadeAtual(birthParts, hoje)
      : null;

  const header: PlayerProfileHeader = {
    id: jogBase.id,
    nome: jogBase.nome,
    apelido: jogBase.apelido,
    iniciais: extrairIniciais(jogBase.nome),
    ativo: jogBase.ativo,
    status: jogBase.status,
    sexo: jogBase.sexo,
    data_nascimento: jogBase.data_nascimento,
    idadeAtual,
    posicaoRankingHistorico: summaryIdx >= 0 ? summaryIdx + 1 : null,
  };

  const conquistas: PlayerConquistas = {
    ouros: summary?.ouros ?? 0,
    pratas: summary?.pratas ?? 0,
    bronzes: summary?.bronzes ?? 0,
    podios: summary?.podios ?? 0,
    pontosCampeonato: summary?.pontosCampeonato ?? 0,
    edicoesDisputadas: summary?.edicoesParticipadas ?? 0,
    totalEdicoesHistoria,
    jogosCarreira: summary?.jogos ?? 0,
    vitoriasCarreira: summary?.vitorias ?? 0,
    derrotasCarreira: summary?.derrotas ?? 0,
    aproveitamentoCarreira: summary?.aproveitamento ?? null,
    cortes2014Plus: summary?.cortesEra ?? 0,
    jogosPorCorte2014Plus: summary?.jogosPorCorte ?? null,
  };

  // =========================================================================
  // Trajetória (2005 -> Atual) & Cronologia (Atual -> 2005)
  // =========================================================================
  const trajetoria: PlayerTrajetoriaPoint[] = edicoesAsc.map((ed) => {
    const cell = summary?.porEdicao[ed.id] ?? null;
    if (!cell) {
      return {
        campeonato_id: ed.id,
        ano: ed.ano,
        anoLabel: String(ed.ano),
        campeonatoNome: ed.nome,
        participou: false,
        pontos: null,
        posicao: null,
        jogos: null,
        vitorias: null,
        derrotas: null,
        aproveitamento: null,
        cortes: null,
        elegivel: null,
        semContagemJogos: false,
      };
    }

    const semContagemJogos = cell.jogos === 0 && cell.pontos_campeonato > 0;
    const aproveitamento =
      cell.jogos > 0
        ? Number(((cell.vitorias / cell.jogos) * 100).toFixed(2))
        : null;

    return {
      campeonato_id: ed.id,
      ano: ed.ano,
      anoLabel: String(ed.ano),
      campeonatoNome: ed.nome,
      participou: true,
      pontos: cell.pontos_campeonato,
      posicao: cell.posicao,
      jogos: cell.jogos > 0 ? cell.jogos : null,
      vitorias: cell.jogos > 0 ? cell.vitorias : null,
      derrotas: cell.jogos > 0 ? cell.derrotas : null,
      aproveitamento,
      cortes: ed.ano >= 2014 ? cell.cortes : null,
      elegivel: cell.elegivel_ranking,
      semContagemJogos,
    };
  });

  const cronologia: PlayerEdicaoCronologica[] = [...edicoesAsc]
    .reverse()
    .map((ed) => {
      const cell = summary?.porEdicao[ed.id] ?? null;
      if (!cell) {
        return {
          campeonato_id: ed.id,
          ano: ed.ano,
          campeonatoNome: ed.nome,
          minimoJogos: ed.minimo_jogos,
          participou: false,
          posicao: null,
          pontosCampeonato: 0,
          jogos: 0,
          vitorias: 0,
          derrotas: 0,
          aproveitamento: null,
          cortes: null,
          elegivel: false,
          semContagemJogos: false,
        };
      }

      const semContagemJogos = cell.jogos === 0 && cell.pontos_campeonato > 0;
      const aproveitamento =
        cell.jogos > 0
          ? Number(((cell.vitorias / cell.jogos) * 100).toFixed(2))
          : null;

      return {
        campeonato_id: ed.id,
        ano: ed.ano,
        campeonatoNome: ed.nome,
        minimoJogos: ed.minimo_jogos,
        participou: true,
        posicao: cell.posicao,
        pontosCampeonato: cell.pontos_campeonato,
        jogos: cell.jogos,
        vitorias: cell.vitorias,
        derrotas: cell.derrotas,
        aproveitamento,
        cortes: ed.ano >= 2014 ? cell.cortes : null,
        elegivel: cell.elegivel_ranking,
        semContagemJogos,
      };
    });

  // =========================================================================
  // 3 Recordes Pessoais
  // =========================================================================
  const participacoes = cronologia.filter((c) => c.participou);

  // Recorde 1: Melhor Edição (Pontos)
  const comPontos = participacoes.filter((c) => c.pontosCampeonato > 0);
  comPontos.sort((a, b) => {
    if (b.pontosCampeonato !== a.pontosCampeonato) {
      return b.pontosCampeonato - a.pontosCampeonato;
    }
    const posA = a.posicao ?? 999;
    const posB = b.posicao ?? 999;
    if (posA !== posB) return posA - posB;
    return b.ano - a.ano;
  });
  const bestPts = comPontos[0] ?? null;

  // Recorde 2: Melhor Aproveitamento (prioriza edições elegíveis com jogos > 0; fallback para qualquer jogos > 0)
  const elegiveisComJogos = participacoes.filter(
    (c) => c.elegivel && c.jogos > 0 && c.aproveitamento !== null
  );
  const poolAprov =
    elegiveisComJogos.length > 0
      ? [...elegiveisComJogos]
      : participacoes.filter((c) => c.jogos > 0 && c.aproveitamento !== null);

  poolAprov.sort((a, b) => {
    const diff = (b.aproveitamento ?? 0) - (a.aproveitamento ?? 0);
    if (diff !== 0) return diff;
    if (b.jogos !== a.jogos) return b.jogos - a.jogos;
    return b.ano - a.ano;
  });
  const bestAprov = poolAprov[0] ?? null;

  // Recorde 3: Recorde de Cortes em 1 Ano (2014+)
  const comCortes = participacoes.filter(
    (c) => c.ano >= 2014 && c.cortes !== null && c.cortes > 0
  );
  comCortes.sort((a, b) => {
    const cDiff = (b.cortes ?? 0) - (a.cortes ?? 0);
    if (cDiff !== 0) return cDiff;
    if (a.jogos !== b.jogos) return a.jogos - b.jogos;
    return b.ano - a.ano;
  });
  const bestCortes = comCortes[0] ?? null;

  const recordes: PlayerRecordesPessoais = {
    melhorEdicaoPontos: bestPts
      ? {
          ano: bestPts.ano,
          campeonatoNome: bestPts.campeonatoNome,
          pontos: bestPts.pontosCampeonato,
          posicao: bestPts.posicao,
        }
      : null,
    melhorAproveitamento: bestAprov
      ? {
          ano: bestAprov.ano,
          campeonatoNome: bestAprov.campeonatoNome,
          aproveitamento: bestAprov.aproveitamento ?? 0,
          jogos: bestAprov.jogos,
          vitorias: bestAprov.vitorias,
          elegivel: bestAprov.elegivel,
        }
      : null,
    recordeCortesAno: bestCortes
      ? {
          ano: bestCortes.ano,
          campeonatoNome: bestCortes.campeonatoNome,
          cortes: bestCortes.cortes ?? 0,
          jogos: bestCortes.jogos,
        }
      : null,
  };

  // =========================================================================
  // Gráfico 2: Jogador vs. Média dos Jogadores Elegíveis da Família (4 métricas 0..100)
  // =========================================================================
  const edicoes2014Ids = new Set(
    edicoesAsc.filter((e) => e.ano >= 2014).map((e) => e.id)
  );

  // Jogadores elegíveis da família = jogadores que alcançaram elegibilidade em pelo menos 1 edição
  const elegiveisFamilia = hallFull.jogadores.filter((p) =>
    Object.values(p.porEdicao).some((cell) => cell.elegivel_ranking)
  );
  const baseFamilia =
    elegiveisFamilia.length > 0 ? elegiveisFamilia : hallFull.jogadores;

  function calcCortesPorEdicao2014(
    porEdicao: Record<string, { cortes: number }> | undefined
  ): number {
    if (!porEdicao) return 0;
    let edCount = 0;
    let totalCortes = 0;
    edicoes2014Ids.forEach((edId) => {
      const cell = porEdicao[edId];
      if (cell) {
        edCount += 1;
        totalCortes += cell.cortes;
      }
    });
    return edCount > 0 ? totalCortes / edCount : 0;
  }

  // 1. Aproveitamento (%)
  const famJogosSum = baseFamilia.reduce((s, p) => s + p.jogos, 0);
  const famVitoriasSum = baseFamilia.reduce((s, p) => s + p.vitorias, 0);
  const famAprovPct =
    famJogosSum > 0 ? (famVitoriasSum / famJogosSum) * 100 : 0;
  const jogAprovPct = conquistas.aproveitamentoCarreira ?? 0;

  // 2. Média de Pontos por Edição disputada
  const famPtsPorEdValues = baseFamilia.map((p) =>
    p.edicoesParticipadas > 0 ? p.pontosCampeonato / p.edicoesParticipadas : 0
  );
  const famPtsPorEdAvg =
    famPtsPorEdValues.length > 0
      ? famPtsPorEdValues.reduce((s, v) => s + v, 0) / famPtsPorEdValues.length
      : 0;
  const maxPtsPorEd = Math.max(
    1,
    ...hallFull.jogadores.map((p) =>
      p.edicoesParticipadas > 0 ? p.pontosCampeonato / p.edicoesParticipadas : 0
    )
  );
  const jogPtsPorEd =
    conquistas.edicoesDisputadas > 0
      ? conquistas.pontosCampeonato / conquistas.edicoesDisputadas
      : 0;

  // 3. Assiduidade (% de edições disputadas)
  const famAssidAvg =
    baseFamilia.length > 0 && totalEdicoesHistoria > 0
      ? (baseFamilia.reduce((s, p) => s + p.edicoesParticipadas, 0) /
          (baseFamilia.length * totalEdicoesHistoria)) *
        100
      : 0;
  const jogAssidPct =
    totalEdicoesHistoria > 0
      ? (conquistas.edicoesDisputadas / totalEdicoesHistoria) * 100
      : 0;

  // 4. Frequência de Cortes (2014+) — média de cortes por edição disputada a partir de 2014
  const famCortesRates = baseFamilia
    .filter((p) =>
      Object.keys(p.porEdicao).some((edId) => edicoes2014Ids.has(edId))
    )
    .map((p) => calcCortesPorEdicao2014(p.porEdicao));
  const famCortesAvg =
    famCortesRates.length > 0
      ? famCortesRates.reduce((s, v) => s + v, 0) / famCortesRates.length
      : 0;
  const maxCortesRate = Math.max(
    1,
    ...hallFull.jogadores.map((p) => calcCortesPorEdicao2014(p.porEdicao))
  );
  const jogCortesRate = calcCortesPorEdicao2014(summary?.porEdicao);

  const radarComparativo: PlayerRadarMetric[] = [
    {
      metrica: "Aproveitamento (%)",
      shortLabel: "Aproveitamento",
      jogadorScore: clampScore(jogAprovPct),
      familiaScore: clampScore(famAprovPct),
      jogadorValorTexto:
        conquistas.aproveitamentoCarreira !== null
          ? `${conquistas.aproveitamentoCarreira.toFixed(1).replace(".", ",")}%`
          : "—",
      familiaValorTexto: `${famAprovPct.toFixed(1).replace(".", ",")}%`,
    },
    {
      metrica: "Média Pts / Edição",
      shortLabel: "Pts / Edição",
      jogadorScore: clampScore((jogPtsPorEd / maxPtsPorEd) * 100),
      familiaScore: clampScore((famPtsPorEdAvg / maxPtsPorEd) * 100),
      jogadorValorTexto: `${jogPtsPorEd.toFixed(1).replace(".", ",")} pts`,
      familiaValorTexto: `${famPtsPorEdAvg.toFixed(1).replace(".", ",")} pts`,
    },
    {
      metrica: "Assiduidade (% Edições)",
      shortLabel: "Assiduidade",
      jogadorScore: clampScore(jogAssidPct),
      familiaScore: clampScore(famAssidAvg),
      jogadorValorTexto: `${jogAssidPct.toFixed(0)}% (${conquistas.edicoesDisputadas}/${totalEdicoesHistoria})`,
      familiaValorTexto: `${famAssidAvg.toFixed(0)}%`,
    },
    {
      metrica: "Cortes / Edição (2014+)",
      shortLabel: "Cortes (2014+)",
      jogadorScore: clampScore((jogCortesRate / maxCortesRate) * 100),
      familiaScore: clampScore((famCortesAvg / maxCortesRate) * 100),
      jogadorValorTexto: `${jogCortesRate.toFixed(1).replace(".", ",")}/ed`,
      familiaValorTexto: `${famCortesAvg.toFixed(1).replace(".", ",")}/ed`,
    },
  ];

  return {
    jogador: header,
    conquistas,
    recordes,
    trajetoria,
    radarComparativo,
    cronologia,
  };
}

