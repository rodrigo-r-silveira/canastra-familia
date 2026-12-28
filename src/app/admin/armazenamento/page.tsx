import { redirect } from "next/navigation";
import { createClient, getPortalUser } from "@/lib/supabase/server";
import { AdminNav } from "@/components/admin/AdminNav";
import {
  AdminStorageMonitor,
  type DatabaseStorageStats,
} from "@/components/admin/AdminStorageMonitor";

export const dynamic = "force-dynamic";

export default async function AdminArmazenamentoPage() {
  const user = await getPortalUser();
  if (!user) {
    redirect("/admin/login");
  }
  if (!user.isAdminGeral) {
    redirect("/admin");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_database_storage_stats");

  return (
    <div>
      <AdminNav user={user} />
      <AdminStorageMonitor
        initialStats={(data as DatabaseStorageStats | null) ?? null}
        initialError={error ? error.message : null}
      />
    </div>
  );
}

