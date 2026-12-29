import type { RankingEntry } from "@/types/domain";

export interface JogadorRef {
  id: string;
  nome: string;
  apelido: string | null;
}

export interface CorteGranular {
  jogador_id: string | null;
  pontos_corte: number;
}

export interface TimeGranular {
  id: string;
  numero_time: 1 | 2;
  nome: string;
  total_pontos: number;
  jogadores: JogadorRef[];
  cortes: CorteGranular[];
}

export interface PartidaGranular {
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
  times: TimeGranular[];
}

export interface EdicaoKpis {
  partidasDisputadas: number;
  partidasAoVivo: number;
  totalPontosMesa: number;
  maiorPlacarJogo: {
    pontos: number;
    timeNome: string;
    jogadores: JogadorRef[];
    dataPartida: string;
    viewKey: string;
  } | null;
  liderCortes: {
    jogadores: { id: string; nome: string }[];
    cortes: number;
  } | null;
}

export interface EvolucaoDisputaRow {
  indice: number;
  label: string;
  dataPartida: string;
  [metricKey: string]: number | string | null;
}

export interface EvolucaoCompetidor {
  jogador_id: string;
  nome: string;
  jogos: number;
  vitorias: number;
  aproveitamento: number;
  elegivel: boolean;
}

export interface TrioStats {
  trioKey: string;
  jogadores: JogadorRef[];
  nomesLabel: string;
  jogos: number;
  vitorias: number;
  derrotas: number;
  aproveitamento: number;
  totalPontos: number;
  mediaPontos: number;
  melhorPlacar: number;
  cortes: number;
}

export interface TriosDestaques {
  maisVencedor: TrioStats | null;
  maisAzarado: TrioStats | null;
  maquinaPontos: TrioStats | null;
  totalTriosNoFiltro: number;
}

export interface MargemVitoriaBucket {
  faixa: string;
  shortLabel: string;
  descricao: string;
  quantidade: number;
  cor: string;
}

export interface MargemDestaquePartida {
  diferenca: number;
  vencedorLabel: string;
  perdedorLabel: string;
  placarVencedor: number;
  placarPerdedor: number;
  dataPartida: string;
  viewKey: string;
}

export interface MargemVitoriaResumo {
  chocolate: MargemDestaquePartida | null;
  noDetalhe: MargemDestaquePartida | null;
  mediaDiferenca: number | null;
}

export interface DuracaoPartidaRow {
  indice: number;
  label: string;
  duracaoMinutos: number;
  duracaoSegundos: number;
  dataPartida: string;
  time1Label: string;
  time2Label: string;
  placar: string;
  viewKey: string;
}

export interface DuracaoPartidasResumo {
  rows: DuracaoPartidaRow[];
  mediaSegundos: number | null;
  mediaMinutos: number | null;
  maisRapida: DuracaoPartidaRow | null;
  maisLonga: DuracaoPartidaRow | null;
}

export interface CortadorEdicaoRow {
  jogador_id: string;
  nome: string;
  cortes: number;
  jogos: number;
}

export interface EdicaoDashboardComputed {
  kpis: EdicaoKpis;
  evolucaoCompetidores: EvolucaoCompetidor[];
  evolucaoPctData: EvolucaoDisputaRow[];
  evolucaoSaldoData: EvolucaoDisputaRow[];
  trios: TrioStats[];
  margensVitoria: MargemVitoriaBucket[];
  margemResumo: MargemVitoriaResumo;
  duracaoResumo: DuracaoPartidasResumo;
  cortadoresEdicao: CortadorEdicaoRow[];
  partidasRecentes: PartidaGranular[];
}

export interface ParceiroStat {
  jogador_id: string;
  nome: string;
  jogosJuntos: number;
  vitoriasJuntos: number;
  derrotasJuntos: number;
  aproveitamento: number;
}

export interface CarrascoStat {
  jogador_id: string;
  nome: string;
  jogosContra: number;
  derrotasParaEle: number;
  vitoriasContraEle: number;
  taxaDerrota: number;
}

export interface SinergiaJogadorDetalhe {
  jogador_id: string;
  nome: string;
  jogosJuntos: number;
  vitoriasJuntos: number;
  derrotasJuntos: number;
  aproveitamentoJuntos: number | null;
  jogosContra: number;
  vitoriasContra: number;
  derrotasContra: number;
  aproveitamentoContra: number | null;
}

export interface PlayerSynergyComputed {
  totalPartidasAnalisadas: number;
  parceirosSorte: ParceiroStat[];
  parceirosZica: ParceiroStat[];
  maiorCarrasco: CarrascoStat | null;
  todosRelacionamentos: SinergiaJogadorDetalhe[];
}

export function normalizeTrioKey(jogadores: ReadonlyArray<JogadorRef>): {
  key: string;
  sorted: JogadorRef[];
} {
  const sorted = [...jogadores].sort((a, b) => a.id.localeCompare(b.id));
  return {
    key: sorted.map((j) => j.id).join("|"),
    sorted,
  };
}

export function computeTrios(
  partidasFinalizadas: ReadonlyArray<PartidaGranular>
): TrioStats[] {
  const map = new Map<
    string,
    {
      trioKey: string;
      jogadores: JogadorRef[];
      jogos: number;
      vitorias: number;
      derrotas: number;
      totalPontos: number;
      melhorPlacar: number;
      cortes: number;
    }
  >();

  for (const p of partidasFinalizadas) {
    if (p.status !== "FINALIZADA" || p.time_vencedor_numero === null) continue;

    for (const time of p.times) {
      if (time.jogadores.length === 0) continue;
      const { key, sorted } = normalizeTrioKey(time.jogadores);
      const venceu = p.time_vencedor_numero === time.numero_time;
      const cortesNoTime = time.cortes.filter((c) => c.pontos_corte > 0).length;

      let acc = map.get(key);
      if (!acc) {
        // Ordena nomes alfabeticamente para exibição limpa e consistente
        const sortedForDisplay = [...sorted].sort((a, b) =>
          a.nome.localeCompare(b.nome, "pt-BR")
        );
        acc = {
          trioKey: key,
          jogadores: sortedForDisplay,
          jogos: 0,
          vitorias: 0,
          derrotas: 0,
          totalPontos: 0,
          melhorPlacar: 0,
          cortes: 0,
        };
        map.set(key, acc);
      }

      acc.jogos += 1;
      if (venceu) acc.vitorias += 1;
      else acc.derrotas += 1;
      acc.totalPontos += time.total_pontos;
      if (time.total_pontos > acc.melhorPlacar) {
        acc.melhorPlacar = time.total_pontos;
      }
      acc.cortes += cortesNoTime;
    }
  }

  return Array.from(map.values())
    .map((t) => ({
      trioKey: t.trioKey,
      jogadores: t.jogadores,
      nomesLabel: t.jogadores.map((j) => j.nome).join(" · "),
      jogos: t.jogos,
      vitorias: t.vitorias,
      derrotas: t.derrotas,
      aproveitamento:
        t.jogos > 0 ? Number(((t.vitorias / t.jogos) * 100).toFixed(1)) : 0,
      totalPontos: t.totalPontos,
      mediaPontos: t.jogos > 0 ? Math.round(t.totalPontos / t.jogos) : 0,
      melhorPlacar: t.melhorPlacar,
      cortes: t.cortes,
    }))
    .sort((a, b) => {
      if (b.vitorias !== a.vitorias) return b.vitorias - a.vitorias;
      if (b.aproveitamento !== a.aproveitamento) {
        return b.aproveitamento - a.aproveitamento;
      }
      return b.mediaPontos - a.mediaPontos;
    });
}

export function computeTriosDestaques(
  trios: ReadonlyArray<TrioStats>,
  minJogos: number
): TriosDestaques {
  const elegiveis = trios.filter((t) => t.jogos >= minJogos);
  if (elegiveis.length === 0) {
    return {
      maisVencedor: null,
      maisAzarado: null,
      maquinaPontos: null,
      totalTriosNoFiltro: 0,
    };
  }

  const maisVencedor =
    [...elegiveis]
      .filter((t) => t.vitorias > 0)
      .sort((a, b) => {
        if (b.aproveitamento !== a.aproveitamento) {
          return b.aproveitamento - a.aproveitamento;
        }
        if (b.vitorias !== a.vitorias) return b.vitorias - a.vitorias;
        return b.mediaPontos - a.mediaPontos;
      })[0] ?? null;

  const maisAzarado =
    [...elegiveis]
      .filter((t) => t.derrotas > 0)
      .sort((a, b) => {
        if (b.derrotas !== a.derrotas) return b.derrotas - a.derrotas;
        if (a.aproveitamento !== b.aproveitamento) {
          return a.aproveitamento - b.aproveitamento;
        }
        return b.jogos - a.jogos;
      })[0] ?? null;

  const maquinaPontos =
    [...elegiveis].sort((a, b) => {
      if (b.mediaPontos !== a.mediaPontos) return b.mediaPontos - a.mediaPontos;
      if (b.melhorPlacar !== a.melhorPlacar) {
        return b.melhorPlacar - a.melhorPlacar;
      }
      return b.jogos - a.jogos;
    })[0] ?? null;

  return {
    maisVencedor,
    maisAzarado,
    maquinaPontos,
    totalTriosNoFiltro: elegiveis.length,
  };
}

export function computeEdicaoDashboard(
  partidasEdicao: ReadonlyArray<PartidaGranular>,
  rankingGeral: ReadonlyArray<RankingEntry>,
  totalPartidasFallback: number
): EdicaoDashboardComputed {
  const finalizadas = partidasEdicao.filter((p) => p.status === "FINALIZADA");
  const aoVivoCount = partidasEdicao.filter(
    (p) => p.status === "EM_ANDAMENTO"
  ).length;

  // Ordenação cronológica crescente para gráficos de evolução
  const finalizadasAsc = [...finalizadas].sort((a, b) => {
    if (a.data_partida !== b.data_partida) {
      return a.data_partida.localeCompare(b.data_partida);
    }
    const tA = Date.parse(a.finalizada_em ?? a.iniciada_em);
    const tB = Date.parse(b.finalizada_em ?? b.iniciada_em);
    return (Number.isNaN(tA) ? 0 : tA) - (Number.isNaN(tB) ? 0 : tB);
  });

  // 1. KPIs da Edição
  let totalPontosMesa = 0;
  let maiorPlacarJogo: EdicaoKpis["maiorPlacarJogo"] = null;

  for (const p of finalizadas) {
    for (const t of p.times) {
      totalPontosMesa += t.total_pontos;
      if (!maiorPlacarJogo || t.total_pontos > maiorPlacarJogo.pontos) {
        maiorPlacarJogo = {
          pontos: t.total_pontos,
          timeNome: t.nome,
          jogadores: t.jogadores,
          dataPartida: p.data_partida,
          viewKey: p.view_key,
        };
      }
    }
  }

  // Líder de cortes (via rankingGeral para cobrir tanto edições nativas quanto históricas)
  const maxCortes = rankingGeral.reduce((m, r) => Math.max(m, r.cortes), 0);
  const liderCortes: EdicaoKpis["liderCortes"] =
    maxCortes > 0
      ? {
          jogadores: rankingGeral
            .filter((r) => r.cortes === maxCortes)
            .map((r) => ({ id: r.jogador_id, nome: r.nome })),
          cortes: maxCortes,
        }
      : null;

  const kpis: EdicaoKpis = {
    partidasDisputadas:
      finalizadas.length > 0 ? finalizadas.length : totalPartidasFallback,
    partidasAoVivo: aoVivoCount,
    totalPontosMesa,
    maiorPlacarJogo,
    liderCortes,
  };

  // 2. Evolução da Disputa (partida a partida)
  const playerMap = new Map<
    string,
    { nome: string; jogos: number; vitorias: number }
  >();

  // Identifica todos os participantes das partidas finalizadas
  for (const p of finalizadasAsc) {
    for (const t of p.times) {
      for (const j of t.jogadores) {
        if (!playerMap.has(j.id)) {
          playerMap.set(j.id, { nome: j.nome, jogos: 0, vitorias: 0 });
        }
      }
    }
  }

  const evolucaoPctData: EvolucaoDisputaRow[] = [];
  const evolucaoSaldoData: EvolucaoDisputaRow[] = [];

  finalizadasAsc.forEach((p, idx) => {
    if (p.time_vencedor_numero !== null) {
      for (const t of p.times) {
        const venceu = t.numero_time === p.time_vencedor_numero;
        for (const j of t.jogadores) {
          const st = playerMap.get(j.id);
          if (st) {
            st.jogos += 1;
            if (venceu) st.vitorias += 1;
          }
        }
      }
    }

    const num = idx + 1;
    const pctRow: EvolucaoDisputaRow = {
      indice: num,
      label: `J${num}`,
      dataPartida: p.data_partida,
    };
    const saldoRow: EvolucaoDisputaRow = {
      indice: num,
      label: `J${num}`,
      dataPartida: p.data_partida,
    };

    playerMap.forEach((st, jogId) => {
      if (st.jogos > 0) {
        pctRow[jogId] = Number(((st.vitorias / st.jogos) * 100).toFixed(1));
        saldoRow[jogId] = st.vitorias - (st.jogos - st.vitorias);
      } else {
        pctRow[jogId] = null;
        saldoRow[jogId] = null;
      }
    });

    evolucaoPctData.push(pctRow);
    evolucaoSaldoData.push(saldoRow);
  });

  const rankingInfoMap = new Map(
    rankingGeral.map((r, idx) => [
      r.jogador_id,
      {
        elegivel: r.elegivel_ranking !== false,
        rankIdx: idx,
      },
    ])
  );

  const evolucaoCompetidores: EvolucaoCompetidor[] = Array.from(
    playerMap.entries()
  )
    .filter(
      ([jogador_id]) =>
        rankingInfoMap.size === 0 || rankingInfoMap.has(jogador_id)
    )
    .map(([jogador_id, st]) => ({
      jogador_id,
      nome: st.nome,
      jogos: st.jogos,
      vitorias: st.vitorias,
      aproveitamento:
        st.jogos > 0 ? Number(((st.vitorias / st.jogos) * 100).toFixed(1)) : 0,
      elegivel: rankingInfoMap.get(jogador_id)?.elegivel ?? true,
    }))
    .sort((a, b) => {
      if (a.elegivel !== b.elegivel) return a.elegivel ? -1 : 1;
      const rankA = rankingInfoMap.get(a.jogador_id)?.rankIdx;
      const rankB = rankingInfoMap.get(b.jogador_id)?.rankIdx;
      if (rankA !== undefined && rankB !== undefined && rankA !== rankB) {
        return rankA - rankB;
      }
      if (b.aproveitamento !== a.aproveitamento) {
        return b.aproveitamento - a.aproveitamento;
      }
      if (b.jogos !== a.jogos) return b.jogos - a.jogos;
      if (b.vitorias !== a.vitorias) return b.vitorias - a.vitorias;
      return a.nome.localeCompare(b.nome, "pt-BR");
    });

  // 3. Trios 3x3
  const trios = computeTrios(finalizadas);

  // 4. Distribuição de Margem de Vitória + Destaques (Chocolate, No detalhe, Média)
  let apertadas = 0;
  let equilibradas = 0;
  let tranquilas = 0;
  let lavadas = 0;
  let somaDiferencas = 0;
  let countDiferencas = 0;
  let chocolate: MargemDestaquePartida | null = null;
  let noDetalhe: MargemDestaquePartida | null = null;

  for (const p of finalizadasAsc) {
    const t1 = p.times.find((t) => t.numero_time === 1);
    const t2 = p.times.find((t) => t.numero_time === 2);
    if (!t1 || !t2) continue;
    const diff = Math.abs(t1.total_pontos - t2.total_pontos);
    somaDiferencas += diff;
    countDiferencas += 1;

    if (diff < 1000) apertadas += 1;
    else if (diff < 2500) equilibradas += 1;
    else if (diff < 4000) tranquilas += 1;
    else lavadas += 1;

    const vencedor =
      p.time_vencedor_numero === 1
        ? t1
        : p.time_vencedor_numero === 2
        ? t2
        : t1.total_pontos >= t2.total_pontos
        ? t1
        : t2;
    const perdedor = vencedor.numero_time === 1 ? t2 : t1;

    const destaque: MargemDestaquePartida = {
      diferenca: diff,
      vencedorLabel:
        vencedor.jogadores.length > 0
          ? vencedor.jogadores.map((j) => j.nome).join(" · ")
          : vencedor.nome,
      perdedorLabel:
        perdedor.jogadores.length > 0
          ? perdedor.jogadores.map((j) => j.nome).join(" · ")
          : perdedor.nome,
      placarVencedor: vencedor.total_pontos,
      placarPerdedor: perdedor.total_pontos,
      dataPartida: p.data_partida,
      viewKey: p.view_key,
    };

    if (!chocolate || diff > chocolate.diferenca) {
      chocolate = destaque;
    }
    if (!noDetalhe || diff < noDetalhe.diferenca) {
      noDetalhe = destaque;
    }
  }

  const margemResumo: MargemVitoriaResumo = {
    chocolate,
    noDetalhe,
    mediaDiferenca:
      countDiferencas > 0 ? Math.round(somaDiferencas / countDiferencas) : null,
  };

  // 4.1. Estatísticas de Duração das Partidas (com média)
  const duracaoRows: DuracaoPartidaRow[] = [];
  let somaDuracaoSeg = 0;

  finalizadasAsc.forEach((p) => {
    if (
      p.duracao_segundos === null ||
      p.duracao_segundos === undefined ||
      p.duracao_segundos <= 0
    ) {
      return;
    }
    const t1 = p.times.find((t) => t.numero_time === 1);
    const t2 = p.times.find((t) => t.numero_time === 2);
    const t1Label =
      t1 && t1.jogadores.length > 0
        ? t1.jogadores.map((j) => j.nome).join(" · ")
        : t1?.nome ?? "Equipe 1";
    const t2Label =
      t2 && t2.jogadores.length > 0
        ? t2.jogadores.map((j) => j.nome).join(" · ")
        : t2?.nome ?? "Equipe 2";

    const idx = duracaoRows.length + 1;
    somaDuracaoSeg += p.duracao_segundos;
    duracaoRows.push({
      indice: idx,
      label: `J${idx}`,
      duracaoMinutos: Number((p.duracao_segundos / 60).toFixed(1)),
      duracaoSegundos: p.duracao_segundos,
      dataPartida: p.data_partida,
      time1Label: t1Label,
      time2Label: t2Label,
      placar: `${t1?.total_pontos ?? 0} × ${t2?.total_pontos ?? 0}`,
      viewKey: p.view_key,
    });
  });

  const mediaSegundos =
    duracaoRows.length > 0 ? Math.round(somaDuracaoSeg / duracaoRows.length) : null;
  const mediaMinutos =
    mediaSegundos !== null ? Number((mediaSegundos / 60).toFixed(1)) : null;

  let maisRapida: DuracaoPartidaRow | null = null;
  let maisLonga: DuracaoPartidaRow | null = null;
  for (const row of duracaoRows) {
    if (!maisRapida || row.duracaoSegundos < maisRapida.duracaoSegundos) {
      maisRapida = row;
    }
    if (!maisLonga || row.duracaoSegundos > maisLonga.duracaoSegundos) {
      maisLonga = row;
    }
  }

  const duracaoResumo: DuracaoPartidasResumo = {
    rows: duracaoRows,
    mediaSegundos,
    mediaMinutos,
    maisRapida,
    maisLonga,
  };

  const margensVitoria: MargemVitoriaBucket[] = [
    {
      faixa: "Apertada (< 1.000 pts)",
      shortLabel: "< 1.000",
      descricao: "Decidida ponto a ponto no final",
      quantidade: apertadas,
      cor: "#FF0513",
    },
    {
      faixa: "Equilibrada (1.000 – 2.499)",
      shortLabel: "1k – 2,5k",
      descricao: "Vitória disputada",
      quantidade: equilibradas,
      cor: "#F59E0B",
    },
    {
      faixa: "Tranquila (2.500 – 3.999)",
      shortLabel: "2,5k – 4k",
      descricao: "Controle confortável do placar",
      quantidade: tranquilas,
      cor: "#10B981",
    },
    {
      faixa: "Lavada (≥ 4.000 pts)",
      shortLabel: "≥ 4.000",
      descricao: "Domínio absoluto na mesa",
      quantidade: lavadas,
      cor: "#38BDF8",
    },
  ];

  // 5. Ranking de Cortes da Edição
  const cortadoresEdicao: CortadorEdicaoRow[] = [...rankingGeral]
    .filter((r) => r.cortes > 0)
    .sort((a, b) => {
      if (b.cortes !== a.cortes) return b.cortes - a.cortes;
      return a.nome.localeCompare(b.nome, "pt-BR");
    })
    .map((r) => ({
      jogador_id: r.jogador_id,
      nome: r.nome,
      cortes: r.cortes,
      jogos: r.jogos,
    }));

  // 6. Partidas recentes (ao vivo primeiro, depois finalizadas mais recentes)
  const partidasRecentes = [...partidasEdicao].sort((a, b) => {
    if (a.status !== b.status) {
      return a.status === "EM_ANDAMENTO" ? -1 : 1;
    }
    const tA = Date.parse(a.finalizada_em ?? a.iniciada_em);
    const tB = Date.parse(b.finalizada_em ?? b.iniciada_em);
    return (Number.isNaN(tB) ? 0 : tB) - (Number.isNaN(tA) ? 0 : tA);
  });

  return {
    kpis,
    evolucaoCompetidores,
    evolucaoPctData,
    evolucaoSaldoData,
    trios,
    margensVitoria,
    margemResumo,
    duracaoResumo,
    cortadoresEdicao,
    partidasRecentes,
  };
}

/**
 * Ordena ranking geral seguindo os critérios oficiais de desempate:
 * % Vitórias > Número de jogos > Pontos do campeonato > Idade (mais velho primeiro) > Nome
 */
export function sortRankingGeralDesempate(
  list: ReadonlyArray<RankingEntry>
): RankingEntry[] {
  return [...list].sort((a, b) => {
    if (b.percentual_vitorias !== a.percentual_vitorias) {
      return b.percentual_vitorias - a.percentual_vitorias;
    }
    if (b.jogos !== a.jogos) {
      return b.jogos - a.jogos;
    }
    const ptsA = a.pontos ?? a.pontos_campeonato ?? 0;
    const ptsB = b.pontos ?? b.pontos_campeonato ?? 0;
    if (ptsB !== ptsA) {
      return ptsB - ptsA;
    }
    const ptsCampA = a.pontos_campeonato ?? 0;
    const ptsCampB = b.pontos_campeonato ?? 0;
    if (ptsCampB !== ptsCampA) {
      return ptsCampB - ptsCampA;
    }
    // Idade: mais velho primeiro (data_nascimento menor vem antes; sem data vai por último)
    const dnA = a.data_nascimento ?? "9999-12-31";
    const dnB = b.data_nascimento ?? "9999-12-31";
    if (dnA !== dnB) {
      return dnA.localeCompare(dnB);
    }
    return a.nome.localeCompare(b.nome, "pt-BR");
  });
}

export function computePlayerSynergy(
  jogadorId: string,
  partidas: ReadonlyArray<PartidaGranular>,
  campeonatoIdFiltro?: string | null
): PlayerSynergyComputed {
  const parceirosMap = new Map<
    string,
    { nome: string; jogos: number; vitorias: number; derrotas: number }
  >();
  const oponentesMap = new Map<
    string,
    { nome: string; jogos: number; derrotasParaEle: number; vitoriasContraEle: number }
  >();

  let totalPartidasAnalisadas = 0;

  for (const p of partidas) {
    if (p.status !== "FINALIZADA" || p.time_vencedor_numero === null) continue;
    if (campeonatoIdFiltro && p.campeonato_id !== campeonatoIdFiltro) continue;

    const meuTime = p.times.find((t) =>
      t.jogadores.some((j) => j.id === jogadorId)
    );
    if (!meuTime) continue;

    const outroTime = p.times.find(
      (t) => t.numero_time !== meuTime.numero_time
    );
    if (!outroTime) continue;

    totalPartidasAnalisadas += 1;
    const venci = p.time_vencedor_numero === meuTime.numero_time;

    // Companheiros de trio
    for (const colega of meuTime.jogadores) {
      if (colega.id === jogadorId) continue;
      let acc = parceirosMap.get(colega.id);
      if (!acc) {
        acc = { nome: colega.nome, jogos: 0, vitorias: 0, derrotas: 0 };
        parceirosMap.set(colega.id, acc);
      }
      acc.jogos += 1;
      if (venci) acc.vitorias += 1;
      else acc.derrotas += 1;
    }

    // Adversários do outro trio
    for (const rival of outroTime.jogadores) {
      let acc = oponentesMap.get(rival.id);
      if (!acc) {
        acc = {
          nome: rival.nome,
          jogos: 0,
          derrotasParaEle: 0,
          vitoriasContraEle: 0,
        };
        oponentesMap.set(rival.id, acc);
      }
      acc.jogos += 1;
      if (venci) acc.vitoriasContraEle += 1;
      else acc.derrotasParaEle += 1;
    }
  }

  const parceirosList: ParceiroStat[] = Array.from(parceirosMap.entries()).map(
    ([id, st]) => ({
      jogador_id: id,
      nome: st.nome,
      jogosJuntos: st.jogos,
      vitoriasJuntos: st.vitorias,
      derrotasJuntos: st.derrotas,
      aproveitamento:
        st.jogos > 0 ? Number(((st.vitorias / st.jogos) * 100).toFixed(1)) : 0,
    })
  );

  const parceirosSorte = [...parceirosList]
    .filter((p) => p.vitoriasJuntos > 0)
    .sort((a, b) => {
      if (b.vitoriasJuntos !== a.vitoriasJuntos) {
        return b.vitoriasJuntos - a.vitoriasJuntos;
      }
      if (b.aproveitamento !== a.aproveitamento) {
        return b.aproveitamento - a.aproveitamento;
      }
      return b.jogosJuntos - a.jogosJuntos;
    })
    .slice(0, 2);

  const parceirosZica = [...parceirosList]
    .filter((p) => p.derrotasJuntos > 0)
    .sort((a, b) => {
      if (b.derrotasJuntos !== a.derrotasJuntos) {
        return b.derrotasJuntos - a.derrotasJuntos;
      }
      if (a.aproveitamento !== b.aproveitamento) {
        return a.aproveitamento - b.aproveitamento;
      }
      return b.jogosJuntos - a.jogosJuntos;
    })
    .slice(0, 2);

  const oponentesList: CarrascoStat[] = Array.from(oponentesMap.entries()).map(
    ([id, st]) => ({
      jogador_id: id,
      nome: st.nome,
      jogosContra: st.jogos,
      derrotasParaEle: st.derrotasParaEle,
      vitoriasContraEle: st.vitoriasContraEle,
      taxaDerrota:
        st.jogos > 0
          ? Number(((st.derrotasParaEle / st.jogos) * 100).toFixed(1))
          : 0,
    })
  );

  const maiorCarrasco =
    [...oponentesList]
      .filter((o) => o.derrotasParaEle > 0)
      .sort((a, b) => {
        if (b.derrotasParaEle !== a.derrotasParaEle) {
          return b.derrotasParaEle - a.derrotasParaEle;
        }
        if (b.taxaDerrota !== a.taxaDerrota) {
          return b.taxaDerrota - a.taxaDerrota;
        }
        return b.jogosContra - a.jogosContra;
      })[0] ?? null;

  const allOtherIds = new Set<string>([
    ...parceirosMap.keys(),
    ...oponentesMap.keys(),
  ]);

  const todosRelacionamentos: SinergiaJogadorDetalhe[] = Array.from(allOtherIds)
    .map((id) => {
      const p = parceirosMap.get(id);
      const o = oponentesMap.get(id);
      const jogosJuntos = p?.jogos ?? 0;
      const vitoriasJuntos = p?.vitorias ?? 0;
      const derrotasJuntos = p?.derrotas ?? 0;
      const jogosContra = o?.jogos ?? 0;
      const vitoriasContra = o?.vitoriasContraEle ?? 0;
      const derrotasContra = o?.derrotasParaEle ?? 0;

      return {
        jogador_id: id,
        nome: p?.nome ?? o?.nome ?? "Jogador",
        jogosJuntos,
        vitoriasJuntos,
        derrotasJuntos,
        aproveitamentoJuntos:
          jogosJuntos > 0
            ? Number(((vitoriasJuntos / jogosJuntos) * 100).toFixed(1))
            : null,
        jogosContra,
        vitoriasContra,
        derrotasContra,
        aproveitamentoContra:
          jogosContra > 0
            ? Number(((vitoriasContra / jogosContra) * 100).toFixed(1))
            : null,
      };
    })
    .sort((a, b) => {
      if (b.jogosJuntos !== a.jogosJuntos) return b.jogosJuntos - a.jogosJuntos;
      const apA = a.aproveitamentoJuntos ?? -1;
      const apB = b.aproveitamentoJuntos ?? -1;
      if (apB !== apA) return apB - apA;
      if (b.jogosContra !== a.jogosContra) return b.jogosContra - a.jogosContra;
      return a.nome.localeCompare(b.nome, "pt-BR");
    });

  return {
    totalPartidasAnalisadas,
    parceirosSorte,
    parceirosZica,
    maiorCarrasco,
    todosRelacionamentos,
  };
}

