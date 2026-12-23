import type {
  HallEdicao,
  HallJogador,
  HallPlayerSummary,
} from "@/lib/analytics/hallDaFama";

export interface DateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

export interface SexoGrupoStats {
  sexo: "F" | "M";
  label: string;
  jogadoresCount: number;
  titulos: number;
  podios: number;
  pontosCampeonato: number;
  jogos: number;
  vitorias: number;
  derrotas: number;
  aproveitamento: number | null;
  cortes: number;
  jogosEraCortes: number;
  jogosPorCorte: number | null;
}

export interface EvolucaoSexoRow {
  ano: number;
  anoLabel: string;
  edicaoId: string;
  mulheres: number;
  homens: number;
  vencedorEdicao: "F" | "M" | "EMPATE" | "SEM_PONTOS";
}

export type FaixaGeracionalKey = "sub25" | "26a45" | "46a60" | "60plus";

export interface GeracaoJogadorRef {
  jogador_id: string;
  nome: string;
  idade: number;
  pontosCampeonato: number;
  aproveitamento: number | null;
  jogos: number;
  vitorias: number;
  ouros: number;
  podios: number;
  edicoesParticipadas: number;
  ativo: boolean;
}

export interface GeracaoMvp {
  jogador_id: string;
  nome: string;
  idade: number;
  pontosCampeonato: number;
  aproveitamento: number | null;
  jogos: number;
  ouros: number;
}

export interface GeracaoStats {
  key: FaixaGeracionalKey;
  shortLabel: string;
  titulo: string;
  faixaLabel: string;
  jogadoresCount: number;
  participacoes: number;
  pontosCampeonato: number;
  mediaPontosPorParticipacao: number;
  jogos: number;
  vitorias: number;
  aproveitamento: number | null;
  titulos: number;
  podios: number;
  cortes: number;
  jogadores: GeracaoJogadorRef[];
  mvpPontos: GeracaoMvp | null;
  mvpAproveitamento: GeracaoMvp | null;
}

export interface AniversarianteItem {
  jogador_id: string;
  nome: string;
  ativo: boolean;
  sexo: "F" | "M" | null;
  dia: number;
  mes: number;
  dataFormatada: string;
  idadeEsteAno: number;
  idadeProximoAniversario: number;
  diasRestantes: number;
  ehHoje: boolean;
  jaPassouEsteAno: boolean;
}

export interface RadarAniversariantes {
  mesAtualNome: string;
  mesAtualNumero: number;
  anoAtual: number;
  aniversariantesDoMes: AniversarianteItem[];
  proximosTres: AniversarianteItem[];
  totalComData: number;
}

export interface DemografiaDuelosComputed {
  mulheres: SexoGrupoStats;
  homens: SexoGrupoStats;
  semSexoCount: number;
  evolucaoSexo: EvolucaoSexoRow[];
  geracoes: GeracaoStats[];
  semDataNascimentoNomes: string[];
  radarAniversariantes: RadarAniversariantes;
}

const MESES_PT_BR = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
] as const;

const GERACAO_DEFS: ReadonlyArray<{
  key: FaixaGeracionalKey;
  shortLabel: string;
  titulo: string;
  faixaLabel: string;
}> = [
  {
    key: "sub25",
    shortLabel: "Sub-25",
    titulo: "Nova Geração",
    faixaLabel: "Até 25 anos",
  },
  {
    key: "26a45",
    shortLabel: "26–45",
    titulo: "Geração Intermediária",
    faixaLabel: "26 a 45 anos",
  },
  {
    key: "46a60",
    shortLabel: "46–60",
    titulo: "Geração Experiente",
    faixaLabel: "46 a 60 anos",
  },
  {
    key: "60plus",
    shortLabel: "60+",
    titulo: "Velha Guarda",
    faixaLabel: "61 anos ou mais",
  },
];

export function parseIsoDateParts(iso: string | null | undefined): DateParts | null {
  if (!iso) return null;
  const clean = iso.trim().slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }

  return { year, month, day };
}

export function calcularIdadeAtual(
  nascimento: DateParts,
  hoje: DateParts
): number | null {
  let idade = hoje.year - nascimento.year;
  if (
    hoje.month < nascimento.month ||
    (hoje.month === nascimento.month && hoje.day < nascimento.day)
  ) {
    idade -= 1;
  }
  if (!Number.isFinite(idade) || idade < 0 || idade > 130) {
    return null;
  }
  return idade;
}

export function classificarFaixaGeracional(idade: number): FaixaGeracionalKey {
  if (idade <= 25) return "sub25";
  if (idade <= 45) return "26a45";
  if (idade <= 60) return "46a60";
  return "60plus";
}

function daysBetweenUtcDates(a: DateParts, b: DateParts): number {
  const utcA = Date.UTC(a.year, a.month - 1, a.day);
  const utcB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((utcB - utcA) / 86_400_000);
}

function getBirthdayPartsForYear(
  birthMonth: number,
  birthDay: number,
  year: number
): DateParts {
  // Trata 29 de fevereiro em anos não bissextos para 28/02
  if (birthMonth === 2 && birthDay === 29) {
    const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return { year, month: 2, day: isLeap ? 29 : 28 };
  }
  return { year, month: birthMonth, day: birthDay };
}

function createEmptySexoStats(sexo: "F" | "M", label: string): SexoGrupoStats {
  return {
    sexo,
    label,
    jogadoresCount: 0,
    titulos: 0,
    podios: 0,
    pontosCampeonato: 0,
    jogos: 0,
    vitorias: 0,
    derrotas: 0,
    aproveitamento: null,
    cortes: 0,
    jogosEraCortes: 0,
    jogosPorCorte: null,
  };
}

function finalizeSexoStats(stats: SexoGrupoStats): SexoGrupoStats {
  const aproveitamento =
    stats.jogos > 0
      ? Number(((stats.vitorias / stats.jogos) * 100).toFixed(2))
      : null;
  const jogosPorCorte =
    stats.cortes > 0 && stats.jogosEraCortes > 0
      ? Number((stats.jogosEraCortes / stats.cortes).toFixed(1))
      : null;

  return {
    ...stats,
    aproveitamento,
    jogosPorCorte,
  };
}

export function computeDemografiaDuelos(
  edicoesFiltradas: HallEdicao[],
  jogadoresBase: HallJogador[],
  jogadoresResumo: HallPlayerSummary[],
  apenasAtivos: boolean,
  referenceDateIso: string
): DemografiaDuelosComputed {
  const hoje =
    parseIsoDateParts(referenceDateIso) ?? {
      year: new Date().getFullYear(),
      month: new Date().getMonth() + 1,
      day: new Date().getDate(),
    };

  const baseById = new Map(jogadoresBase.map((j) => [j.id, j]));

  // =========================================================================
  // 1. Batalha dos Sexos (Head-to-Head + Evolução Ano a Ano)
  // =========================================================================
  const mulheresAcc = createEmptySexoStats("F", "Mulheres");
  const homensAcc = createEmptySexoStats("M", "Homens");
  let semSexoCount = 0;

  jogadoresResumo.forEach((p) => {
    const target =
      p.sexo === "F" ? mulheresAcc : p.sexo === "M" ? homensAcc : null;
    if (!target) {
      semSexoCount += 1;
      return;
    }

    target.jogadoresCount += 1;
    target.titulos += p.ouros;
    target.podios += p.podios;
    target.pontosCampeonato += p.pontosCampeonato;
    // Regras matemáticas herdadas: p.jogos e p.vitorias já consideram apenas edições com jogos > 0
    target.jogos += p.jogos;
    target.vitorias += p.vitorias;
    target.derrotas += p.derrotas;
    // p.cortesEra e p.jogosEraCortes já consideram apenas edições com ano >= 2014
    target.cortes += p.cortesEra;
    target.jogosEraCortes += p.jogosEraCortes;
  });

  const mulheres = finalizeSexoStats(mulheresAcc);
  const homens = finalizeSexoStats(homensAcc);

  const evolucaoSexo: EvolucaoSexoRow[] = edicoesFiltradas.map((ed) => {
    let ptsF = 0;
    let ptsM = 0;

    jogadoresResumo.forEach((p) => {
      const cell = p.porEdicao[ed.id];
      if (!cell) return;
      if (p.sexo === "F") ptsF += cell.pontos_campeonato;
      else if (p.sexo === "M") ptsM += cell.pontos_campeonato;
    });

    let vencedorEdicao: EvolucaoSexoRow["vencedorEdicao"] = "SEM_PONTOS";
    if (ptsF > 0 || ptsM > 0) {
      if (ptsF > ptsM) vencedorEdicao = "F";
      else if (ptsM > ptsF) vencedorEdicao = "M";
      else vencedorEdicao = "EMPATE";
    }

    return {
      ano: ed.ano,
      anoLabel: String(ed.ano),
      edicaoId: ed.id,
      mulheres: ptsF,
      homens: ptsM,
      vencedorEdicao,
    };
  });

  // =========================================================================
  // 2. Duelo de Gerações
  // =========================================================================
  const geracaoBuckets = new Map<
    FaixaGeracionalKey,
    {
      participacoes: number;
      pontosCampeonato: number;
      jogos: number;
      vitorias: number;
      titulos: number;
      podios: number;
      cortes: number;
      jogadores: GeracaoJogadorRef[];
    }
  >();

  GERACAO_DEFS.forEach((def) => {
    geracaoBuckets.set(def.key, {
      participacoes: 0,
      pontosCampeonato: 0,
      jogos: 0,
      vitorias: 0,
      titulos: 0,
      podios: 0,
      cortes: 0,
      jogadores: [],
    });
  });

  const semDataNascimentoNomes: string[] = [];

  jogadoresResumo.forEach((p) => {
    const base = baseById.get(p.jogador_id);
    const birthParts = parseIsoDateParts(base?.data_nascimento);
    if (!birthParts) {
      semDataNascimentoNomes.push(p.nome);
      return;
    }

    const idade = calcularIdadeAtual(birthParts, hoje);
    if (idade === null) {
      semDataNascimentoNomes.push(p.nome);
      return;
    }

    const key = classificarFaixaGeracional(idade);
    const bucket = geracaoBuckets.get(key);
    if (!bucket) return;

    bucket.participacoes += p.edicoesParticipadas;
    bucket.pontosCampeonato += p.pontosCampeonato;
    bucket.jogos += p.jogos;
    bucket.vitorias += p.vitorias;
    bucket.titulos += p.ouros;
    bucket.podios += p.podios;
    bucket.cortes += p.cortesEra;
    bucket.jogadores.push({
      jogador_id: p.jogador_id,
      nome: p.nome,
      idade,
      pontosCampeonato: p.pontosCampeonato,
      aproveitamento: p.aproveitamento,
      jogos: p.jogos,
      vitorias: p.vitorias,
      ouros: p.ouros,
      podios: p.podios,
      edicoesParticipadas: p.edicoesParticipadas,
      ativo: p.ativo,
    });
  });

  semDataNascimentoNomes.sort((a, b) => a.localeCompare(b, "pt-BR"));

  const geracoes: GeracaoStats[] = GERACAO_DEFS.map((def) => {
    const bucket = geracaoBuckets.get(def.key)!;
    const jogadoresOrdenados = [...bucket.jogadores].sort((a, b) => {
      if (b.pontosCampeonato !== a.pontosCampeonato) {
        return b.pontosCampeonato - a.pontosCampeonato;
      }
      const apA = a.aproveitamento ?? -1;
      const apB = b.aproveitamento ?? -1;
      if (apB !== apA) return apB - apA;
      return a.nome.localeCompare(b.nome, "pt-BR");
    });

    const mvpPontosRef = jogadoresOrdenados[0] ?? null;

    const comJogos = [...bucket.jogadores]
      .filter((j) => j.jogos > 0 && j.aproveitamento !== null)
      .sort((a, b) => {
        const apDiff = (b.aproveitamento ?? 0) - (a.aproveitamento ?? 0);
        if (apDiff !== 0) return apDiff;
        if (b.jogos !== a.jogos) return b.jogos - a.jogos;
        return b.pontosCampeonato - a.pontosCampeonato;
      });
    const mvpAprovRef = comJogos[0] ?? null;

    const aproveitamento =
      bucket.jogos > 0
        ? Number(((bucket.vitorias / bucket.jogos) * 100).toFixed(2))
        : null;
    const mediaPontosPorParticipacao =
      bucket.participacoes > 0
        ? Number((bucket.pontosCampeonato / bucket.participacoes).toFixed(2))
        : 0;

    return {
      key: def.key,
      shortLabel: def.shortLabel,
      titulo: def.titulo,
      faixaLabel: def.faixaLabel,
      jogadoresCount: jogadoresOrdenados.length,
      participacoes: bucket.participacoes,
      pontosCampeonato: bucket.pontosCampeonato,
      mediaPontosPorParticipacao,
      jogos: bucket.jogos,
      vitorias: bucket.vitorias,
      aproveitamento,
      titulos: bucket.titulos,
      podios: bucket.podios,
      cortes: bucket.cortes,
      jogadores: jogadoresOrdenados,
      mvpPontos: mvpPontosRef
        ? {
            jogador_id: mvpPontosRef.jogador_id,
            nome: mvpPontosRef.nome,
            idade: mvpPontosRef.idade,
            pontosCampeonato: mvpPontosRef.pontosCampeonato,
            aproveitamento: mvpPontosRef.aproveitamento,
            jogos: mvpPontosRef.jogos,
            ouros: mvpPontosRef.ouros,
          }
        : null,
      mvpAproveitamento: mvpAprovRef
        ? {
            jogador_id: mvpAprovRef.jogador_id,
            nome: mvpAprovRef.nome,
            idade: mvpAprovRef.idade,
            pontosCampeonato: mvpAprovRef.pontosCampeonato,
            aproveitamento: mvpAprovRef.aproveitamento,
            jogos: mvpAprovRef.jogos,
            ouros: mvpAprovRef.ouros,
          }
        : null,
    };
  });

  // =========================================================================
  // 3. Radar de Aniversariantes da Mesa
  // (Respeita o filtro Todos vs Apenas Ativos sobre todos os jogadores cadastrados)
  // =========================================================================
  const jogadoresRadar = jogadoresBase.filter((j) => !apenasAtivos || j.ativo);
  const aniversariosAll: AniversarianteItem[] = [];

  jogadoresRadar.forEach((j) => {
    const birth = parseIsoDateParts(j.data_nascimento);
    if (!birth) return;

    const anivEsteAno = getBirthdayPartsForYear(
      birth.month,
      birth.day,
      hoje.year
    );
    const diffEsteAno = daysBetweenUtcDates(hoje, anivEsteAno);

    let diasRestantes = diffEsteAno;
    let anoAlvo = hoje.year;
    if (diffEsteAno < 0) {
      const anivProxAno = getBirthdayPartsForYear(
        birth.month,
        birth.day,
        hoje.year + 1
      );
      diasRestantes = daysBetweenUtcDates(hoje, anivProxAno);
      anoAlvo = hoje.year + 1;
    }

    const idadeEsteAno = Math.max(0, hoje.year - birth.year);
    const idadeProximoAniversario = Math.max(0, anoAlvo - birth.year);
    const diaStr = String(birth.day).padStart(2, "0");
    const mesStr = String(birth.month).padStart(2, "0");

    aniversariosAll.push({
      jogador_id: j.id,
      nome: j.nome,
      ativo: j.ativo,
      sexo: j.sexo === "F" || j.sexo === "M" ? j.sexo : null,
      dia: birth.day,
      mes: birth.month,
      dataFormatada: `${diaStr}/${mesStr}`,
      idadeEsteAno,
      idadeProximoAniversario,
      diasRestantes,
      ehHoje: diffEsteAno === 0,
      jaPassouEsteAno: diffEsteAno < 0,
    });
  });

  const aniversariantesDoMes = aniversariosAll
    .filter((a) => a.mes === hoje.month)
    .sort((a, b) =>
      a.dia !== b.dia ? a.dia - b.dia : a.nome.localeCompare(b.nome, "pt-BR")
    );

  // Próximos 3 aniversários a partir de hoje (inclusive hoje ou futuros mais próximos)
  const proximosTres = [...aniversariosAll]
    .sort((a, b) => {
      if (a.diasRestantes !== b.diasRestantes) {
        return a.diasRestantes - b.diasRestantes;
      }
      return a.nome.localeCompare(b.nome, "pt-BR");
    })
    .slice(0, 3);

  const radarAniversariantes: RadarAniversariantes = {
    mesAtualNome: MESES_PT_BR[hoje.month - 1] ?? "",
    mesAtualNumero: hoje.month,
    anoAtual: hoje.year,
    aniversariantesDoMes,
    proximosTres,
    totalComData: aniversariosAll.length,
  };

  return {
    mulheres,
    homens,
    semSexoCount,
    evolucaoSexo,
    geracoes,
    semDataNascimentoNomes,
    radarAniversariantes,
  };
}
