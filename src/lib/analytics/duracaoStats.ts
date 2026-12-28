import type { JogadorRef, PartidaGranular } from "@/lib/analytics/canastraStats";

export interface DuracaoPartidaAnalitica {
  id: string;
  indice: number;
  duracaoSegundos: number;
  duracaoMinutos: number;
  dataPartida: string;
  time1Label: string;
  time2Label: string;
  placar: string;
  viewKey: string;
  isOutlier: boolean;
  jogadores: JogadorRef[];
}

export interface PlayerBoxplotStat {
  jogadorId: string;
  nome: string;
  jogos: number;
  elegivel: boolean;
  min: number;
  whiskerMin: number;
  q1: number;
  mediana: number;
  media: number;
  q3: number;
  whiskerMax: number;
  max: number;
  outliers: number[];
}

export interface PlayerRidgeImpact {
  jogadorId: string;
  nome: string;
  jogos: number;
  elegivel: boolean;
  impactoMinutos: number;
  mediaBrutaMinutos: number;
}

export interface IqrBounds {
  q1Minutos: number;
  q3Minutos: number;
  iqrMinutos: number;
  lowerFenceMinutos: number;
  upperFenceMinutos: number;
}

export interface DuracaoAnalyticsResult {
  totalPartidasComTempo: number;
  totalPartidasAtivas: number;
  hiddenOutliersCount: number;
  iqrBounds: IqrBounds | null;
  sortedAreaRows: DuracaoPartidaAnalitica[];
  mediaSegundos: number | null;
  mediaMinutos: number | null;
  medianaSegundos: number | null;
  medianaMinutos: number | null;
  maisRapida: DuracaoPartidaAnalitica | null;
  maisLonga: DuracaoPartidaAnalitica | null;
  minJogosCorte: number;
  boxplotsPrincipais: PlayerBoxplotStat[];
  boxplotsAbaixoCorte: PlayerBoxplotStat[];
  boxplotDomainMin: number;
  boxplotDomainMax: number;
  ridgePrincipais: PlayerRidgeImpact[];
  ridgeAbaixoCorte: PlayerRidgeImpact[];
  ridgeMaxAbs: number;
  ridgeLambda: number;
}

/**
 * Formata minutos para exibição compacta em eixos e labels (ex: "45 min", "1h 15m", "2h").
 */
export function formatMinutesLabel(minutes: number): string {
  if (!Number.isFinite(minutes)) return "—";
  const rounded = Math.round(minutes);
  if (rounded < 60) {
    return `${rounded} min`;
  }
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/**
 * Formata minutos decimais detalhados (ex: "1h 12m (72,4 min)" ou "42,5 min").
 */
export function formatMinutesPrecise(minutes: number): string {
  if (!Number.isFinite(minutes)) return "—";
  const rounded = Math.round(minutes);
  if (rounded < 60) {
    return `${minutes.toFixed(1).replace(".", ",")} min`;
  }
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  const hm = m === 0 ? `${h}h` : `${h}h ${m}m`;
  return `${hm} (${minutes.toFixed(1).replace(".", ",")} min)`;
}

/**
 * Quantil linear (método R-7 / NumPy linear) sobre array JÁ ordenado.
 */
export function computeQuantile(sortedValues: ReadonlyArray<number>, p: number): number {
  const n = sortedValues.length;
  if (n === 0) return 0;
  if (n === 1) return sortedValues[0] ?? 0;

  const clampedP = Math.max(0, Math.min(1, p));
  const pos = (n - 1) * clampedP;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  const frac = pos - lo;
  const loVal = sortedValues[lo] ?? 0;
  const hiVal = sortedValues[hi] ?? loVal;
  return loVal + frac * (hiVal - loVal);
}

/**
 * Resolve sistema linear A * x = b via Eliminação Gaussiana com pivoteamento parcial.
 * A deve ser matriz quadrada (p x p) bem-condicionada (ex: X^T X + lambda * I).
 */
export function solveLinearSystem(
  matrixA: ReadonlyArray<ReadonlyArray<number>>,
  vectorB: ReadonlyArray<number>
): number[] {
  const n = vectorB.length;
  if (n === 0) return [];

  // Clona matriz aumentada [A | b]
  const aug: number[][] = matrixA.map((row, i) => [...row, vectorB[i] ?? 0]);

  for (let col = 0; col < n; col++) {
    // Pivoteamento parcial: encontra maior valor absoluto na coluna
    let pivotRow = col;
    let maxAbs = Math.abs(aug[col]?.[col] ?? 0);
    for (let r = col + 1; r < n; r++) {
      const candidate = Math.abs(aug[r]?.[col] ?? 0);
      if (candidate > maxAbs) {
        maxAbs = candidate;
        pivotRow = r;
      }
    }

    if (maxAbs < 1e-12) {
      continue;
    }

    if (pivotRow !== col) {
      const tmp = aug[col]!;
      aug[col] = aug[pivotRow]!;
      aug[pivotRow] = tmp;
    }

    const pivotVal = aug[col]![col]!;
    for (let r = col + 1; r < n; r++) {
      const factor = aug[r]![col]! / pivotVal;
      if (factor === 0) continue;
      aug[r]![col] = 0;
      for (let c = col + 1; c <= n; c++) {
        aug[r]![c] = aug[r]![c]! - factor * aug[col]![c]!;
      }
    }
  }

  // Substituição regressiva
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    const diag = aug[r]![r]!;
    if (Math.abs(diag) < 1e-12) {
      x[r] = 0;
      continue;
    }
    let sum = aug[r]![n]!;
    for (let c = r + 1; c < n; c++) {
      sum -= aug[r]![c]! * x[c]!;
    }
    x[r] = sum / diag;
  }

  return x;
}

/**
 * Calcula toda a análise estatística de duração das partidas da edição:
 * 1) Detecção global de outliers via IQR (Q1 - 1.5*IQR, Q3 + 1.5*IQR);
 * 2) Série ordenada da mais rápida para a mais demorada (AreaChart);
 * 3) Boxplot horizontal por jogador ordenado pela mediana (DESC);
 * 4) Regressão Ridge (lambda = 2.0) isolando o impacto individual 3x3 em minutos.
 */
export function computeDuracaoAnalytics(
  partidasEdicao: ReadonlyArray<PartidaGranular>,
  ignoreOutliers: boolean,
  ridgeLambda = 2.0
): DuracaoAnalyticsResult {
  // 1. Filtra partidas finalizadas com duração válida (> 0s)
  const validRaw: Omit<DuracaoPartidaAnalitica, "indice" | "isOutlier">[] = [];

  for (const p of partidasEdicao) {
    if (
      p.status !== "FINALIZADA" ||
      p.duracao_segundos === null ||
      p.duracao_segundos === undefined ||
      p.duracao_segundos <= 0
    ) {
      continue;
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

    const jogMap = new Map<string, JogadorRef>();
    for (const t of p.times) {
      for (const j of t.jogadores) {
        if (!jogMap.has(j.id)) jogMap.set(j.id, j);
      }
    }

    validRaw.push({
      id: p.id,
      duracaoSegundos: p.duracao_segundos,
      duracaoMinutos: Number((p.duracao_segundos / 60).toFixed(1)),
      dataPartida: p.data_partida,
      time1Label: t1Label,
      time2Label: t2Label,
      placar: `${t1?.total_pontos ?? 0} × ${t2?.total_pontos ?? 0}`,
      viewKey: p.view_key,
      jogadores: Array.from(jogMap.values()),
    });
  }

  if (validRaw.length === 0) {
    return {
      totalPartidasComTempo: 0,
      totalPartidasAtivas: 0,
      hiddenOutliersCount: 0,
      iqrBounds: null,
      sortedAreaRows: [],
      mediaSegundos: null,
      mediaMinutos: null,
      medianaSegundos: null,
      medianaMinutos: null,
      maisRapida: null,
      maisLonga: null,
      minJogosCorte: 3,
      boxplotsPrincipais: [],
      boxplotsAbaixoCorte: [],
      boxplotDomainMin: 0,
      boxplotDomainMax: 60,
      ridgePrincipais: [],
      ridgeAbaixoCorte: [],
      ridgeMaxAbs: 5,
      ridgeLambda,
    };
  }

  // 2. IQR Global sobre todas as partidas válidas
  const allSortedSec = validRaw
    .map((m) => m.duracaoSegundos)
    .sort((a, b) => a - b);

  let iqrBounds: IqrBounds | null = null;
  let lowerFenceSec = -Infinity;
  let upperFenceSec = Infinity;

  if (allSortedSec.length >= 4) {
    const q1Sec = computeQuantile(allSortedSec, 0.25);
    const q3Sec = computeQuantile(allSortedSec, 0.75);
    const iqrSec = q3Sec - q1Sec;
    lowerFenceSec = q1Sec - 1.5 * iqrSec;
    upperFenceSec = q3Sec + 1.5 * iqrSec;
    iqrBounds = {
      q1Minutos: Number((q1Sec / 60).toFixed(1)),
      q3Minutos: Number((q3Sec / 60).toFixed(1)),
      iqrMinutos: Number((iqrSec / 60).toFixed(1)),
      lowerFenceMinutos: Number((Math.max(0, lowerFenceSec) / 60).toFixed(1)),
      upperFenceMinutos: Number((upperFenceSec / 60).toFixed(1)),
    };
  }

  const tagged = validRaw.map((m) => ({
    ...m,
    isOutlier:
      allSortedSec.length >= 4 &&
      (m.duracaoSegundos < lowerFenceSec || m.duracaoSegundos > upperFenceSec),
  }));

  const hiddenOutliersCount = tagged.filter((m) => m.isOutlier).length;
  const activePool = ignoreOutliers
    ? tagged.filter((m) => !m.isOutlier)
    : tagged;

  // 3. Ordenação crescente (mais rápida -> mais demorada) para o AreaChart
  const sortedAreaRows: DuracaoPartidaAnalitica[] = [...activePool]
    .sort((a, b) => {
      if (a.duracaoSegundos !== b.duracaoSegundos) {
        return a.duracaoSegundos - b.duracaoSegundos;
      }
      if (a.dataPartida !== b.dataPartida) {
        return a.dataPartida.localeCompare(b.dataPartida);
      }
      return a.id.localeCompare(b.id);
    })
    .map((m, idx) => ({
      ...m,
      indice: idx + 1,
    }));

  const totalAtivas = sortedAreaRows.length;
  const somaSeg = sortedAreaRows.reduce((acc, m) => acc + m.duracaoSegundos, 0);
  const mediaSegundos =
    totalAtivas > 0 ? Math.round(somaSeg / totalAtivas) : null;
  const mediaMinutos =
    mediaSegundos !== null ? Number((mediaSegundos / 60).toFixed(1)) : null;

  const activeSortedSec = sortedAreaRows.map((m) => m.duracaoSegundos);
  const medianaSegundos =
    totalAtivas > 0 ? Math.round(computeQuantile(activeSortedSec, 0.5)) : null;
  const medianaMinutos =
    medianaSegundos !== null
      ? Number((medianaSegundos / 60).toFixed(1))
      : null;

  const maisRapida = sortedAreaRows[0] ?? null;
  const maisLonga =
    totalAtivas > 0 ? (sortedAreaRows[totalAtivas - 1] ?? null) : null;

  // Regra de corte: >= 15% dos jogos da edição ou ao menos 3 jogos (fallback para 1 em edições recém-iniciadas com < 3 partidas)
  const minJogosCorte =
    totalAtivas < 3 ? 1 : Math.max(3, Math.ceil(totalAtivas * 0.15));

  // 4. Boxplot Horizontal por Jogador (ordenado pela Mediana DESC)
  const playerDurationsMap = new Map<
    string,
    { nome: string; minutos: number[] }
  >();

  for (const m of sortedAreaRows) {
    const exactMinutes = m.duracaoSegundos / 60;
    for (const j of m.jogadores) {
      const existing = playerDurationsMap.get(j.id);
      if (existing) {
        existing.minutos.push(exactMinutes);
      } else {
        playerDurationsMap.set(j.id, { nome: j.nome, minutos: [exactMinutes] });
      }
    }
  }

  const allBoxplots: PlayerBoxplotStat[] = [];
  let globalMin = Infinity;
  let globalMax = -Infinity;

  playerDurationsMap.forEach((entry, jogadorId) => {
    const sorted = [...entry.minutos].sort((a, b) => a - b);
    const n = sorted.length;
    const min = sorted[0] ?? 0;
    const max = sorted[n - 1] ?? 0;
    const q1 = computeQuantile(sorted, 0.25);
    const mediana = computeQuantile(sorted, 0.5);
    const q3 = computeQuantile(sorted, 0.75);
    const media = sorted.reduce((s, v) => s + v, 0) / n;

    let whiskerMin = min;
    let whiskerMax = max;
    let outliers: number[] = [];

    if (!ignoreOutliers && n >= 4) {
      const iqr = q3 - q1;
      const lowFence = q1 - 1.5 * iqr;
      const highFence = q3 + 1.5 * iqr;
      const inliers = sorted.filter((v) => v >= lowFence && v <= highFence);
      outliers = sorted
        .filter((v) => v < lowFence || v > highFence)
        .map((v) => Number(v.toFixed(1)));
      if (inliers.length > 0) {
        whiskerMin = inliers[0]!;
        whiskerMax = inliers[inliers.length - 1]!;
      }
    }

    if (min < globalMin) globalMin = min;
    if (max > globalMax) globalMax = max;

    allBoxplots.push({
      jogadorId,
      nome: entry.nome,
      jogos: n,
      elegivel: n >= minJogosCorte,
      min: Number(min.toFixed(1)),
      whiskerMin: Number(whiskerMin.toFixed(1)),
      q1: Number(q1.toFixed(1)),
      mediana: Number(mediana.toFixed(1)),
      media: Number(media.toFixed(1)),
      q3: Number(q3.toFixed(1)),
      whiskerMax: Number(whiskerMax.toFixed(1)),
      max: Number(max.toFixed(1)),
      outliers,
    });
  });

  const sortBoxplots = (a: PlayerBoxplotStat, b: PlayerBoxplotStat) => {
    if (b.mediana !== a.mediana) return b.mediana - a.mediana;
    if (b.media !== a.media) return b.media - a.media;
    if (b.jogos !== a.jogos) return b.jogos - a.jogos;
    return a.nome.localeCompare(b.nome, "pt-BR");
  };

  const boxplotsPrincipais = allBoxplots
    .filter((b) => b.elegivel)
    .sort(sortBoxplots);
  const boxplotsAbaixoCorte = allBoxplots
    .filter((b) => !b.elegivel)
    .sort(sortBoxplots);

  const rawRange =
    Number.isFinite(globalMin) && Number.isFinite(globalMax)
      ? Math.max(5, globalMax - globalMin)
      : 60;
  const pad = Math.max(2, rawRange * 0.06);
  const boxplotDomainMin = Number.isFinite(globalMin)
    ? Math.max(0, Math.floor((globalMin - pad) / 5) * 5)
    : 0;
  const boxplotDomainMax = Number.isFinite(globalMax)
    ? Math.ceil((globalMax + pad) / 5) * 5
    : 60;

  // 5. Regressão Ridge (Efeito 3x3): (X^T X + lambda * I)^(-1) X^T y_c
  const playerIds = Array.from(playerDurationsMap.keys());
  const p = playerIds.length;
  const playerIndexMap = new Map<string, number>();
  playerIds.forEach((id, idx) => playerIndexMap.set(id, idx));

  const ridgeAll: PlayerRidgeImpact[] = [];

  if (totalAtivas >= 2 && p >= 1) {
    const exactMeanMin = somaSeg / totalAtivas / 60;

    // Monta A = X^T X + lambda * I e b = X^T (y - y_mean)
    const A: number[][] = Array.from({ length: p }, (_, i) =>
      Array.from({ length: p }, (_, j) => (i === j ? ridgeLambda : 0))
    );
    const b = new Array<number>(p).fill(0);

    for (const m of sortedAreaRows) {
      const yc = m.duracaoSegundos / 60 - exactMeanMin;
      const presentCols: number[] = [];
      for (const j of m.jogadores) {
        const colIdx = playerIndexMap.get(j.id);
        if (colIdx !== undefined) presentCols.push(colIdx);
      }
      for (let aIdx = 0; aIdx < presentCols.length; aIdx++) {
        const ci = presentCols[aIdx]!;
        b[ci] = b[ci]! + yc;
        for (let bIdx = 0; bIdx < presentCols.length; bIdx++) {
          const cj = presentCols[bIdx]!;
          A[ci]![cj] = A[ci]![cj]! + 1;
        }
      }
    }

    const beta = solveLinearSystem(A, b);

    playerIds.forEach((jogadorId, idx) => {
      const info = playerDurationsMap.get(jogadorId)!;
      const jogos = info.minutos.length;
      const mediaBruta = info.minutos.reduce((s, v) => s + v, 0) / jogos;
      const rawBeta = beta[idx] ?? 0;
      const impacto = Math.abs(rawBeta) < 0.05 ? 0 : Number(rawBeta.toFixed(1));

      ridgeAll.push({
        jogadorId,
        nome: info.nome,
        jogos,
        elegivel: jogos >= minJogosCorte,
        impactoMinutos: impacto,
        mediaBrutaMinutos: Number(mediaBruta.toFixed(1)),
      });
    });
  }

  const sortRidge = (a: PlayerRidgeImpact, b: PlayerRidgeImpact) => {
    if (b.impactoMinutos !== a.impactoMinutos) {
      return b.impactoMinutos - a.impactoMinutos;
    }
    if (b.jogos !== a.jogos) return b.jogos - a.jogos;
    return a.nome.localeCompare(b.nome, "pt-BR");
  };

  const ridgePrincipais = ridgeAll.filter((r) => r.elegivel).sort(sortRidge);
  const ridgeAbaixoCorte = ridgeAll.filter((r) => !r.elegivel).sort(sortRidge);

  const maxAbsImpact = ridgeAll.reduce(
    (m, r) => Math.max(m, Math.abs(r.impactoMinutos)),
    0
  );
  const ridgeMaxAbs = Math.max(2, Math.ceil(maxAbsImpact * 1.15));

  return {
    totalPartidasComTempo: validRaw.length,
    totalPartidasAtivas: totalAtivas,
    hiddenOutliersCount,
    iqrBounds,
    sortedAreaRows,
    mediaSegundos,
    mediaMinutos,
    medianaSegundos,
    medianaMinutos,
    maisRapida,
    maisLonga,
    minJogosCorte,
    boxplotsPrincipais,
    boxplotsAbaixoCorte,
    boxplotDomainMin,
    boxplotDomainMax,
    ridgePrincipais,
    ridgeAbaixoCorte,
    ridgeMaxAbs,
    ridgeLambda,
  };
}

