import { z } from "zod";

export const setupPartidaSchema = z
  .object({
    campeonato_id: z.string().uuid("Selecione um campeonato válido."),
    time1_nome: z.string().trim().min(1, "Informe o nome da Equipe 1.").max(60),
    time2_nome: z.string().trim().min(1, "Informe o nome da Equipe 2.").max(60),
    time1_jogadores: z
      .array(z.string().uuid())
      .length(3, "A Equipe 1 deve ter exatamente 3 jogadores."),
    time2_jogadores: z
      .array(z.string().uuid())
      .length(3, "A Equipe 2 deve ter exatamente 3 jogadores."),
    data_partida: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.")
      .optional(),
  })
  .refine(
    (data) => {
      const todos = [...data.time1_jogadores, ...data.time2_jogadores];
      return new Set(todos).size === 6;
    },
    {
      message: "Todos os 6 jogadores devem ser distintos entre as duas equipes.",
      path: ["time2_jogadores"],
    }
  );

export const rodadaInputSchema = z.object({
  numero_rodada: z.coerce
    .number()
    .int("Rodada deve ser um número inteiro.")
    .min(1, "Rodada mínima é 1."),
  pontos_canastra: z.coerce
    .number()
    .int("Informe um número inteiro.")
    .min(-5000, "Valor muito baixo.")
    .max(50000, "Valor muito alto.")
    .refine(
      (v) => v % 100 === 0,
      "Os pontos de canastras devem ser múltiplos de 100."
    ),
  pontos_cartas: z.coerce
    .number()
    .int("Informe um número inteiro.")
    .min(-5000, "Valor muito baixo.")
    .max(50000, "Valor muito alto.")
    .refine(
      (v) => v % 10 === 0,
      "Os pontos de cartas devem ser múltiplos de 10."
    ),
  pontos_corte: z.coerce.number().int().min(0).nullable().optional(),
  corte_jogador_id: z.string().uuid().nullable().optional(),
});

export const transferKeySchema = z.object({
  transfer_key: z
    .string()
    .trim()
    .min(6, "Informe uma chave de transferência válida.")
    .max(40, "Chave de transferência muito longa."),
});

export type SetupPartidaInput = z.infer<typeof setupPartidaSchema>;
export type RodadaInput = z.infer<typeof rodadaInputSchema>;

