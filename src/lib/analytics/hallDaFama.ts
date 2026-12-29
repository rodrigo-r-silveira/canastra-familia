import type { SexoJogador, StatusJogador } from "@/types/domain";

export type PeriodoFiltro = "all" | "modern" | "cortes";

export interface HallEdicao {
  id: string;
  nome: string;
  ano: number;
  status: "ATIVO" | "FINALIZADO";
  origem: "SISTEMA" | "IMPORTADO";
  minimo_jogos: number | null;
  total_partidas_finalizadas?: number | null;
}

export interface HallJogador {
  id: string;
  nome: string;
  apelido: string | null;
  ativo: boolean;
  status: StatusJogador;
  sexo: SexoJogador | null;
  data_nascimento: string | null;
}

export interface HallRegistro {
  campeonato_id: string;
  jogador_id: string;
  posicao: number | null;
  jogos: number;
  vitorias: number;
  derrotas: number;
  cortes: number;
  pontos_campeonato: number | null;
  elegivel_ranking: boolean | null;
}

export interface HallEdicaoCell {
  campeonato_id: string;
  ano: number;
  campeonato_nome: string;
  posicao: number | null;
  jogos: number;
  vitorias: number;
  derrotas: number;
  cortes: number;
  pontos_campeonato: number;
  elegivel_ranking: boolean;
}

export interface HallPlayerSummary {
  jogador_id: string;
  nome: string;
  apelido: string | null;
  ativo: boolean;
  status: StatusJogador;
  sexo: SexoJogador | null;
  data_nascimento: string | null;
  edicoesParticipadas: number;
  ouros: number;
  pratas: number;
  bronzes: number;
  podios: number;
  pontosCampeonato: number;
  jogos: number;
  vitorias: number;
  derrotas: number;
  aproveitamento: number | null;
  cortesEra: number;
  jogosEraCortes: number;
  jogosPorCorte: number | null;
  porEdicao: Record<string, HallEdicaoCell>;
}

export interface HallKpiPlayerRef {
  id: string;
  nome: string;
}

export interface HallKpis {
  totalEdicoes: number;
  anoInicio: number | null;
  anoFim: number | null;
  maiorCampeao: {
    nomes: string[];
    jogadores: HallKpiPlayerRef[];
    ouros: number;
  };
  liderPontos: {
    nomes: string[];
    jogadores: HallKpiPlayerRef[];
    pontos: number;
  };
  reiRainhaCorte: {
    nomes: string[];
    jogadores: HallKpiPlayerRef[];
    cortes: number;
    label: string;
  };
}

export interface CorridaPontosRow {
  ano: number;
  anoLabel: string;
  edicaoId: string;
  [jogadorId: string]: number | string;
}

export interface MedalhasRow {
  jogador_id: string;
  nome: string;
  ouro: number;
  prata: number;
  bronze: number;
  podios: number;
}

export interface ScatterPlayerPoint {
  jogador_id: string;
  nome: string;
  ativo: boolean;
  status: StatusJogador;
  jogos: number;
  vitorias: number;
  derrotas: number;
  aproveitamento: number;
  cortes: number;
  tamanho: number;
}

export interface CortadorRow {
  jogador_id: string;
  nome: string;
  cortes: number;
  jogosEraCortes: number;
  jogosPorCorte: number | null;
}

export interface HallDaFamaComputed {
  edicoesFiltradas: HallEdicao[];
  jogadores: HallPlayerSummary[];
  kpis: HallKpis;
  corridaData: CorridaPontosRow[];
  medalhasData: MedalhasRow[];
  scatterData: ScatterPlayerPoint[];
  mediaJogosFamilia: number;
  cortadoresData: CortadorRow[];
}

export function filterEdicoesByPeriodo(
  edicoes: HallEdicao[],
  periodo: PeriodoFiltro
): HallEdicao[] {
  const sorted = [...edicoes].sort((a, b) =>
    a.ano !== b.ano ? a.ano - b.ano : a.nome.localeCompare(b.nome, "pt-BR")
  );
  if (periodo === "modern") {
    return sorted.filter((e) => e.ano >= 2009);
  }
  if (periodo === "cortes") {
    return sorted.filter((e) => e.ano >= 2014);
  }
  return sorted;
}

/**
 * Critério oficial de desempate da Classificação Consolidada:
 * Pontos (DESC) > Percentual (DESC) > Número de jogos (DESC) > Maior idade (data_nascimento ASC) > Nome (ASC)
 */
export function compareHallConsolidadoDesempate(
  a: Pick<
    HallPlayerSummary,
    "pontosCampeonato" | "aproveitamento" | "jogos" | "data_nascimento" | "nome"
  >,
  b: Pick<
    HallPlayerSummary,
    "pontosCampeonato" | "aproveitamento" | "jogos" | "data_nascimento" | "nome"
  >
): number {
  if (b.pontosCampeonato !== a.pontosCampeonato) {
    return b.pontosCampeonato - a.pontosCampeonato;
  }

  const apA = a.aproveitamento ?? -1;
  const apB = b.aproveitamento ?? -1;
  if (apB !== apA) return apB - apA;

  if (b.jogos !== a.jogos) return b.jogos - a.jogos;

  // Maior idade = data de nascimento mais antiga (string ISO YYYY-MM-DD menor); nulos por último
  const nascA = a.data_nascimento ?? "9999-12-31";
  const nascB = b.data_nascimento ?? "9999-12-31";
  if (nascA !== nascB) return nascA.localeCompare(nascB);

  return a.nome.localeCompare(b.nome, "pt-BR");
}

export function computeHallDaFama(
  edicoes: HallEdicao[],
  jogadoresBase: HallJogador[],
  registros: HallRegistro[],
  periodo: PeriodoFiltro,
  apenasAtivos: boolean
): HallDaFamaComputed {
  const edicoesFiltradas = filterEdicoesByPeriodo(edicoes, periodo);
  const edicaoById = new Map(edicoesFiltradas.map((e) => [e.id, e]));

  const jogadoresMap = new Map<string, HallJogador>();
  jogadoresBase.forEach((j) => {
    // Jogadores INATIVOS nunca entram em rankings (somente ATIVO e ★ LENDA ★)
    if (j.status === "INATIVO") return;
    if (!apenasAtivos || j.status === "ATIVO") {
      jogadoresMap.set(j.id, j);
    }
  });

  // Fallback de posição para campeonatos futuros nativos onde posicao não foi gravada em estatisticas_historicas
  const registrosPorCamp = new Map<string, HallRegistro[]>();
  registros.forEach((r) => {
    if (!edicaoById.has(r.campeonato_id)) return;
    const list = registrosPorCamp.get(r.campeonato_id) ?? [];
    list.push(r);
    registrosPorCamp.set(r.campeonato_id, list);
  });

  const inferredPosMap = new Map<string, number>();
  registrosPorCamp.forEach((list, campId) => {
    const hasExplicitPos = list.some((item) => item.posicao !== null);
    if (hasExplicitPos) return;
    const eligible = list
      .filter((item) => item.elegivel_ranking !== false && item.jogos > 0)
      .sort((a, b) => {
        const pctA = a.jogos > 0 ? a.vitorias / a.jogos : 0;
        const pctB = b.jogos > 0 ? b.vitorias / b.jogos : 0;
        if (pctB !== pctA) return pctB - pctA;
        return b.vitorias - a.vitorias;
      });
    eligible.forEach((item, idx) => {
      inferredPosMap.set(`${campId}:${item.jogador_id}`, idx + 1);
    });
  });

  // Agrega por jogador respeitando rigorosamente as 4 regras matemáticas
  const accMap = new Map<string, HallPlayerSummary>();

  registros.forEach((r) => {
    const edicao = edicaoById.get(r.campeonato_id);
    if (!edicao) return;
    const jog = jogadoresMap.get(r.jogador_id);
    if (!jog) return;

    let acc = accMap.get(jog.id);
    if (!acc) {
      acc = {
        jogador_id: jog.id,
        nome: jog.nome,
        apelido: jog.apelido,
        ativo: jog.ativo,
        status: jog.status,
        sexo: jog.sexo,
        data_nascimento: jog.data_nascimento,
        edicoesParticipadas: 0,
        ouros: 0,
        pratas: 0,
        bronzes: 0,
        podios: 0,
        pontosCampeonato: 0,
        jogos: 0,
        vitorias: 0,
        derrotas: 0,
        aproveitamento: null,
        cortesEra: 0,
        jogosEraCortes: 0,
        jogosPorCorte: null,
        porEdicao: {},
      };
      accMap.set(jog.id, acc);
    }

    const posEfetiva =
      r.posicao ?? inferredPosMap.get(`${r.campeonato_id}:${r.jogador_id}`) ?? null;
    const ptsCamp = r.pontos_campeonato ?? 0;
    const elegivel = r.elegivel_ranking ?? true;

    acc.edicoesParticipadas += 1;
    acc.pontosCampeonato += ptsCamp;

    // Regra 3: Posições 1, 2 e 3 (suporta empates naturalmente)
    if (posEfetiva === 1) acc.ouros += 1;
    if (posEfetiva === 2) acc.pratas += 1;
    if (posEfetiva === 3) acc.bronzes += 1;

    // Regra 1: Somar jogos e vitórias APENAS de edições onde jogos > 0 (exclui 2005-2008 do denominador)
    if (r.jogos > 0) {
      acc.jogos += r.jogos;
      acc.vitorias += r.vitorias;
      acc.derrotas += Math.max(0, r.jogos - r.vitorias);
    }

    // Regra 2: Cortes e eficiência de cortes apenas para edições com ano >= 2014
    if (edicao.ano >= 2014) {
      acc.cortesEra += Math.max(0, r.cortes);
      if (r.jogos > 0) {
        acc.jogosEraCortes += r.jogos;
      }
    }

    acc.porEdicao[edicao.id] = {
      campeonato_id: edicao.id,
      ano: edicao.ano,
      campeonato_nome: edicao.nome,
      posicao: posEfetiva,
      jogos: r.jogos,
      vitorias: r.vitorias,
      derrotas: Math.max(0, r.jogos - r.vitorias),
      cortes: edicao.ano >= 2014 ? Math.max(0, r.cortes) : 0,
      pontos_campeonato: ptsCamp,
      elegivel_ranking: elegivel,
    };
  });

  // Finaliza métricas derivadas e ordenação oficial: Pontos > % > Jogos > Maior idade > Nome
  const jogadores = Array.from(accMap.values())
    .map((p) => {
      const podios = p.ouros + p.pratas + p.bronzes;
      const aproveitamento =
        p.jogos > 0 ? Number(((p.vitorias / p.jogos) * 100).toFixed(2)) : null;
      const jogosPorCorte =
        p.cortesEra > 0 && p.jogosEraCortes > 0
          ? Number((p.jogosEraCortes / p.cortesEra).toFixed(1))
          : null;
      return {
        ...p,
        podios,
        aproveitamento,
        jogosPorCorte,
      };
    })
    .sort(compareHallConsolidadoDesempate);

  // KPIs
  const maxOuros = jogadores.reduce((m, p) => Math.max(m, p.ouros), 0);
  const campeoes =
    maxOuros > 0 ? jogadores.filter((p) => p.ouros === maxOuros) : [];

  const maxPts = jogadores.reduce((m, p) => Math.max(m, p.pontosCampeonato), 0);
  const lideresPts =
    maxPts > 0 ? jogadores.filter((p) => p.pontosCampeonato === maxPts) : [];

  const maxCortes = jogadores.reduce((m, p) => Math.max(m, p.cortesEra), 0);
  const lideresCortes =
    maxCortes > 0 ? jogadores.filter((p) => p.cortesEra === maxCortes) : [];

  let corteLabel = "Rei / Rainha do Corte";
  if (lideresCortes.length === 1) {
    const sexoLider = lideresCortes[0]?.sexo;
    if (sexoLider === "F") corteLabel = "Rainha do Corte";
    else if (sexoLider === "M") corteLabel = "Rei do Corte";
  }

  const kpis: HallKpis = {
    totalEdicoes: edicoesFiltradas.length,
    anoInicio: edicoesFiltradas[0]?.ano ?? null,
    anoFim: edicoesFiltradas[edicoesFiltradas.length - 1]?.ano ?? null,
    maiorCampeao: {
      nomes: campeoes.map((c) => c.nome),
      jogadores: campeoes.map((c) => ({ id: c.jogador_id, nome: c.nome })),
      ouros: maxOuros,
    },
    liderPontos: {
      nomes: lideresPts.map((l) => l.nome),
      jogadores: lideresPts.map((l) => ({ id: l.jogador_id, nome: l.nome })),
      pontos: maxPts,
    },
    reiRainhaCorte: {
      nomes: lideresCortes.map((l) => l.nome),
      jogadores: lideresCortes.map((l) => ({ id: l.jogador_id, nome: l.nome })),
      cortes: maxCortes,
      label: corteLabel,
    },
  };

  // Dados Aba 1.1: Corrida Acumulada de Pontos
  const runningTotals = new Map<string, number>();
  jogadores.forEach((j) => runningTotals.set(j.jogador_id, 0));

  const corridaData: CorridaPontosRow[] = edicoesFiltradas.map((ed) => {
    const row: CorridaPontosRow = {
      ano: ed.ano,
      anoLabel: String(ed.ano),
      edicaoId: ed.id,
    };
    jogadores.forEach((j) => {
      const cell = j.porEdicao[ed.id];
      const next = (runningTotals.get(j.jogador_id) ?? 0) + (cell?.pontos_campeonato ?? 0);
      runningTotals.set(j.jogador_id, next);
      row[j.jogador_id] = next;
    });
    return row;
  });

  // Dados Aba 1.2: Quadro de Medalhas & Títulos (ordenado por Ouros DESC, Pódios DESC)
  const medalhasData: MedalhasRow[] = jogadores
    .filter((j) => j.podios > 0)
    .sort((a, b) => {
      if (b.ouros !== a.ouros) return b.ouros - a.ouros;
      if (b.podios !== a.podios) return b.podios - a.podios;
      if (b.pratas !== a.pratas) return b.pratas - a.pratas;
      if (b.bronzes !== a.bronzes) return b.bronzes - a.bronzes;
      return b.pontosCampeonato - a.pontosCampeonato;
    })
    .map((j) => ({
      jogador_id: j.jogador_id,
      nome: j.nome,
      ouro: j.ouros,
      prata: j.pratas,
      bronze: j.bronzes,
      podios: j.podios,
    }));

  // Dados Aba 2.1: Scatter "Fominha vs. Letal" (apenas jogadores com jogos > 0)
  const scatterData: ScatterPlayerPoint[] = jogadores
    .filter((j) => j.jogos > 0 && j.aproveitamento !== null)
    .map((j) => ({
      jogador_id: j.jogador_id,
      nome: j.nome,
      ativo: j.ativo,
      status: j.status,
      jogos: j.jogos,
      vitorias: j.vitorias,
      derrotas: j.derrotas,
      aproveitamento: j.aproveitamento ?? 0,
      cortes: j.cortesEra,
      tamanho: Math.max(1, j.cortesEra),
    }));

  const mediaJogosFamilia =
    scatterData.length > 0
      ? Math.round(
          scatterData.reduce((sum, p) => sum + p.jogos, 0) / scatterData.length
        )
      : 0;

  // Dados Aba 2.2: Top Cortadores & Eficiência (ano >= 2014)
  const cortadoresData: CortadorRow[] = jogadores
    .filter((j) => j.cortesEra > 0)
    .sort((a, b) => {
      if (b.cortesEra !== a.cortesEra) return b.cortesEra - a.cortesEra;
      const efA = a.jogosPorCorte ?? 9999;
      const efB = b.jogosPorCorte ?? 9999;
      return efA - efB;
    })
    .slice(0, 14)
    .map((j) => ({
      jogador_id: j.jogador_id,
      nome: j.nome,
      cortes: j.cortesEra,
      jogosEraCortes: j.jogosEraCortes,
      jogosPorCorte: j.jogosPorCorte,
    }));

  return {
    edicoesFiltradas,
    jogadores,
    kpis,
    corridaData,
    medalhasData,
    scatterData,
    mediaJogosFamilia,
    cortadoresData,
  };
}

