import { redirect } from "next/navigation";
import { createClient, getPortalUser } from "@/lib/supabase/server";
import type { CampeonatoRow, ImportacaoHistoricoLog } from "@/types/domain";
import { AdminNav } from "@/components/admin/AdminNav";
import { HistoricoImporter } from "@/components/admin/HistoricoImporter";

export const dynamic = "force-dynamic";

export default async function AdminImportarPage() {
  const user = await getPortalUser();
  if (!user) {
    redirect("/admin/login");
  }
  if (user.role === "SEM_PERMISSAO") {
    redirect("/admin");
  }

  const supabase = await createClient();

  const [{ data: camps }, { data: jogs }, { data: logs }] = await Promise.all([
    supabase
      .from("campeonatos")
      .select("id, nome, admin_id, status, data_fim"),
    supabase.from("jogadores").select("nome, apelido"),
    supabase
      .from("importacoes_historico")
      .select("*")
      .order("criado_em", { ascending: false })
      .limit(20),
  ]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const allCamps = (camps ?? []) as Pick<
    CampeonatoRow,
    "id" | "nome" | "admin_id" | "status" | "data_fim"
  >[];

  const allowedCampNames = user.isAdminGeral
    ? allCamps.map((c) => c.nome)
    : allCamps
        .filter(
          (c) =>
            c.status === "ATIVO" &&
            (c.data_fim === null || todayIso <= c.data_fim) &&
            (c.admin_id === user.id ||
              user.secretarioCampeonatoIds.includes(c.id))
        )
        .map((c) => c.nome);

  return (
    <div>
      <AdminNav user={user} />
      <HistoricoImporter
        existingCampeonatoNames={allCamps.map((c) => c.nome)}
        existingJogadores={
          (jogs ?? []) as { nome: string; apelido: string | null }[]
        }
        initialLogs={(logs ?? []) as ImportacaoHistoricoLog[]}
        isAdminGeral={user.isAdminGeral}
        allowedCampeonatoNames={allowedCampNames}
      />
    </div>
  );
}
