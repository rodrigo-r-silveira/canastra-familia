import { redirect } from "next/navigation";
import { createClient, getAdminUser } from "@/lib/supabase/server";
import type { ConfiguracoesPartida } from "@/types/domain";
import { AdminNav } from "@/components/admin/AdminNav";
import { AdminConfiguracoesForm } from "@/components/admin/AdminConfiguracoesForm";

export const dynamic = "force-dynamic";

export default async function AdminConfiguracoesPage() {
  const admin = await getAdminUser();
  if (!admin) {
    redirect("/admin");
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("configuracoes_partida")
    .select("*")
    .eq("id", 1)
    .single();

  const config: ConfiguracoesPartida = (data as ConfiguracoesPartida | null) ?? {
    id: 1,
    pontos_corte: 300,
    pontos_meta_vitoria: 10000,
    pontos_min_vitoria_antecipada: 2000,
    atualizado_em: new Date().toISOString(),
  };

  return (
    <div>
      <AdminNav user={admin} />
      <AdminConfiguracoesForm initialConfig={config} />
    </div>
  );
}

