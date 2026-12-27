"use client";

import { useMemo, useState } from "react";
import {
  FileClock,
  Search,
  Pencil,
  Trash2,
  ChevronDown,
  ChevronUp,
  Globe,
  User,
  Download,
  FileJson,
  FileSpreadsheet,
} from "lucide-react";
import type { AuditLogRow } from "@/types/domain";
import { formatDateTimeBR, normalizeText } from "@/lib/utils/format";

interface AdminAuditLogViewerProps {
  initialLogs: AuditLogRow[];
}

const TABELA_LABELS: Record<string, string> = {
  campeonatos: "Campeonatos",
  partidas: "Partidas",
  rodadas: "Rodadas",
  times_partida: "Equipes",
  jogadores: "Jogadores",
  estatisticas_historicas: "Estatísticas",
};

export function AdminAuditLogViewer({ initialLogs }: AdminAuditLogViewerProps) {
  const [tipoFiltro, setTipoFiltro] = useState<"TODOS" | "EDICAO" | "EXCLUSAO">(
    "TODOS"
  );
  const [tabelaFiltro, setTabelaFiltro] = useState<string>("TODAS");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = normalizeText(search);
    return initialLogs.filter((log) => {
      if (tipoFiltro !== "TODOS" && log.tipo_mudanca !== tipoFiltro) {
        return false;
      }
      if (tabelaFiltro !== "TODAS" && log.tabela_origem !== tabelaFiltro) {
        return false;
      }
      if (!q) return true;
      return (
        normalizeText(log.resumo).includes(q) ||
        normalizeText(log.usuario_email).includes(q) ||
        normalizeText(log.ip_origem ?? "").includes(q) ||
        normalizeText(log.tabela_origem).includes(q)
      );
    });
  }, [initialLogs, tipoFiltro, tabelaFiltro, search]);

  function triggerDownload(content: string, filename: string, mime: string) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleExportJson() {
    const stamp = new Date().toISOString().slice(0, 10);
    triggerDownload(
      JSON.stringify(filtered, null, 2),
      `auditoria_canastra_${stamp}.json`,
      "application/json;charset=utf-8"
    );
  }

  function handleExportCsv() {
    const escapeCell = (val: unknown): string => {
      if (val === null || val === undefined) return "";
      const str =
        typeof val === "string" ? val : JSON.stringify(val);
      return `"${str.replace(/"/g, '""')}"`;
    };

    const headers = [
      "id",
      "data_hora",
      "tipo_mudanca",
      "onde",
      "registro_id",
      "resumo",
      "usuario",
      "ip_origem",
      "dados_anteriores",
      "dados_novos",
    ];

    const lines = [
      headers.join(","),
      ...filtered.map((l) =>
        [
          l.id,
          l.criado_em,
          l.tipo_mudanca,
          TABELA_LABELS[l.tabela_origem] ?? l.tabela_origem,
          l.registro_id ?? "",
          l.resumo,
          l.usuario_email,
          l.ip_origem ?? "",
          l.dados_anteriores,
          l.dados_novos,
        ]
          .map(escapeCell)
          .join(",")
      ),
    ];

    const stamp = new Date().toISOString().slice(0, 10);
    // BOM UTF-8 para preservar acentos ao abrir diretamente no Excel
    triggerDownload(
      `\uFEFF${lines.join("\r\n")}`,
      `auditoria_canastra_${stamp}.csv`,
      "text/csv;charset=utf-8"
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-white/15 bg-brand-dark/95 p-6 shadow-felt">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="flex items-center gap-2.5 text-2xl font-extrabold text-white sm:text-3xl">
              <FileClock className="h-7 w-7 text-amber-400" />
              Log de Auditoria
            </h1>
            <p className="mt-1 text-xs text-white/65 sm:text-sm">
              Histórico automático e imutável de todas as edições e exclusões de
              partidas, campeonatos e jogadores (com usuário, IP e data/hora).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-white/10 px-3 py-1 font-mono text-xs font-bold text-amber-300">
              {filtered.length} registro{filtered.length === 1 ? "" : "s"}
            </span>
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-40"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Exportar CSV
            </button>
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-400/15 px-3 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-400/25 disabled:opacity-40"
            >
              <FileJson className="h-3.5 w-3.5" />
              <Download className="h-3 w-3" />
              JSON
            </button>
          </div>
        </div>

        {/* Filtros */}
        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por resumo, usuário ou IP..."
              className="w-full rounded-xl border border-white/15 bg-black/50 py-2.5 pl-10 pr-3 text-sm text-white placeholder:text-white/35 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <select
            value={tipoFiltro}
            onChange={(e) =>
              setTipoFiltro(
                e.target.value as "TODOS" | "EDICAO" | "EXCLUSAO"
              )
            }
            className="rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
          >
            <option value="TODOS">Todos os tipos</option>
            <option value="EDICAO">Apenas Edições</option>
            <option value="EXCLUSAO">Apenas Exclusões</option>
          </select>

          <select
            value={tabelaFiltro}
            onChange={(e) => setTabelaFiltro(e.target.value)}
            className="rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
          >
            <option value="TODAS">Todas as áreas</option>
            <option value="campeonatos">Campeonatos</option>
            <option value="partidas">Partidas</option>
            <option value="rodadas">Rodadas</option>
            <option value="times_partida">Equipes</option>
            <option value="jogadores">Jogadores</option>
            <option value="estatisticas_historicas">Estatísticas</option>
          </select>
        </div>
      </div>

      {/* Lista de Logs */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-brand-dark/70 p-10 text-center text-sm text-white/55">
          Nenhum registro de auditoria encontrado para os filtros aplicados.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((log) => {
            const isDelete = log.tipo_mudanca === "EXCLUSAO";
            const isExpanded = expandedId === log.id;
            const localLabel =
              TABELA_LABELS[log.tabela_origem] ?? log.tabela_origem;

            return (
              <div
                key={log.id}
                className="rounded-2xl border border-white/15 bg-brand-dark/90 p-4 shadow-card"
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-extrabold ${
                          isDelete
                            ? "bg-brand-red/25 text-red-200 ring-1 ring-brand-red/40"
                            : "bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/35"
                        }`}
                      >
                        {isDelete ? (
                          <Trash2 className="h-3 w-3" />
                        ) : (
                          <Pencil className="h-3 w-3" />
                        )}
                        {isDelete ? "EXCLUSÃO" : "EDIÇÃO"}
                      </span>

                      <span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-bold text-white/80">
                        {localLabel}
                      </span>

                      <span className="font-mono text-[11px] text-white/55">
                        {formatDateTimeBR(log.criado_em)}
                      </span>
                    </div>

                    <p className="text-sm font-bold text-white">{log.resumo}</p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/60">
                      <span className="inline-flex items-center gap-1">
                        <User className="h-3.5 w-3.5 text-emerald-400" />
                        {log.usuario_email}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono">
                        <Globe className="h-3.5 w-3.5 text-sky-400" />
                        IP: {log.ip_origem ?? "—"}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setExpandedId(isExpanded ? null : log.id)
                    }
                    className="inline-flex shrink-0 items-center gap-1 self-start rounded-xl border border-white/15 bg-black/40 px-3 py-1.5 text-xs font-bold text-white/75 hover:bg-white/10 hover:text-white sm:self-center"
                  >
                    Detalhes
                    {isExpanded ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                {isExpanded && (
                  <div className="mt-4 grid grid-cols-1 gap-3 border-t border-white/10 pt-3 lg:grid-cols-2">
                    <div className="rounded-xl bg-black/50 p-3">
                      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-rose-300">
                        Antes
                      </p>
                      <pre className="max-h-56 overflow-auto font-mono text-[11px] text-white/75">
                        {JSON.stringify(log.dados_anteriores, null, 2)}
                      </pre>
                    </div>
                    {log.dados_novos && (
                      <div className="rounded-xl bg-black/50 p-3">
                        <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                          Depois
                        </p>
                        <pre className="max-h-56 overflow-auto font-mono text-[11px] text-white/75">
                          {JSON.stringify(log.dados_novos, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

