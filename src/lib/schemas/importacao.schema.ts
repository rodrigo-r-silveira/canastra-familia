import { z } from "zod";

const emptyToNull = (v: unknown) => {
  if (v === null || v === undefined) return null;
  if (typeof v === "string" && v.trim() === "") return null;
  return v;
};

const emptyToUndefined = (v: unknown) => {
  if (v === null || v === undefined) return undefined;
  if (typeof v === "string" && v.trim() === "") return undefined;
  return v;
};

const optionalNullableInt = z.preprocess(
  emptyToNull,
  z.coerce.number().int().nullable()
);

const optionalNullableNonNegInt = z.preprocess(
  emptyToNull,
  z.coerce.number().int().min(0).nullable()
);

const optionalNullablePositiveInt = z.preprocess(
  (v) => {
    const cleaned = emptyToNull(v);
    if (cleaned === null) return null;
    const num = Number(cleaned);
    if (!Number.isNaN(num) && num <= 0) return null;
    return cleaned;
  },
  z.coerce.number().int().min(1).nullable()
);

const optionalNullableBool = z
  .union([z.boolean(), z.string(), z.null(), z.undefined()])
  .transform((v) => {
    if (typeof v === "boolean") return v;
    if (typeof v === "string") {
      const low = v.trim().toLowerCase();
      if (low === "true" || low === "1" || low === "sim") return true;
      if (low === "false" || low === "0" || low === "nao" || low === "não") return false;
    }
    return null;
  });

const optionalNullableSexo = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((v) => {
    if (!v) return null;
    const up = v.trim().toUpperCase();
    if (up === "M" || up === "MASCULINO") return "M" as const;
    if (up === "F" || up === "FEMININO") return "F" as const;
    if (up === "OUTRO") return "OUTRO" as const;
    return null;
  });

const optionalNullableDate = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((v) => {
    if (!v) return null;
    const trimmed = v.trim();
    return trimmed.length > 0 ? trimmed : null;
  })
  .refine(
    (v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v),
    "Use o formato YYYY-MM-DD para data_nascimento."
  );

const optionalNullableString = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((v) => {
    if (!v) return null;
    const trimmed = v.trim();
    return trimmed.length > 0 ? trimmed : null;
  });

export const rankingConsolidadoItemSchema = z
  .object({
    campeonato: z
      .string()
      .trim()
      .min(1, "Nome do campeonato é obrigatório.")
      .transform((s) => s.replace(/\s+/g, " ")),
    ano: z.preprocess(
      emptyToNull,
      z.coerce.number().int().min(1990).max(2100).nullable()
    ),
    posicao: z.preprocess(
      emptyToNull,
      z.coerce.number().int().min(1).nullable()
    ),
    jogador: z
      .string()
      .trim()
      .min(1, "Nome do jogador é obrigatório.")
      .transform((s) => s.replace(/\s+/g, " ")),
    apelido: z
      .string()
      .trim()
      .optional()
      .nullable()
      .transform((v) =>
        v && v.replace(/\s+/g, " ").length > 0 ? v.replace(/\s+/g, " ") : null
      ),
    sexo: optionalNullableSexo,
    data_nascimento: optionalNullableDate,
    jogos: z.coerce
      .number()
      .int("Jogos deve ser inteiro.")
      .min(0, "Jogos não pode ser negativo."),
    vitorias: z.coerce
      .number()
      .int("Vitórias deve ser inteiro.")
      .min(0, "Vitórias não pode ser negativo."),
    derrotas: optionalNullableNonNegInt,
    elegivel_ranking: optionalNullableBool,
    minimo_jogos: optionalNullableNonNegInt,
    pontos_campeonato: optionalNullableNonNegInt,
    pontos: optionalNullableInt,
    cortes: z.preprocess(
      (v) => (emptyToNull(v) === null ? 0 : v),
      z.coerce.number().int().min(0)
    ),
  })
  .refine((d) => d.vitorias <= d.jogos, {
    message: "Vitórias não pode ser maior que o número de jogos.",
    path: ["vitorias"],
  })
  .refine(
    (d) => d.derrotas === null || d.vitorias + d.derrotas === d.jogos,
    {
      message: "Vitórias + Derrotas deve ser igual ao total de Jogos.",
      path: ["derrotas"],
    }
  );

export const corteImportadoSchema = z.object({
  equipe: z.coerce.number().int().min(1).max(2),
  jogador: z
    .string()
    .trim()
    .min(1, "Nome do jogador do corte é obrigatório.")
    .transform((s) => s.replace(/\s+/g, " ")),
  rodada: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).optional()
  ),
  pontos_corte: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(0).optional()
  ),
});

export const rodadaImportadaSchema = z.object({
  numero_rodada: z.coerce.number().int().min(1),
  equipe: z.coerce.number().int().min(1).max(2),
  pontos_canastra: z.coerce.number().int(),
  pontos_cartas: z.coerce.number().int(),
  pontos_corte: z.coerce.number().int().min(0).optional().default(0),
  corte_jogador: optionalNullableString,
});

export const partidaDetalhadaItemSchema = z
  .object({
    campeonato: z
      .string()
      .trim()
      .min(1, "Nome do campeonato é obrigatório.")
      .transform((s) => s.replace(/\s+/g, " ")),
    ano: z.preprocess(
      emptyToNull,
      z.coerce.number().int().min(1990).max(2100).nullable()
    ),
    data_partida: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use o formato YYYY-MM-DD para data_partida.")
      .optional()
      .default(() => new Date().toISOString().slice(0, 10)),
    equipe1: z
      .array(z.string().trim().min(1))
      .length(3, "equipe1 deve conter exatamente 3 nomes de jogadores."),
    equipe2: z
      .array(z.string().trim().min(1))
      .length(3, "equipe2 deve conter exatamente 3 nomes de jogadores."),
    pontos_equipe1: z.preprocess(
      (v) => (emptyToNull(v) === null ? 0 : v),
      z.coerce.number().int("pontos_equipe1 deve ser inteiro.")
    ),
    pontos_equipe2: z.preprocess(
      (v) => (emptyToNull(v) === null ? 0 : v),
      z.coerce.number().int("pontos_equipe2 deve ser inteiro.")
    ),
    vencedor: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(1).max(2).optional()
    ),
    vitoria_antecipada: optionalNullableBool.transform((v) => v ?? false),
    duracao_segundos: optionalNullablePositiveInt,
    comentario_admin: optionalNullableString,
    cortes: z.array(corteImportadoSchema).optional().default([]),
    rodadas: z.array(rodadaImportadaSchema).optional().default([]),
  })
  .refine(
    (d) => {
      const all = [...d.equipe1, ...d.equipe2].map((n) =>
        n
          .trim()
          .replace(/\s+/g, " ")
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
      );
      return new Set(all).size === 6;
    },
    {
      message: "Os 6 jogadores da partida devem ser distintos.",
      path: ["equipe2"],
    }
  );

export type RankingConsolidadoItem = z.infer<typeof rankingConsolidadoItemSchema>;
export type PartidaDetalhadaItem = z.infer<typeof partidaDetalhadaItemSchema>;
export type CorteImportadoItem = z.infer<typeof corteImportadoSchema>;
