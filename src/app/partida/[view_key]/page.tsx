import { notFound } from "next/navigation";
import { createClient, getPortalUser } from "@/lib/supabase/server";
import type { JogadorSimplificado, PartidaCompleta } from "@/types/domain";
import { PlacarAoVivo } from "@/components/partida/PlacarAoVivo";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ view_key: string }>;
  searchParams: Promise<{ transfer?: string; nova?: string }>;
}

export default async function PartidaAoVivoPage({
  params,
  searchParams,
}: PageProps) {
  const { view_key } = await params;
  const { transfer, nova } = await searchParams;

  const supabase = await createClient();

  const [{ data: partidaData, error }, portalUser] = await Promise.all([
    supabase.rpc("obter_partida_publica", { p_view_key: view_key }),
    getPortalUser(),
  ]);

  if (error || !partidaData) {
    notFound();
  }

  const partida = partidaData as PartidaCompleta;

  // Verifica se o usuário autenticado tem poder de gestão sobre este campeonato
  let canManageAsAdmin = Boolean(portalUser?.isAdminGeral);
  if (portalUser && !canManageAsAdmin && portalUser.role !== "SEM_PERMISSAO") {
    const { data: camp } = await supabase
      .from("campeonatos")
      .select("id, admin_id, status, data_fim")
      .eq("id", partida.campeonato_id)
      .maybeSingle();

    if (camp) {
      const todayIso = new Date().toISOString().slice(0, 10);
      const dentroPrazo =
        camp.status === "ATIVO" &&
        (camp.data_fim === null || todayIso <= (camp.data_fim as string));
      const isDonoOuSec =
        camp.admin_id === portalUser.id ||
        portalUser.secretarioCampeonatoIds.includes(camp.id as string);
      canManageAsAdmin = dentroPrazo && isDonoOuSec;
    }
  }

  const { data: todosJogadores } = await supabase
    .from("jogadores")
    .select("id, nome, apelido")
    .eq("ativo", true)
    .order("nome", { ascending: true });

  return (
    <PlacarAoVivo
      initialPartida={partida}
      jogadoresCampeonato={(todosJogadores ?? []) as JogadorSimplificado[]}
      isAdminInitial={canManageAsAdmin}
      initialTransferCode={transfer ?? ""}
      isNewlyCreated={nova === "1"}
    />
  );
}
