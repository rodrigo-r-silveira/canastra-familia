"use client";

import type { DemografiaDuelosComputed } from "@/lib/analytics/demografiaDuelos";
import { BatalhaSexosSection } from "@/components/hall-da-fama/BatalhaSexosSection";
import { DueloGeracoesSection } from "@/components/hall-da-fama/DueloGeracoesSection";
import { RecordesAbsolutosSection } from "@/components/hall-da-fama/RecordesAbsolutosSection";
import { RadarAniversariantesCard } from "@/components/hall-da-fama/RadarAniversariantesCard";

interface DemografiaDuelosTabProps {
  data: DemografiaDuelosComputed;
  apenasAtivos: boolean;
  onSelectPlayer?: (jogadorId: string) => void;
}

export function DemografiaDuelosTab({
  data,
  apenasAtivos,
  onSelectPlayer,
}: DemografiaDuelosTabProps) {
  return (
    <div className="space-y-6">
      <BatalhaSexosSection
        mulheres={data.mulheres}
        homens={data.homens}
        evolucaoSexo={data.evolucaoSexo}
      />

      <DueloGeracoesSection
        geracoes={data.geracoes}
        semDataNascimentoNomes={data.semDataNascimentoNomes}
        onSelectPlayer={onSelectPlayer}
      />

      <RecordesAbsolutosSection
        recordes={data.recordesAbsolutos}
        onSelectPlayer={onSelectPlayer}
      />

      <RadarAniversariantesCard
        radar={data.radarAniversariantes}
        apenasAtivos={apenasAtivos}
        onSelectPlayer={onSelectPlayer}
      />
    </div>
  );
}

