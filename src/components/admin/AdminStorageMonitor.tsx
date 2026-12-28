"use client";

import { useMemo, useState } from "react";
import {
  Database,
  RefreshCw,
  HardDrive,
  Sparkles,
  AlertCircle,
  Table2,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatDateTimeBR } from "@/lib/utils/format";

export interface TableStorageStat {
  table_name: string;
  row_count: number;
  total_bytes: number;
  data_bytes: number;
  toast_bytes?: number;
  index_bytes: number;
}

export interface DatabaseStorageStats {
  total_bytes: number;
  current_db_bytes?: number;
  templates_bytes?: number;
  limit_bytes: number;
  collected_at?: string;
  tables: TableStorageStat[];
}

interface AdminStorageMonitorProps {
  initialStats: DatabaseStorageStats | null;
  initialError?: string | null;
}

const MATCH_TABLES = new Set([
  "partidas",
  "times_partida",
  "time_jogadores",
  "rodadas",
  "partida_chaves",
]);

const TABLE_LABELS: Record<string, string> = {
  partidas: "Partidas registradas",
  rodadas: "Rodadas e cortes",
  times_partida: "Equipes por partida",
  time_jogadores: "Escalações (3×3)",
  partida_chaves: "Chaves de acesso da mesa",
  jogadores: "Cadastro de jogadores",
  campeonatos: "Edições / campeonatos",
  campeonato_jogadores: "Vínculos jogador-edição",
  campeonato_secretarios: "Secretários delegados",
  estatisticas_historicas: "Rankings históricos consolidados",
  importacoes_historico: "Lotes de importação",
  audit_logs: "Log de auditoria",
  admins: "Administradores",
  perfis: "Perfis de acesso",
  configuracoes_partida: "Parâmetros globais",
};

function formatBytesBR(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1).replace(".", ",")} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(2).replace(".", ",")} MB`;
  const gb = mb / 1024;
  return `${gb.toFixed(2).replace(".", ",")} GB`;
}

function formatNumberBR(value: number): string {
  return Math.round(value).toLocaleString("pt-BR");
}

export function AdminStorageMonitor({
  initialStats,
  initialError = null,
}: AdminStorageMonitorProps) {
  const [stats, setStats] = useState<DatabaseStorageStats | null>(initialStats);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError);
  const [refreshing, setRefreshing] = useState(false);

  async function handleRefresh() {
    setRefreshing(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("get_database_storage_stats");
      if (error || !data) {
        throw new Error(
          error?.message ?? "Não foi possível consultar o armazenamento."
        );
      }
      setStats(data as DatabaseStorageStats);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao atualizar métricas."
      );
    } finally {
      setRefreshing(false);
    }
  }

  const computed = useMemo(() => {
    if (!stats) return null;

    const totalBytes = Math.max(0, Number(stats.total_bytes) || 0);
    const limitBytes = Math.max(1, Number(stats.limit_bytes) || 524288000);
    const remainingBytes = Math.max(0, limitBytes - totalBytes);
    const usedPct = Math.min(100, (totalBytes / limitBytes) * 100);
    const exactPct = (totalBytes / limitBytes) * 100;

    const tables = [...(stats.tables ?? [])].sort(
      (a, b) => b.total_bytes - a.total_bytes
    );

    const publicTotalBytes = tables.reduce(
      (sum, t) => sum + (Number(t.total_bytes) || 0),
      0
    );
    const currentDbBytes = Number(stats.current_db_bytes) || totalBytes;
    const templatesBytes =
      stats.templates_bytes !== undefined
        ? Number(stats.templates_bytes) || 0
        : Math.max(0, totalBytes - currentDbBytes);
    const internalPostgresBytes = Math.max(0, currentDbBytes - publicTotalBytes);
    const totalPublicRows = tables.reduce(
      (sum, t) => sum + (Number(t.row_count) || 0),
      0
    );

    const partidasTable = tables.find((t) => t.table_name === "partidas");
    const totalPartidas = partidasTable?.row_count ?? 0;
    const matchTablesBytes = tables
      .filter((t) => MATCH_TABLES.has(t.table_name))
      .reduce((sum, t) => sum + (Number(t.total_bytes) || 0), 0);

    const bytesPerMatch =
      totalPartidas > 0 ? matchTablesBytes / totalPartidas : null;
    const estimatedRemainingMatches =
      bytesPerMatch && bytesPerMatch > 0
        ? Math.floor(remainingBytes / bytesPerMatch)
        : null;

    const severity: "ok" | "warn" | "danger" =
      exactPct > 85 ? "danger" : exactPct >= 70 ? "warn" : "ok";

    return {
      totalBytes,
      currentDbBytes,
      templatesBytes,
      internalPostgresBytes,
      limitBytes,
      remainingBytes,
      usedPct,
      exactPct,
      tables,
      publicTotalBytes,
      totalPublicRows,
      totalPartidas,
      matchTablesBytes,
      bytesPerMatch,
      estimatedRemainingMatches,
      severity,
    };
  }, [stats]);

  const progressColor =
    computed?.severity === "danger"
      ? "bg-brand-red"
      : computed?.severity === "warn"
      ? "bg-amber-400"
      : "bg-emerald-500";

  const statusBadge =
    computed?.severity === "danger"
      ? {
          text: "Atenção Crítica (> 85%)",
          cls: "border-brand-red/50 bg-brand-red/20 text-red-200",
          Icon: AlertTriangle,
        }
      : computed?.severity === "warn"
      ? {
          text: "Atenção (70% – 85%)",
          cls: "border-amber-400/50 bg-amber-400/20 text-amber-200",
          Icon: AlertTriangle,
        }
      : {
          text: "Uso Saudável (< 70%)",
          cls: "border-emerald-400/40 bg-emerald-500/20 text-emerald-200",
          Icon: ShieldCheck,
        };

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="rounded-3xl border border-white/15 bg-brand-dark/95 p-5 shadow-felt sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="flex items-center gap-2.5 text-2xl font-extrabold text-white sm:text-3xl">
                <Database className="h-7 w-7 text-emerald-400" />
                Uso do Banco &amp; Armazenamento
              </h1>
              {computed && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold ${statusBadge.cls}`}
                >
                  <statusBadge.Icon className="h-3.5 w-3.5" />
                  {statusBadge.text}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-white/65 sm:text-sm">
              Monitoramento em tempo real do limite gratuito de{" "}
              <strong className="text-white">500 MB</strong> no Supabase
              PostgreSQL.
              {stats?.collected_at && (
                <span className="ml-2 text-white/45">
                  · Atualizado em {formatDateTimeBR(stats.collected_at)}
                </span>
              )}
            </p>
          </div>

          <button
            type="button"
            disabled={refreshing}
            onClick={handleRefresh}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-action px-4 py-2.5 text-xs font-extrabold text-black shadow-lg transition hover:bg-emerald-400 disabled:opacity-50 sm:text-sm"
          >
            <RefreshCw
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            />
            {refreshing ? "Atualizando..." : "Atualizar Métricas"}
          </button>
        </div>

        {errorMsg && (
          <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-brand-red/60 bg-brand-red/15 px-4 py-3 text-xs font-medium text-red-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-brand-red" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {computed && (
        <>
          {/* Card Principal de Resumo + Barra de Progresso Semântica */}
          <div className="rounded-3xl border border-white/15 bg-brand-dark/95 p-5 shadow-card sm:p-7">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
              <div className="flex items-center gap-2">
                <HardDrive className="h-5 w-5 text-amber-400" />
                <h2 className="text-base font-extrabold text-white sm:text-lg">
                  Consumo Total do Banco de Dados
                </h2>
              </div>
              <span className="font-mono text-2xl font-black text-white">
                {computed.exactPct.toFixed(2).replace(".", ",")}%
              </span>
            </div>

            {/* Barra de Progresso Grande */}
            <div className="h-5 w-full overflow-hidden rounded-full border border-white/15 bg-black/60 p-0.5">
              <div
                className={`h-full rounded-full transition-all duration-500 ${progressColor}`}
                style={{ width: `${Math.max(1.2, computed.usedPct)}%` }}
              />
            </div>

            <div className="mt-2 flex items-center justify-between text-[11px] text-white/50">
              <span>0 MB</span>
              <span>70% (350 MB)</span>
              <span>85% (425 MB)</span>
              <span>500 MB (Limite Free)</span>
            </div>

            {/* 4 KPIs claros */}
            <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-2xl border border-white/10 bg-black/45 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-white/55">
                  Usado
                </p>
                <p className="mt-1 font-mono text-xl font-extrabold text-white sm:text-2xl">
                  {formatBytesBR(computed.totalBytes)}
                </p>
                <p className="mt-1 text-[11px] text-white/50">
                  {formatBytesBR(computed.publicTotalBytes)} em tabelas do app
                </p>
              </div>

              <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300/85">
                  Disponível / Restante
                </p>
                <p className="mt-1 font-mono text-xl font-extrabold text-emerald-300 sm:text-2xl">
                  {formatBytesBR(computed.remainingBytes)}
                </p>
                <p className="mt-1 text-[11px] text-emerald-200/70">
                  Espaço livre no plano atual
                </p>
              </div>

              <div className="rounded-2xl border border-amber-400/25 bg-amber-400/10 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-300/85">
                  Limite do Plano Free
                </p>
                <p className="mt-1 font-mono text-xl font-extrabold text-amber-200 sm:text-2xl">
                  500 MB
                </p>
                <p className="mt-1 text-[11px] text-amber-200/65">
                  524.288.000 bytes
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/45 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-white/55">
                  Percentual Ocupado
                </p>
                <p className="mt-1 font-mono text-xl font-extrabold text-white sm:text-2xl">
                  {computed.exactPct.toFixed(2).replace(".", ",")}%
                </p>
                <p className="mt-1 text-[11px] text-white/50">
                  Auth/Catálogos: {formatBytesBR(computed.internalPostgresBytes)}{" "}
                  · Templates: {formatBytesBR(computed.templatesBytes)}
                </p>
              </div>
            </div>

            <p className="mt-4 rounded-xl border border-white/10 bg-black/35 px-3.5 py-2.5 text-[11px] leading-relaxed text-white/60">
              <strong className="text-white/80">
                Alinhado ao painel do Supabase (&ldquo;Database&rdquo;):
              </strong>{" "}
              inclui o banco <span className="font-mono">postgres</span> (
              {formatBytesBR(computed.currentDbBytes)}) + templates do sistema (
              {formatBytesBR(computed.templatesBytes)}). Os valores de{" "}
              <span className="font-mono">WAL</span> e{" "}
              <span className="font-mono">System</span> exibidos no disco do
              painel Supabase pertencem ao volume do servidor e{" "}
              <strong className="text-white/80">não consomem</strong> a cota de
              500 MB do banco.
            </p>
          </div>

          {/* Estimativa de Capacidade (Projeção Canastra) */}
          <div className="rounded-3xl border border-emerald-400/35 bg-gradient-to-r from-emerald-500/15 via-brand-dark/95 to-amber-500/10 p-5 shadow-card sm:p-6">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div className="flex items-start gap-3.5">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40">
                  <Sparkles className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-extrabold text-white">
                    Projeção de Capacidade — Canastra da Família
                  </h2>
                  {computed.estimatedRemainingMatches !== null &&
                  computed.bytesPerMatch !== null ? (
                    <p className="mt-1 text-sm text-white/85">
                      No ritmo atual (
                      <strong className="font-mono text-amber-300">
                        ~{formatBytesBR(computed.bytesPerMatch)}
                      </strong>{" "}
                      por partida entre placares, trios, rodadas e chaves),
                      cabem aproximadamente mais{" "}
                      <strong className="font-mono text-lg text-emerald-300">
                        {formatNumberBR(computed.estimatedRemainingMatches)}{" "}
                        partidas
                      </strong>{" "}
                      no plano gratuito.
                    </p>
                  ) : (
                    <p className="mt-1 text-sm text-white/70">
                      Assim que houver partidas cadastradas no banco, o sistema
                      calculará automaticamente quantas partidas ainda cabem no
                      plano gratuito.
                    </p>
                  )}
                  <p className="mt-1.5 text-[11px] text-white/55">
                    Base do cálculo: {formatNumberBR(computed.totalPartidas)}{" "}
                    partida{computed.totalPartidas === 1 ? "" : "s"} ocupando{" "}
                    {formatBytesBR(computed.matchTablesBytes)} nas tabelas{" "}
                    <span className="font-mono">
                      partidas, times_partida, time_jogadores, rodadas,
                      partida_chaves
                    </span>
                    .
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Tabela de Detalhamento por Tabela (schema public) */}
          <div className="rounded-3xl border border-white/15 bg-brand-dark/95 p-5 shadow-card sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-base font-extrabold text-white sm:text-lg">
                  <Table2 className="h-5 w-5 text-amber-400" />
                  Detalhamento por Tabela (schema{" "}
                  <span className="font-mono text-emerald-300">public</span>)
                </h2>
                <p className="mt-0.5 text-xs text-white/60">
                  {computed.tables.length} tabelas ·{" "}
                  {formatNumberBR(computed.totalPublicRows)} registros totais ·{" "}
                  {formatBytesBR(computed.publicTotalBytes)} consumidos
                  (ordenado do maior para o menor).
                </p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-white/10 bg-black/40">
              <table className="min-w-full divide-y divide-white/10 text-left text-xs sm:text-sm">
                <thead className="bg-black/65 text-[11px] uppercase tracking-wider text-white/65">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Tabela</th>
                    <th className="px-4 py-3 text-right font-semibold">
                      Registros
                    </th>
                    <th className="px-4 py-3 text-right font-semibold">
                      Dados
                    </th>
                    <th className="px-4 py-3 text-right font-semibold">
                      Índices
                    </th>
                    <th className="px-4 py-3 text-right font-semibold">
                      Total
                    </th>
                    <th className="hidden px-4 py-3 font-semibold md:table-cell">
                      Proporção
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-white/90">
                  {computed.tables.map((t) => {
                    const sharePct =
                      computed.publicTotalBytes > 0
                        ? (t.total_bytes / computed.publicTotalBytes) * 100
                        : 0;
                    const desc = TABLE_LABELS[t.table_name];
                    const isMatchTable = MATCH_TABLES.has(t.table_name);

                    return (
                      <tr
                        key={t.table_name}
                        className="transition-colors hover:bg-white/[0.04]"
                      >
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-bold text-white">
                              {t.table_name}
                            </span>
                            {isMatchTable && (
                              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                                Partida
                              </span>
                            )}
                          </div>
                          {desc && (
                            <p className="mt-0.5 text-[11px] text-white/50">
                              {desc}
                            </p>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-white/85">
                          {formatNumberBR(t.row_count)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-white/75">
                          {formatBytesBR(t.data_bytes + (t.toast_bytes ?? 0))}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-white/75">
                          {formatBytesBR(t.index_bytes)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-bold text-amber-300">
                          {formatBytesBR(t.total_bytes)}
                        </td>
                        <td className="hidden w-40 px-4 py-3 md:table-cell">
                          <div className="flex items-center gap-2">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                              <div
                                className="h-full rounded-full bg-emerald-400"
                                style={{
                                  width: `${Math.max(2, sharePct)}%`,
                                }}
                              />
                            </div>
                            <span className="w-11 text-right font-mono text-[11px] text-white/60">
                              {sharePct.toFixed(1).replace(".", ",")}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

