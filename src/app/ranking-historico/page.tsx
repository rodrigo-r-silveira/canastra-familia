import {
  loadHallDaFamaDataset,
  loadPartidasGranularesPublicas,
} from "@/lib/supabase/hallDaFamaQueries";
import { HallDaFamaClient } from "@/components/hall-da-fama/HallDaFamaClient";

export const dynamic = "force-dynamic";

export default async function RankingHistoricoPage() {
  const [{ edicoes, jogadores, registros, referenceDateIso }, partidasGranulares] =
    await Promise.all([
      loadHallDaFamaDataset(),
      loadPartidasGranularesPublicas(),
    ]);

  return (
    <HallDaFamaClient
      edicoes={edicoes}
      jogadores={jogadores}
      registros={registros}
      referenceDateIso={referenceDateIso}
      partidasGranulares={partidasGranulares}
    />
  );
}
