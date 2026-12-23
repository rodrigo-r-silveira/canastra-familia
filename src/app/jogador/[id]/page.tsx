import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  loadHallDaFamaDataset,
  loadPartidasGranularesPublicas,
} from "@/lib/supabase/hallDaFamaQueries";
import { computePlayerProfile } from "@/lib/analytics/playerProfile";
import { PlayerProfileView } from "@/components/jogador/PlayerProfileView";

export const dynamic = "force-dynamic";

interface JogadorPageProps {
  params: Promise<{ id: string }>;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata({
  params,
}: JogadorPageProps): Promise<Metadata> {
  const { id } = await params;
  if (!UUID_REGEX.test(id)) {
    return { title: "Jogador não encontrado | Canastra Família Silveira" };
  }

  const { edicoes, jogadores, registros, referenceDateIso } =
    await loadHallDaFamaDataset();
  const profile = computePlayerProfile(
    id,
    edicoes,
    jogadores,
    registros,
    referenceDateIso
  );

  if (!profile) {
    return { title: "Jogador não encontrado | Canastra Família Silveira" };
  }

  const { jogador, conquistas } = profile;
  const titulosText =
    conquistas.ouros > 0
      ? `${conquistas.ouros} título${conquistas.ouros === 1 ? "" : "s"} · `
      : "";

  return {
    title: `${jogador.nome} — Ficha do Jogador | Canastra Família Silveira`,
    description: `${titulosText}${conquistas.pontosCampeonato} pts acumulados em ${conquistas.edicoesDisputadas} edições do Torneio de Canastra da Família Silveira.`,
  };
}

export default async function JogadorPage({ params }: JogadorPageProps) {
  const { id } = await params;
  if (!UUID_REGEX.test(id)) {
    notFound();
  }

  const [{ edicoes, jogadores, registros, referenceDateIso }, partidasGranulares] =
    await Promise.all([
      loadHallDaFamaDataset(),
      loadPartidasGranularesPublicas(),
    ]);
  const profile = computePlayerProfile(
    id,
    edicoes,
    jogadores,
    registros,
    referenceDateIso
  );

  if (!profile) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-5xl">
      <PlayerProfileView
        profile={profile}
        variant="page"
        partidasGranulares={partidasGranulares}
      />
    </div>
  );
}

