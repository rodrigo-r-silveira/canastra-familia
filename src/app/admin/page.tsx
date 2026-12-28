import { redirect } from "next/navigation";
import { Clock } from "lucide-react";
import { createClient, getPortalUser } from "@/lib/supabase/server";
import type { CampeonatoRow } from "@/types/domain";
import { AdminNav } from "@/components/admin/AdminNav";
import { AdminCampeonatosManager } from "@/components/admin/AdminCampeonatosManager";

export const dynamic = "force-dynamic";

export default async function AdminHomePage() {
  const user = await getPortalUser();
  if (!user) {
    redirect("/admin/login");
  }

  if (user.role === "SEM_PERMISSAO") {
    return (
      <div>
        <AdminNav user={user} />
        <div className="mx-auto max-w-xl rounded-3xl border border-amber-400/35 bg-brand-dark/95 p-8 text-center shadow-felt">
          <Clock className="mx-auto mb-4 h-12 w-12 text-amber-300" />
          <h1 className="text-2xl font-extrabold text-white">
            Conta criada! Aguardando permissão
          </h1>
          <p className="mt-3 text-sm text-white/75">
            Você está autenticado como{" "}
            <strong className="text-emerald-300">{user.email}</strong>, mas
            ainda não possui um perfil administrativo ou delegação de
            Secretário.
          </p>
          <p className="mt-2 text-xs text-white/55">
            Informe seu e-mail ao <strong>Administrador Geral</strong> (para
            liberar o perfil de Administrador de Campeonato) ou ao organizador
            do torneio deste ano (para delegar você como{" "}
            <strong>Secretário</strong>).
          </p>
        </div>
      </div>
    );
  }

  const supabase = await createClient();
  const [{ data }, { data: cfgData }] = await Promise.all([
    supabase
      .from("campeonatos")
      .select("*")
      .order("criado_em", { ascending: false }),
    supabase
      .from("configuracoes_partida")
      .select("min_participacao_ranking_padrao")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  const defaultMinParticipacao =
    (cfgData as { min_participacao_ranking_padrao?: number } | null)
      ?.min_participacao_ranking_padrao ?? 20;

  const todos = (data ?? []) as CampeonatoRow[];

  const visiveis = user.isAdminGeral
    ? todos
    : todos.filter(
        (c) =>
          c.admin_id === user.id ||
          user.secretarioCampeonatoIds.includes(c.id)
      );

  return (
    <div>
      <AdminNav user={user} />
      <AdminCampeonatosManager
        initialCampeonatos={visiveis}
        user={user}
        defaultMinParticipacao={defaultMinParticipacao}
      />
    </div>
  );
}
