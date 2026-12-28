import { redirect } from "next/navigation";
import { createClient, getPortalUser } from "@/lib/supabase/server";
import type { CampeonatoRow, ConfiguracoesPartida } from "@/types/domain";
import { AdminNav } from "@/components/admin/AdminNav";
import { AdminConfiguracoesForm } from "@/components/admin/AdminConfiguracoesForm";

export const dynamic = "force-dynamic";

const DEFAULT_PONTUACAO_FIM = [20, 15, 12, 10, 8, 7, 6, 5, 4, 3, 2, 1];

function parsePontuacaoArray(raw: unknown): number[] {
  if (!Array.isArray(raw)) return DEFAULT_PONTUACAO_FIM;
  const parsed = raw
    .map((v) => Number(v))
    .filter((v) => Number.isInteger(v) && v >= 0);
  return parsed.length > 0 ? parsed : DEFAULT_PONTUACAO_FIM;
}

export default async function AdminConfiguracoesPage() {
  const user = await getPortalUser();
  if (!user) {
    redirect("/admin/login");
  }
  if (user.role === "SEM_PERMISSAO") {
    redirect("/admin");
  }

  const supabase = await createClient();
  const [{ data: cfgData }, { data: campsData }] = await Promise.all([
    supabase.from("configuracoes_partida").select("*").eq("id", 1).single(),
    supabase
      .from("campeonatos")
      .select("*")
      .eq("status", "ATIVO")
      .order("criado_em", { ascending: false }),
  ]);

  const rawCfg = cfgData as Partial<ConfiguracoesPartida> | null;
  const config: ConfiguracoesPartida = {
    id: 1,
    pontos_corte: rawCfg?.pontos_corte ?? 300,
    pontos_meta_vitoria: rawCfg?.pontos_meta_vitoria ?? 10000,
    pontos_min_vitoria_antecipada: rawCfg?.pontos_min_vitoria_antecipada ?? 2000,
    min_participacao_ranking_padrao:
      rawCfg?.min_participacao_ranking_padrao ?? 20,
    pontuacao_fim_campeonato: parsePontuacaoArray(
      rawCfg?.pontuacao_fim_campeonato
    ),
    atualizado_em: rawCfg?.atualizado_em ?? new Date().toISOString(),
  };

  const todayIso = new Date().toISOString().slice(0, 10);

  // Filtra apenas campeonatos EM ABERTO (ATIVO) que o usuário controla e estão vigentes
  const campeonatosAbertosGerenciaveis = ((campsData ?? []) as CampeonatoRow[])
    .filter((c) => {
      if (c.status !== "ATIVO") return false;
      if (user.isAdminGeral) return true;
      const dentroDoPrazo = c.data_fim === null || todayIso <= c.data_fim;
      if (!dentroDoPrazo) return false;
      return (
        c.admin_id === user.id || user.secretarioCampeonatoIds.includes(c.id)
      );
    })
    .map((c) => ({
      ...c,
      pontuacao_fim_campeonato: c.pontuacao_fim_campeonato
        ? parsePontuacaoArray(c.pontuacao_fim_campeonato)
        : null,
    }));

  return (
    <div>
      <AdminNav user={user} />
      <AdminConfiguracoesForm
        initialConfig={config}
        campeonatosAbertos={campeonatosAbertosGerenciaveis}
        isAdminGeral={user.isAdminGeral}
      />
    </div>
  );
}
