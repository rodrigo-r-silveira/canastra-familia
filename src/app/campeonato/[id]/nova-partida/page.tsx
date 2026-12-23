import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { JogadorSimplificado } from "@/types/domain";
import { SetupPartidaForm } from "@/components/partida/SetupPartidaForm";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function NovaPartidaPage({ params }: PageProps) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: camp }, { data: todos }] = await Promise.all([
    supabase
      .from("campeonatos")
      .select("id, nome, status")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("jogadores")
      .select("id, nome, apelido")
      .eq("ativo", true)
      .order("nome", { ascending: true }),
  ]);

  if (!camp || camp.status !== "ATIVO") {
    notFound();
  }

  return (
    <SetupPartidaForm
      campeonatoId={camp.id as string}
      campeonatoNome={camp.nome as string}
      jogadores={(todos ?? []) as JogadorSimplificado[]}
    />
  );
}
