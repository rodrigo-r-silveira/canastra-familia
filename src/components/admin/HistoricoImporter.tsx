"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Upload,
  FileSpreadsheet,
  FileJson,
  CheckCircle2,
  AlertCircle,
  Download,
  History,
  Sparkles,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type {
  FormatoImportacao,
  ImportacaoHistoricoLog,
  ImportacaoHistoricoResult,
  TipoDadosImportacao,
} from "@/types/domain";
import { parseCsvText } from "@/lib/utils/csv";
import {
  partidaDetalhadaItemSchema,
  rankingConsolidadoItemSchema,
  type PartidaDetalhadaItem,
  type RankingConsolidadoItem,
} from "@/lib/schemas/importacao.schema";
import {
  formatDateTimeBR,
  formatDuration,
  formatPoints,
  normalizeText,
} from "@/lib/utils/format";

interface HistoricoImporterProps {
  existingCampeonatoNames: string[];
  existingJogadores: { nome: string; apelido: string | null }[];
  initialLogs: ImportacaoHistoricoLog[];
  isAdminGeral?: boolean;
  allowedCampeonatoNames?: string[];
}

interface ValidationErrorRow {
  linha: number;
  mensagem: string;
}

const SAMPLE_CSV_CONSOLIDADO = `campeonato,ano,posicao,jogador,apelido,sexo,data_nascimento,jogos,vitorias,derrotas,elegivel_ranking,pontos_campeonato,pontos,cortes
17º Torneio de Canastra - Família Silveira,2024,1,Reinaldo,,M,1958-01-15,57,33,24,true,20,,6
17º Torneio de Canastra - Família Silveira,2024,10,Luciano Lacerda,Luciano L.,M,1986-04-20,55,22,33,true,3,,3
`;

const SAMPLE_JSON_CONSOLIDADO = JSON.stringify(
  [
    {
      campeonato: "17º Torneio de Canastra - Família Silveira",
      ano: 2024,
      posicao: 1,
      jogador: "Reinaldo",
      apelido: null,
      sexo: "M",
      data_nascimento: "1958-01-15",
      jogos: 57,
      vitorias: 33,
      derrotas: 24,
      elegivel_ranking: true,
      pontos_campeonato: 20,
      pontos: null,
      cortes: 6,
    },
    {
      campeonato: "17º Torneio de Canastra - Família Silveira",
      ano: 2024,
      posicao: 10,
      jogador: "Luciano Lacerda",
      apelido: "Luciano L.",
      sexo: "M",
      data_nascimento: "1986-04-20",
      jogos: 55,
      vitorias: 22,
      derrotas: 33,
      elegivel_ranking: true,
      pontos_campeonato: 3,
      pontos: null,
      cortes: 3,
    },
  ],
  null,
  2
);

const SAMPLE_CSV_PARTIDAS = `campeonato,ano,data_partida,equipe1,equipe2,pontos_equipe1,pontos_equipe2,vencedor,vitoria_antecipada,duracao_segundos,cortes,comentario_admin
18º Torneio de Canastra - Família Silveira,2026,2026-12-26,Reinaldo|Beth|Luciano Carlos,Emerson|Vilma|Kelly,10450,8900,1,false,4200,1:Reinaldo;2:Daniel,Partida disputada na mesa da varanda
`;

const SAMPLE_JSON_PARTIDAS = JSON.stringify(
  [
    {
      campeonato: "18º Torneio de Canastra - Família Silveira",
      ano: 2026,
      data_partida: "2026-12-26",
      equipe1: ["Reinaldo", "Beth", "Luciano Carlos"],
      equipe2: ["Emerson", "Vilma", "Kelly"],
      pontos_equipe1: 10450,
      pontos_equipe2: 8900,
      vencedor: 1,
      vitoria_antecipada: false,
      duracao_segundos: 4200,
      cortes: [
        {
          equipe: 1,
          jogador: "Reinaldo",
          rodada: 1,
          pontos_corte: 300,
        },
        {
          equipe: 2,
          jogador: "Daniel",
          rodada: 2,
          pontos_corte: 300,
        },
      ],
      comentario_admin: "Partida disputada na mesa da varanda (Daniel cortou de fora para a equipe 2)",
    },
  ],
  null,
  2
);

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function HistoricoImporter({
  existingCampeonatoNames,
  existingJogadores,
  initialLogs,
  isAdminGeral = true,
  allowedCampeonatoNames = [],
}: HistoricoImporterProps) {
  const router = useRouter();
  const [tipoDados, setTipoDados] = useState<TipoDadosImportacao>(
    isAdminGeral ? "RANKING_CONSOLIDADO" : "PARTIDAS_DETALHADAS"
  );
  const [formato, setFormato] = useState<FormatoImportacao>("JSON");
  const [nomeArquivo, setNomeArquivo] = useState<string>("");
  const [validConsolidado, setValidConsolidado] = useState<
    RankingConsolidadoItem[]
  >([]);
  const [validPartidas, setValidPartidas] = useState<PartidaDetalhadaItem[]>(
    []
  );
  const [errors, setErrors] = useState<ValidationErrorRow[]>([]);
  const [logs, setLogs] = useState<ImportacaoHistoricoLog[]>(initialLogs);
  const [importing, setImporting] = useState(false);
  const [resultMsg, setResultMsg] = useState<ImportacaoHistoricoResult | null>(
    null
  );
  const [fatalError, setFatalError] = useState<string | null>(null);

  // Mapa normalizado sem acentos/espaços extras para campeonatos e jogadores (nome + apelido)
  const existingCampSet = useMemo(
    () => new Set(existingCampeonatoNames.map((n) => normalizeText(n))),
    [existingCampeonatoNames]
  );

  const existingJogMap = useMemo(() => {
    const map = new Map<string, string>();
    existingJogadores.forEach((j) => {
      map.set(normalizeText(j.nome), j.nome);
      if (j.apelido) {
        map.set(normalizeText(j.apelido), j.nome);
      }
    });
    return map;
  }, [existingJogadores]);

  const findMatchedPlayerName = useCallback(
    (nome: string, apelido?: string | null): string | null => {
      const byNome = existingJogMap.get(normalizeText(nome));
      if (byNome) return byNome;
      if (apelido) {
        const byApelido = existingJogMap.get(normalizeText(apelido));
        if (byApelido) return byApelido;
      }
      return null;
    },
    [existingJogMap]
  );

  function resetPreview() {
    setValidConsolidado([]);
    setValidPartidas([]);
    setErrors([]);
    setResultMsg(null);
    setFatalError(null);
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    resetPreview();

    const ext = file.name.split(".").pop()?.toLowerCase();
    const detectedFormat: FormatoImportacao = ext === "json" ? "JSON" : "CSV";
    setFormato(detectedFormat);
    setNomeArquivo(file.name);

    try {
      const text = await file.text();
      let rawItems: Record<string, unknown>[] = [];

      if (detectedFormat === "JSON") {
        const parsedJson: unknown = JSON.parse(text);
        if (!Array.isArray(parsedJson)) {
          throw new Error("O arquivo JSON deve conter um array ([...]) na raiz.");
        }
        rawItems = parsedJson as Record<string, unknown>[];
      } else {
        const { rows } = parseCsvText(text);
        if (rows.length === 0) {
          throw new Error("Nenhuma linha de dados encontrada no CSV.");
        }
        rawItems = rows;
      }

      const rowErrors: ValidationErrorRow[] = [];

      if (tipoDados === "RANKING_CONSOLIDADO") {
        const parsedRows: RankingConsolidadoItem[] = [];
        rawItems.forEach((raw, idx) => {
          const normalized = {
            campeonato: raw.campeonato ?? raw.torneio ?? "",
            ano: raw.ano ?? null,
            posicao: raw.posicao ?? null,
            jogador: raw.jogador ?? raw.nome ?? "",
            apelido: raw.apelido ?? null,
            sexo: raw.sexo ?? null,
            data_nascimento: raw.data_nascimento ?? null,
            jogos: raw.jogos ?? raw.partidas ?? raw.pj ?? 0,
            vitorias: raw.vitorias ?? raw.v ?? 0,
            derrotas: raw.derrotas ?? raw.d ?? null,
            elegivel_ranking: raw.elegivel_ranking ?? null,
            minimo_jogos: raw.minimo_jogos ?? null,
            pontos_campeonato: raw.pontos_campeonato ?? null,
            pontos: raw.pontos ?? null,
            cortes: raw.cortes ?? 0,
          };
          const check = rankingConsolidadoItemSchema.safeParse(normalized);
          if (check.success) {
            parsedRows.push(check.data);
          } else {
            rowErrors.push({
              linha: idx + 1,
              mensagem: check.error.issues.map((i) => i.message).join("; "),
            });
          }
        });
        setValidConsolidado(parsedRows);
      } else {
        const parsedRows: PartidaDetalhadaItem[] = [];
        rawItems.forEach((raw, idx) => {
          const parseTeam = (val: unknown, fallbackCols: string[]): string[] => {
            if (Array.isArray(val)) return val.map((x) => String(x).trim());
            if (typeof val === "string" && val.trim().length > 0) {
              return val
                .split("|")
                .map((x) => x.trim())
                .filter(Boolean);
            }
            return fallbackCols
              .map((k) => String(raw[k] ?? "").trim())
              .filter(Boolean);
          };

          const parseCortes = (val: unknown) => {
            if (Array.isArray(val)) return val;
            if (typeof val === "string" && val.trim().length > 0) {
              // Formato CSV: "1:Reinaldo;2:Daniel" ou "1:Reinaldo:300"
              return val
                .split(";")
                .map((chunk, cIdx) => {
                  const parts = chunk.split(":").map((s) => s.trim());
                  const eq = Number.parseInt(parts[0] ?? "", 10);
                  const jogador = parts[1] ?? "";
                  const pts = parts[2] ? Number.parseInt(parts[2], 10) : undefined;
                  if (!jogador || (eq !== 1 && eq !== 2)) return null;
                  return {
                    equipe: eq,
                    jogador,
                    rodada: cIdx + 1,
                    pontos_corte: pts,
                  };
                })
                .filter((x): x is NonNullable<typeof x> => x !== null);
            }
            return [];
          };

          const normalized = {
            campeonato: raw.campeonato ?? "",
            ano: raw.ano ?? null,
            data_partida: raw.data_partida ?? raw.data ?? undefined,
            equipe1: parseTeam(raw.equipe1, ["eq1_j1", "eq1_j2", "eq1_j3"]),
            equipe2: parseTeam(raw.equipe2, ["eq2_j1", "eq2_j2", "eq2_j3"]),
            pontos_equipe1: raw.pontos_equipe1 ?? raw.pontos_eq1 ?? 0,
            pontos_equipe2: raw.pontos_equipe2 ?? raw.pontos_eq2 ?? 0,
            vencedor: raw.vencedor ?? undefined,
            vitoria_antecipada: raw.vitoria_antecipada ?? false,
            duracao_segundos: raw.duracao_segundos ?? null,
            comentario_admin: raw.comentario_admin ?? raw.comentario ?? null,
            cortes: parseCortes(raw.cortes),
            rodadas: Array.isArray(raw.rodadas) ? raw.rodadas : [],
          };

          const check = partidaDetalhadaItemSchema.safeParse(normalized);
          if (check.success) {
            parsedRows.push(check.data);
          } else {
            rowErrors.push({
              linha: idx + 1,
              mensagem: check.error.issues.map((i) => i.message).join("; "),
            });
          }
        });
        setValidPartidas(parsedRows);
      }

      setErrors(rowErrors);
    } catch (err) {
      setFatalError(
        err instanceof Error ? err.message : "Erro ao ler o arquivo."
      );
    }
  }

  const totalValid =
    tipoDados === "RANKING_CONSOLIDADO"
      ? validConsolidado.length
      : validPartidas.length;

  // Resumo pré-gravação com normalização sem acentos + inferência de minimo_jogos
  const previewSummary = useMemo(() => {
    const campSet = new Set<string>();
    const jogKeys = new Map<string, { nome: string; apelido: string | null }>();
    let minJogosInferido: number | null = null;

    if (tipoDados === "RANKING_CONSOLIDADO") {
      validConsolidado.forEach((r) => {
        campSet.add(normalizeText(r.campeonato));
        const key = normalizeText(r.jogador);
        if (!jogKeys.has(key)) {
          jogKeys.set(key, { nome: r.jogador, apelido: r.apelido });
        }
        if (r.elegivel_ranking === true) {
          minJogosInferido =
            minJogosInferido === null
              ? r.jogos
              : Math.min(minJogosInferido, r.jogos);
        }
      });
    } else {
      validPartidas.forEach((r) => {
        campSet.add(normalizeText(r.campeonato));
        [...r.equipe1, ...r.equipe2].forEach((n) => {
          const key = normalizeText(n);
          if (!jogKeys.has(key)) {
            jogKeys.set(key, { nome: n, apelido: null });
          }
        });
      });
    }

    let novosCamps = 0;
    campSet.forEach((c) => {
      if (!existingCampSet.has(c)) novosCamps++;
    });

    let novosJogs = 0;
    jogKeys.forEach((val) => {
      if (!findMatchedPlayerName(val.nome, val.apelido)) novosJogs++;
    });

    return {
      totalCamps: campSet.size,
      novosCamps,
      mapeadosCamps: campSet.size - novosCamps,
      totalJogs: jogKeys.size,
      novosJogs,
      mapeadosJogs: jogKeys.size - novosJogs,
      minJogosInferido,
    };
  }, [
    tipoDados,
    validConsolidado,
    validPartidas,
    existingCampSet,
    findMatchedPlayerName,
  ]);

  async function handleCommitImport() {
    if (totalValid === 0 || errors.length > 0) return;
    setImporting(true);
    setFatalError(null);

    try {
      const supabase = createClient();
      const payload =
        tipoDados === "RANKING_CONSOLIDADO" ? validConsolidado : validPartidas;

      const { data, error } = await supabase.rpc("importar_historico", {
        p_formato: formato,
        p_tipo_dados: tipoDados,
        p_nome_arquivo: nomeArquivo || "upload",
        p_payload: payload,
      });

      if (error || !data) {
        throw new Error(error?.message ?? "Falha ao gravar importação.");
      }

      const res = data as ImportacaoHistoricoResult;
      setResultMsg(res);
      setValidConsolidado([]);
      setValidPartidas([]);
      setLogs((prev) => [
        {
          id: res.lote_id,
          admin_id: null,
          formato,
          tipo_dados: tipoDados,
          nome_arquivo: nomeArquivo,
          resumo: {
            campeonatos_criados: res.campeonatos_criados,
            jogadores_criados: res.jogadores_criados,
            registros_gravados: res.registros_gravados,
          },
          criado_em: new Date().toISOString(),
        },
        ...prev,
      ]);
      router.refresh();
    } catch (err) {
      setFatalError(
        err instanceof Error ? err.message : "Erro durante a importação."
      );
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho e Templates */}
      <div className="rounded-3xl border border-white/15 bg-brand-dark/95 p-6 shadow-felt">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
              Importador de Histórico (CSV / JSON)
            </h1>
            <p className="mt-1 text-xs text-white/65 sm:text-sm">
              Validação de esquema, normalização automática de nomes (ignora
              acentos, espaços extras e vincula apelidos) e inferência da linha
              de corte (<code className="text-emerald-300">minimo_jogos</code>).
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                downloadFile(
                  tipoDados === "RANKING_CONSOLIDADO"
                    ? "modelo_ranking_historico.csv"
                    : "modelo_partidas_detalhadas.csv",
                  tipoDados === "RANKING_CONSOLIDADO"
                    ? SAMPLE_CSV_CONSOLIDADO
                    : SAMPLE_CSV_PARTIDAS,
                  "text/csv;charset=utf-8"
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15"
            >
              <Download className="h-3.5 w-3.5 text-emerald-400" /> Modelo CSV
            </button>
            <button
              type="button"
              onClick={() =>
                downloadFile(
                  tipoDados === "RANKING_CONSOLIDADO"
                    ? "modelo_ranking_historico.json"
                    : "modelo_partidas_historicas.json",
                  tipoDados === "RANKING_CONSOLIDADO"
                    ? SAMPLE_JSON_CONSOLIDADO
                    : SAMPLE_JSON_PARTIDAS,
                  "application/json"
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15"
            >
              <Download className="h-3.5 w-3.5 text-amber-300" /> Modelo JSON
            </button>
          </div>
        </div>

        {/* Seleção do Tipo de Dados */}
        <div
          className={`mt-6 grid grid-cols-1 gap-3 ${
            isAdminGeral ? "sm:grid-cols-2" : ""
          }`}
        >
          {isAdminGeral && (
            <button
              type="button"
              onClick={() => {
                setTipoDados("RANKING_CONSOLIDADO");
                resetPreview();
              }}
              className={`rounded-2xl border-2 p-4 text-left transition ${
                tipoDados === "RANKING_CONSOLIDADO"
                  ? "border-brand-action bg-brand-action/15"
                  : "border-white/10 bg-black/35 hover:border-white/25"
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-white">
                <FileSpreadsheet className="h-5 w-5 text-emerald-400" />
                Ranking Consolidado por Ano (Admin Geral)
              </div>
              <p className="mt-1 text-xs text-white/65">
                Suporta{" "}
                <code className="text-emerald-300">
                  campeonato, ano, posicao, jogador, apelido, sexo,
                  data_nascimento, jogos, vitorias, derrotas, elegivel_ranking,
                  pontos_campeonato, pontos, cortes
                </code>
                .
              </p>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setTipoDados("PARTIDAS_DETALHADAS");
              resetPreview();
            }}
            className={`rounded-2xl border-2 p-4 text-left transition ${
              tipoDados === "PARTIDAS_DETALHADAS"
                ? "border-brand-red bg-brand-red/15"
                : "border-white/10 bg-black/35 hover:border-white/25"
            }`}
          >
            <div className="flex items-center gap-2 font-bold text-white">
              <FileJson className="h-5 w-5 text-brand-red" />
              Partidas Detalhadas (3×3)
            </div>
            <p className="mt-1 text-xs text-white/65">
              Jogo a jogo com{" "}
              <code className="text-red-300">
                equipe1, equipe2, pontos_equipe1/2, vencedor,
                vitoria_antecipada, duracao_segundos, cortes, rodadas,
                comentario_admin
              </code>
              .
            </p>
          </button>
        </div>

        {!isAdminGeral && (
          <div className="mt-4 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3.5 text-xs text-amber-100">
            <strong>Campeonatos liberados para sua importação de partidas:</strong>{" "}
            {allowedCampeonatoNames.length > 0
              ? allowedCampeonatoNames.join(" · ")
              : "Nenhum campeonato ativo dentro do prazo encontrado para sua conta."}
          </div>
        )}

        {/* Área de Upload */}
        <label className="mt-5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-white/20 bg-black/35 p-8 text-center transition hover:border-brand-action hover:bg-black/50">
          <Upload className="mb-3 h-10 w-10 text-emerald-400" />
          <span className="text-sm font-bold text-white">
            Clique para selecionar um arquivo .CSV ou .JSON
          </span>
          <span className="mt-1 text-xs text-white/55">
            {nomeArquivo
              ? `Arquivo selecionado: ${nomeArquivo}`
              : "Nada será gravado antes da validação e confirmação na prévia abaixo."}
          </span>
          <input
            type="file"
            accept=".csv,.json,text/csv,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>

        {fatalError && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-brand-red/60 bg-brand-red/15 px-4 py-3 text-sm text-red-200">
            <AlertCircle className="h-5 w-5 shrink-0 text-brand-red" />
            <span>{fatalError}</span>
          </div>
        )}

        {resultMsg && (
          <div className="mt-4 flex items-start gap-3 rounded-2xl border border-emerald-400/50 bg-emerald-500/15 p-4 text-sm text-emerald-100">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
            <div>
              <p className="font-bold">Importação concluída com sucesso!</p>
              <p className="mt-1 text-xs text-emerald-200/85">
                {resultMsg.registros_gravados} registros gravados ·{" "}
                {resultMsg.campeonatos_criados} campeonato(s) criado(s) ·{" "}
                {resultMsg.jogadores_criados} novo(s) jogador(es) criado(s).
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Erros de validação */}
      {errors.length > 0 && (
        <div className="rounded-2xl border border-brand-red/60 bg-brand-dark/95 p-5">
          <h2 className="flex items-center gap-2 text-base font-bold text-red-300">
            <AlertCircle className="h-5 w-5 text-brand-red" />
            Erros de Validação ({errors.length}) — corrija o arquivo antes de
            gravar
          </h2>
          <ul className="mt-3 max-h-56 space-y-1.5 overflow-y-auto text-xs text-red-200">
            {errors.map((e, i) => (
              <li key={i} className="rounded-lg bg-brand-red/15 px-3 py-2">
                <strong>Linha {e.linha}:</strong> {e.mensagem}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Pré-visualização e Confirmação */}
      {totalValid > 0 && (
        <div className="space-y-4 rounded-3xl border border-emerald-400/30 bg-brand-dark/95 p-6 shadow-felt">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-extrabold text-white">
                <Sparkles className="h-5 w-5 text-emerald-400" />
                Pré-visualização ({totalValid} registros válidos)
              </h2>
              <p className="mt-1 text-xs text-white/65">
                Campeonatos: {previewSummary.mapeadosCamps} mapeados,{" "}
                <strong className="text-amber-300">
                  {previewSummary.novosCamps} novos
                </strong>{" "}
                · Jogadores: {previewSummary.mapeadosJogs} mapeados,{" "}
                <strong className="text-amber-300">
                  {previewSummary.novosJogs} novos
                </strong>
                {previewSummary.minJogosInferido !== null && (
                  <>
                    {" "}
                    · Linha de corte inferida:{" "}
                    <strong className="text-emerald-300">
                      ≥ {previewSummary.minJogosInferido} jogos
                    </strong>
                  </>
                )}
              </p>
            </div>

            <button
              type="button"
              disabled={importing || errors.length > 0}
              onClick={handleCommitImport}
              className="rounded-xl bg-brand-action px-6 py-3 text-sm font-bold text-black shadow-lg transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {importing
                ? "Gravando no Supabase..."
                : `Confirmar e Importar (${totalValid})`}
            </button>
          </div>

          <div className="max-h-96 overflow-auto rounded-xl border border-white/10 bg-black/40">
            {tipoDados === "RANKING_CONSOLIDADO" ? (
              <table className="min-w-full divide-y divide-white/10 text-left text-xs">
                <thead className="bg-black/60 text-white/65">
                  <tr>
                    <th className="px-3 py-2.5">#</th>
                    <th className="px-3 py-2.5">Campeonato</th>
                    <th className="px-3 py-2.5">Jogador</th>
                    <th className="px-3 py-2.5 text-center">PJ / V / D</th>
                    <th className="px-3 py-2.5 text-center">Elegível</th>
                    <th className="px-3 py-2.5 text-center">Pts Camp.</th>
                    <th className="px-3 py-2.5 text-center">Cortes</th>
                    <th className="px-3 py-2.5 text-right">Pts Partida</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-white/90">
                  {validConsolidado.slice(0, 100).map((row, idx) => {
                    const campExists = existingCampSet.has(
                      normalizeText(row.campeonato)
                    );
                    const matchedJog = findMatchedPlayerName(
                      row.jogador,
                      row.apelido
                    );
                    const derrotas = row.derrotas ?? row.jogos - row.vitorias;

                    return (
                      <tr key={idx}>
                        <td className="px-3 py-2 font-bold text-white/60">
                          {row.posicao ?? idx + 1}
                        </td>
                        <td className="px-3 py-2">
                          <span className="font-semibold">{row.campeonato}</span>
                          <span
                            className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              campExists
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "bg-amber-400/20 text-amber-300"
                            }`}
                          >
                            {campExists ? "Mapeado" : "Novo"}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <span>{row.jogador}</span>
                          {row.apelido && (
                            <span className="ml-1 text-white/50">
                              ({row.apelido})
                            </span>
                          )}
                          <span
                            className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              matchedJog
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "bg-amber-400/20 text-amber-300"
                            }`}
                          >
                            {matchedJog
                              ? matchedJog !== row.jogador
                                ? `→ ${matchedJog}`
                                : "Mapeado"
                              : "Novo"}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-center font-mono">
                          {row.jogos} / {row.vitorias} / {derrotas}
                        </td>
                        <td className="px-3 py-2 text-center">
                          {row.elegivel_ranking === null ? (
                            "—"
                          ) : row.elegivel_ranking ? (
                            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                              Sim
                            </span>
                          ) : (
                            <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-white/60">
                              Não
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-center font-mono font-bold text-amber-300">
                          {row.pontos_campeonato ?? "—"}
                        </td>
                        <td className="px-3 py-2 text-center">{row.cortes}</td>
                        <td className="px-3 py-2 text-right font-mono text-white/75">
                          {row.pontos !== null ? formatPoints(row.pontos) : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <table className="min-w-full divide-y divide-white/10 text-left text-xs">
                <thead className="bg-black/60 text-white/65">
                  <tr>
                    <th className="px-3 py-2.5">Campeonato / Data</th>
                    <th className="px-3 py-2.5">Trio 1</th>
                    <th className="px-3 py-2.5">Trio 2</th>
                    <th className="px-3 py-2.5 text-center">Placar</th>
                    <th className="px-3 py-2.5 text-center">Duração / Cortes</th>
                    <th className="px-3 py-2.5">Obs. / Comentário</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-white/90">
                  {validPartidas.slice(0, 100).map((row, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2">
                        <div className="font-semibold">{row.campeonato}</div>
                        <div className="text-[11px] text-white/50">
                          {row.data_partida}
                          {row.vitoria_antecipada && (
                            <span className="ml-1.5 rounded bg-amber-400/20 px-1 py-0.5 text-[10px] font-bold text-amber-300">
                              Antecipada
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2">{row.equipe1.join(" · ")}</td>
                      <td className="px-3 py-2">{row.equipe2.join(" · ")}</td>
                      <td className="px-3 py-2 text-center font-mono font-bold">
                        {formatPoints(row.pontos_equipe1)} ×{" "}
                        {formatPoints(row.pontos_equipe2)}
                      </td>
                      <td className="px-3 py-2 text-center text-[11px]">
                        <div className="text-white/75">
                          {row.duracao_segundos !== null
                            ? formatDuration(row.duracao_segundos)
                            : "—"}
                        </div>
                        {row.cortes.length > 0 && (
                          <div className="mt-0.5 text-amber-300">
                            {row.cortes
                              .map((c) => `T${c.equipe}: ${c.jogador}`)
                              .join(" · ")}
                          </div>
                        )}
                      </td>
                      <td className="max-w-[200px] truncate px-3 py-2 text-[11px] text-sky-200/85">
                        {row.comentario_admin ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Histórico de Lotes Importados */}
      <div className="rounded-2xl border border-white/15 bg-brand-dark/95 p-5 shadow-card">
        <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-white">
          <History className="h-4 w-4 text-white/60" />
          Lotes Importados Anteriormente
        </h2>
        {logs.length === 0 ? (
          <p className="text-xs text-white/50">
            Nenhuma importação realizada ainda.
          </p>
        ) : (
          <ul className="space-y-2 text-xs">
            {logs.map((l) => (
              <li
                key={l.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/40 px-4 py-3"
              >
                <div>
                  <p className="font-bold text-white">
                    {l.nome_arquivo}{" "}
                    <span className="ml-1 rounded bg-white/10 px-1.5 py-0.5 text-[10px]">
                      {l.formato}
                    </span>
                  </p>
                  <p className="mt-0.5 text-white/55">
                    {l.tipo_dados} · {formatDateTimeBR(l.criado_em)}
                  </p>
                </div>
                <div className="text-right text-emerald-300">
                  {l.resumo.registros_gravados ?? 0} registros ·{" "}
                  {l.resumo.campeonatos_criados ?? 0} camps ·{" "}
                  {l.resumo.jogadores_criados ?? 0} jogadores
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
