import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { AdminRole, PortalRole, PortalUser } from "@/types/domain";

export async function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      "Variáveis NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY não configuradas."
    );
  }

  const cookieStore = await cookies();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Components não podem modificar cookies diretamente; middleware cuida do refresh.
        }
      },
    },
  });
}

export async function getPortalUser(): Promise<PortalUser | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const [{ data: adminRow }, { data: secRows }, { data: perfilRow }] =
    await Promise.all([
      supabase
        .from("admins")
        .select("user_id, nome, email, role")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("campeonato_secretarios")
        .select("campeonato_id")
        .eq("user_id", user.id),
      supabase
        .from("perfis")
        .select("nome, email")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

  const adminRole = (adminRow?.role as AdminRole | undefined) ?? null;
  const secretarioCampeonatoIds = (secRows ?? []).map(
    (r) => r.campeonato_id as string
  );

  let role: PortalRole = "SEM_PERMISSAO";
  if (adminRole === "ADMIN_GERAL") {
    role = "ADMIN_GERAL";
  } else if (adminRole === "ADMIN_CAMPEONATO") {
    role = "ADMIN_CAMPEONATO";
  } else if (secretarioCampeonatoIds.length > 0) {
    role = "SECRETARIO";
  }

  const metaNome =
    (user.user_metadata?.full_name as string | undefined) ??
    (user.user_metadata?.name as string | undefined) ??
    (user.user_metadata?.nome as string | undefined);

  return {
    id: user.id,
    email:
      (adminRow?.email as string | undefined) ??
      (perfilRow?.email as string | undefined) ??
      user.email ??
      "",
    nome:
      (adminRow?.nome as string | null | undefined) ??
      (perfilRow?.nome as string | null | undefined) ??
      metaNome ??
      user.email ??
      "Usuário",
    role,
    isAdminGeral: role === "ADMIN_GERAL",
    canCreateCampeonato:
      role === "ADMIN_GERAL" || role === "ADMIN_CAMPEONATO",
    secretarioCampeonatoIds,
  };
}

/** Retorna usuário somente se for Administrador Geral (ADMIN_GERAL) */
export async function getAdminUser(): Promise<PortalUser | null> {
  const portal = await getPortalUser();
  if (!portal || !portal.isAdminGeral) return null;
  return portal;
}
