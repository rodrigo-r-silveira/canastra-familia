import { notFound, redirect } from "next/navigation";
import { createClient, getPortalUser } from "@/lib/supabase/server";
import type {
  CampeonatoRow,
  RankingCampeonatoResponse,
  SecretarioCampeonato,
} from "@/types/domain";
import { AdminNav } from "@/components/admin/AdminNav";
import { AdminCampeonatoDetail } from "@/components/admin/AdminCampeonatoDetail";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminCampeonatoPage({ params }: PageProps) {
  const user = await getPortalUser();
  if (!user) {
    redirect("/admin/login");
  }
  if (user.role === "SEM_PERMISSAO") {
    redirect("/admin");
  }

  const { id } = await params;
  const supabase = await createClient();

  const [
    { data: campData },
    { data: partidasData },
    { data: rankingData },
    { data: secretariosData },
  ] = await Promise.all([
    supabase.from("campeonatos").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("partidas")
      .select(
        "id, view_key, status, data_partida, duracao_segundos, time_vencedor_numero, comentario_admin, times_partida(numero_time, nome, total_pontos, time_jogadores(jogadores(nome)))"
      )
      .eq("campeonato_id", id)
      .order("iniciada_em", { ascending: false }),
    supabase.rpc("obter_ranking_campeonato", {
      p_campeonato_id: id,
      p_modo: "geral",
    }),
    supabase
      .from("campeonato_secretarios")
      .select("*")
      .eq("campeonato_id", id)
      .order("criado_em", { ascending: true }),
  ]);

  if (!campData) {
    notFound();
  }

  const camp = campData as CampeonatoRow;
  const isOwner = camp.admin_id === user.id;
  const isSecretario = user.secretarioCampeonatoIds.includes(camp.id);

  // Bloqueia acesso se o usuário não for Admin Geral, nem dono, nem secretário deste campeonato
  if (!user.isAdminGeral && !isOwner && !isSecretario) {
    redirect("/admin");
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const prazoEncerrado =
    camp.data_fim !== null && todayIso > camp.data_fim;
  const canEdit =
    user.isAdminGeral || (camp.status === "ATIVO" && !prazoEncerrado);
  const canEditMetadata =
    user.isAdminGeral || (camp.status === "ATIVO" && !prazoEncerrado && isOwner);
  const canManageSecretarios =
    user.isAdminGeral || (camp.status === "ATIVO" && !prazoEncerrado && isOwner);

  const rankingPayload = rankingData as RankingCampeonatoResponse | null;

  return (
    <div>
      <AdminNav user={user} />
      <AdminCampeonatoDetail
        initialCampeonato={camp}
        initialSecretarios={(secretariosData ?? []) as SecretarioCampeonato[]}
        partidas={
          (partidasData ?? []) as unknown as {
            id: string;
            view_key: string;
            status: string;
            data_partida: string;
            duracao_segundos: number | null;
            time_vencedor_numero: number | null;
            comentario_admin: string | null;
            times_partida: {
              numero_time: number;
              nome: string;
              total_pontos: number;
              time_jogadores?: { jogadores: { nome: string } | null }[];
            }[];
          }[]
        }
        rankingPreview={rankingPayload?.ranking ?? []}
        isAdminGeral={user.isAdminGeral}
        canEdit={canEdit}
        canEditMetadata={canEditMetadata}
        canManageSecretarios={canManageSecretarios}
        prazoEncerrado={prazoEncerrado}
      />
    </div>
  );
}
