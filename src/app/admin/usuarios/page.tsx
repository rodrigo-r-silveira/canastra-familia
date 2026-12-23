import { redirect } from "next/navigation";
import { createClient, getAdminUser } from "@/lib/supabase/server";
import type { AdminRole, UsuarioSistemaRow } from "@/types/domain";
import { AdminNav } from "@/components/admin/AdminNav";
import { AdminUsuariosManager } from "@/components/admin/AdminUsuariosManager";

export const dynamic = "force-dynamic";

export default async function AdminUsuariosPage() {
  const admin = await getAdminUser();
  if (!admin) {
    redirect("/admin");
  }

  const supabase = await createClient();
  const [{ data: perfis }, { data: admins }] = await Promise.all([
    supabase
      .from("perfis")
      .select("user_id, email, nome, criado_em")
      .order("criado_em", { ascending: false }),
    supabase.from("admins").select("user_id, role"),
  ]);

  const roleMap = new Map<string, AdminRole>(
    (admins ?? []).map((a) => [a.user_id as string, a.role as AdminRole])
  );

  const usuarios: UsuarioSistemaRow[] = (perfis ?? []).map((p) => ({
    user_id: p.user_id as string,
    email: p.email as string,
    nome: (p.nome as string | null) ?? null,
    criado_em: p.criado_em as string,
    admin_role: roleMap.get(p.user_id as string) ?? null,
  }));

  return (
    <div>
      <AdminNav user={admin} />
      <AdminUsuariosManager
        initialUsuarios={usuarios}
        currentUserId={admin.id}
      />
    </div>
  );
}

