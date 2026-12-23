import { redirect } from "next/navigation";
import { createClient, getAdminUser } from "@/lib/supabase/server";
import type { JogadorRow } from "@/types/domain";
import { AdminNav } from "@/components/admin/AdminNav";
import { AdminJogadoresManager } from "@/components/admin/AdminJogadoresManager";

export const dynamic = "force-dynamic";

export default async function AdminJogadoresPage() {
  const admin = await getAdminUser();
  if (!admin) {
    redirect("/admin");
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("jogadores")
    .select("*")
    .order("nome", { ascending: true });

  return (
    <div>
      <AdminNav user={admin} />
      <AdminJogadoresManager
        initialJogadores={(data ?? []) as JogadorRow[]}
      />
    </div>
  );
}

