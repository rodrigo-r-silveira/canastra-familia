import fs from "node:fs";
import path from "node:path";

const TABLES = [
  "campeonatos",
  "jogadores",
  "partidas",
  "times_partida",
  "time_jogadores",
  "rodadas",
  "estatisticas_historicas",
  "campeonato_jogadores",
  "campeonato_secretarios",
  "configuracoes_partida",
  "importacoes_historico",
  "admins",
  "perfis",
  "audit_logs",
] as const;

type TableName = (typeof TABLES)[number];

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = typeof value === "string" ? value : JSON.stringify(value);
  return `"${str.replace(/"/g, '""')}"`;
}

function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return "";
  const columns = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row).forEach((k) => set.add(k));
      return set;
    }, new Set<string>())
  );
  const header = columns.join(",");
  const body = rows.map((row) =>
    columns.map((col) => escapeCsvCell(row[col])).join(",")
  );
  return `\uFEFF${[header, ...body].join("\r\n")}`;
}

async function fetchAllRows(
  supabaseUrl: string,
  apiKey: string,
  table: TableName
): Promise<{ rows: Record<string, unknown>[]; error?: string }> {
  const PAGE_SIZE = 1000;
  const allRows: Record<string, unknown>[] = [];
  const baseUrl = supabaseUrl.replace(/\/$/, "");
  let from = 0;

  while (true) {
    const to = from + PAGE_SIZE - 1;
    const res = await fetch(`${baseUrl}/rest/v1/${table}?select=*`, {
      headers: {
        apikey: apiKey,
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
        Range: `${from}-${to}`,
        "Range-Unit": "items",
      },
    });

    if (!res.ok) {
      let msg = `HTTP ${res.status}`;
      try {
        const errBody = (await res.json()) as { message?: string; hint?: string };
        if (errBody?.message) msg = errBody.message;
      } catch {
        // mantém código HTTP
      }
      return { rows: allRows, error: msg };
    }

    const batch = (await res.json()) as Record<string, unknown>[];
    allRows.push(...batch);

    if (batch.length < PAGE_SIZE) {
      break;
    }
    from += PAGE_SIZE;
  }

  return { rows: allRows };
}

async function main() {
  const supabaseUrl = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ""
  ).trim();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const anonKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ""
  ).trim();
  const apiKey = serviceRoleKey || anonKey;

  if (!supabaseUrl || !apiKey) {
    console.error(
      "Erro: configure SUPABASE_URL (ou NEXT_PUBLIC_SUPABASE_URL) e SUPABASE_SERVICE_ROLE_KEY (ou NEXT_PUBLIC_SUPABASE_ANON_KEY)."
    );
    process.exit(1);
  }

  const usingServiceRole = Boolean(serviceRoleKey);
  if (!usingServiceRole) {
    console.warn(
      "⚠️  Aviso: SUPABASE_SERVICE_ROLE_KEY não definida. Usando chave pública (anon) — tabelas privadas como audit_logs/admins/perfis podem vir vazias devido ao RLS."
    );
  }

  const dateStamp = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const outDir = path.resolve(process.cwd(), "backups", `backup_${dateStamp}`);
  fs.mkdirSync(outDir, { recursive: true });

  const fullBackup: Record<string, unknown> = {
    gerado_em: new Date().toISOString(),
    projeto_supabase: supabaseUrl,
    modo_chave: usingServiceRole ? "service_role_completo" : "anon_publico",
  };

  const resumoLines: string[] = [
    `Backup Canastra da Família Silveira`,
    `Gerado em: ${new Date().toISOString()}`,
    `Modo: ${usingServiceRole ? "Service Role (Completo)" : "Anon (Apenas tabelas públicas)"}`,
    `--------------------------------------------------`,
  ];

  let errosCriticos = 0;

  for (const table of TABLES) {
    const { rows, error } = await fetchAllRows(supabaseUrl, apiKey, table);
    fullBackup[table] = rows;

    fs.writeFileSync(
      path.join(outDir, `${table}.json`),
      JSON.stringify(rows, null, 2),
      "utf8"
    );
    fs.writeFileSync(path.join(outDir, `${table}.csv`), toCsv(rows), "utf8");

    if (error && usingServiceRole) {
      errosCriticos += 1;
    }

    const status = error ? `ERRO (${error})` : `${rows.length} registros`;
    resumoLines.push(`${table.padEnd(26)} : ${status}`);
  }

  fs.writeFileSync(
    path.join(outDir, "backup_completo.json"),
    JSON.stringify(fullBackup, null, 2),
    "utf8"
  );
  fs.writeFileSync(
    path.join(outDir, "resumo.txt"),
    `${resumoLines.join("\n")}\n`,
    "utf8"
  );

  console.log(`\n✅ Backup concluído em: ${outDir}\n`);
  console.log(resumoLines.join("\n"));

  if (errosCriticos > 0) {
    console.error(
      `\n❌ ${errosCriticos} tabela(s) falharam com a chave service_role. Verifique se a chave configurada em SUPABASE_SERVICE_ROLE_KEY está correta.`
    );
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Falha ao executar backup:", err);
  process.exit(1);
});
