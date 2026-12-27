import { redirect } from "next/navigation";
import { createClient, getPortalUser } from "@/lib/supabase/server";
import type { AuditLogRow } from "@/types/domain";
import { AdminNav } from "@/components/admin/AdminNav";
import { AdminAuditLogViewer } from "@/components/admin/AdminAuditLogViewer";

export const dynamic = "force-dynamic";

export default async function AdminAuditoriaPage() {
  const user = await getPortalUser();
  if (!user) {
    redirect("/admin/login");
  }
  if (!user.isAdminGeral) {
    redirect("/admin");
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("audit_logs")
    .select("*")
    .order("criado_em", { ascending: false })
    .limit(150);

  return (
    <div>
      <AdminNav user={user} />
      <AdminAuditLogViewer initialLogs={(data ?? []) as AuditLogRow[]} />
    </div>
  );
}

