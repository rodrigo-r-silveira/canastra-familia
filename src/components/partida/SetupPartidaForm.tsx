"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  PlayCircle,
  AlertCircle,
  UserPlus,
  CheckCircle2,
  Dices,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type {
  CriarPartidaResult,
  JogadorSimplificado,
  SexoJogador,
} from "@/types/domain";
import { setupPartidaSchema } from "@/lib/schemas/partida.schema";
import { PlayerPicker } from "@/components/ranking/PlayerPicker";
import { Modal } from "@/components/ui/Modal";
import {
  SorteioModal,
  type SorteioResultado,
} from "@/components/partida/SorteioModal";
import { saveMarkerSession } from "@/hooks/useMarkerKeys";

interface SetupPartidaFormProps {
  campeonatoId: string;
  campeonatoNome: string;
  jogadores: JogadorSimplificado[];
}

export function SetupPartidaForm({
  campeonatoId,
  campeonatoNome,
  jogadores,
}: SetupPartidaFormProps) {
  const router = useRouter();
  const [jogadoresList, setJogadoresList] =
    useState<JogadorSimplificado[]>(jogadores);
  const [time1Nome, setTime1Nome] = useState("Equipe 1");
  const [time2Nome, setTime2Nome] = useState("Equipe 2");
  const [time1Ids, setTime1Ids] = useState<string[]>([]);
  const [time2Ids, setTime2Ids] = useState<string[]>([]);
  const [dataPartida, setDataPartida] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sorteioOpen, setSorteioOpen] = useState(false);

  // Modal de cadastro rápido de novo jogador (apenas criação; edição restrita ao Admin Geral)
  const [novoJogOpen, setNovoJogOpen] = useState(false);
  const [novoNome, setNovoNome] = useState("");
  const [novoApelido, setNovoApelido] = useState("");
  const [novoSexo, setNovoSexo] = useState<"" | SexoJogador>("");
  const [novoNascimento, setNovoNascimento] = useState("");
  const [novoJogSaving, setNovoJogSaving] = useState(false);
  const [novoJogError, setNovoJogError] = useState<string | null>(null);

  const isReady = time1Ids.length === 3 && time2Ids.length === 3;

  function openNovoJogadorModal() {
    setNovoNome("");
    setNovoApelido("");
    setNovoSexo("");
    setNovoNascimento("");
    setNovoJogError(null);
    setNovoJogOpen(true);
  }

  async function handleCadastrarNovoJogador(e: React.FormEvent) {
    e.preventDefault();
    setNovoJogError(null);

    const nomeTrim = novoNome.trim();
    if (nomeTrim.length < 2) {
      setNovoJogError("Informe o nome do jogador (mínimo 2 caracteres).");
      return;
    }

    setNovoJogSaving(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("cadastrar_jogador_mesa", {
        p_nome: nomeTrim,
        p_apelido: novoApelido.trim() || null,
        p_sexo: novoSexo || null,
        p_data_nascimento: novoNascimento || null,
      });

      if (error || !data) {
        throw new Error(
          error?.message ?? "Não foi possível cadastrar o jogador."
        );
      }

      const criado = data as JogadorSimplificado;
      setJogadoresList((prev) =>
        [...prev, criado].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
      );
      setNovoJogOpen(false);
      setSuccessMsg(
        `Jogador "${criado.nome}" cadastrado! Agora você já pode selecioná-lo nas equipes.`
      );
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err) {
      setNovoJogError(
        err instanceof Error ? err.message : "Erro ao cadastrar jogador."
      );
    } finally {
      setNovoJogSaving(false);
    }
  }

  async function iniciarPartida(
    t1Ids: string[],
    t2Ids: string[],
    extraParams?: { sorteioAutomatico?: boolean; cortadorNome?: string }
  ) {
    setErrorMsg(null);

    const parsed = setupPartidaSchema.safeParse({
      campeonato_id: campeonatoId,
      time1_nome: time1Nome,
      time2_nome: time2Nome,
      time1_jogadores: t1Ids,
      time2_jogadores: t2Ids,
      data_partida: dataPartida,
    });

    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? "Verifique as equipes.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("criar_partida", {
        p_campeonato_id: parsed.data.campeonato_id,
        p_time1_jogadores: parsed.data.time1_jogadores,
        p_time2_jogadores: parsed.data.time2_jogadores,
        p_time1_nome: parsed.data.time1_nome,
        p_time2_nome: parsed.data.time2_nome,
        p_data_partida: parsed.data.data_partida,
      });

      if (error || !data) {
        throw new Error(error?.message ?? "Não foi possível criar a partida.");
      }

      const result = data as CriarPartidaResult;

      // Salva marker_key e transfer_key exclusivamente no dispositivo de quem criou
      saveMarkerSession({
        view_key: result.view_key,
        marker_key: result.marker_key,
        transfer_key: result.transfer_key,
        marker_version: result.marker_version,
        saved_at: new Date().toISOString(),
      });

      const query = new URLSearchParams({ nova: "1" });
      if (extraParams?.sorteioAutomatico) {
        query.set("sorteio", "1");
        if (extraParams.cortadorNome) {
          query.set("cortador", extraParams.cortadorNome);
        }
      }

      router.push(`/partida/${result.view_key}?${query.toString()}`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro inesperado ao iniciar."
      );
      setSubmitting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await iniciarPartida(time1Ids, time2Ids);
  }

  async function handleConfirmSorteio(resultado: SorteioResultado) {
    const eq1Ids = resultado.equipe1.map((j) => j.id);
    const eq2Ids = resultado.equipe2.map((j) => j.id);
    setTime1Ids(eq1Ids);
    setTime2Ids(eq2Ids);
    await iniciarPartida(eq1Ids, eq2Ids, {
      sorteioAutomatico: true,
      cortadorNome: resultado.cortador.nome,
    });
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="rounded-3xl border border-white/15 bg-brand-dark/95 p-5 shadow-felt sm:p-8">
          <Link
            href={`/campeonato/${campeonatoId}`}
            className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-white/60 transition hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Voltar ao Campeonato
          </Link>

          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-400">
                {campeonatoNome}
              </p>
              <h1 className="mt-1 text-2xl font-extrabold text-white sm:text-3xl">
                Configurar Nova Partida
              </h1>
              <p className="mt-1 text-xs text-white/65 sm:text-sm">
                Selecione exatamente 3 jogadores distintos para cada equipe. Você
                será o marcador oficial neste dispositivo.
              </p>
            </div>

            <div className="flex flex-wrap items-end gap-2.5">
              <button
                type="button"
                disabled={jogadoresList.length < 6}
                onClick={() => setSorteioOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                title="Sortear 6 jogadores em 2 trios e definir quem começa cortando"
              >
                <Dices className="h-4 w-4" />
                <span>Sorteio</span>
                <span className="rounded-md bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-300 ring-1 ring-amber-400/40">
                  Beta
                </span>
              </button>

              <button
                type="button"
                onClick={openNovoJogadorModal}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/15 px-3.5 py-2.5 text-xs font-bold text-amber-200 transition hover:bg-amber-400/25"
              >
                <UserPlus className="h-4 w-4" />
                Novo Jogador
              </button>

              <label className="flex flex-col gap-1 text-xs font-semibold text-white/75">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-emerald-400" />
                  Data da Partida
                </span>
                <input
                  type="date"
                  value={dataPartida}
                  onChange={(e) => setDataPartida(e.target.value)}
                  className="rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-sm text-white focus:border-brand-action focus:outline-none"
                />
              </label>
            </div>
          </div>

          {errorMsg && (
            <div className="mt-5 flex items-center gap-2.5 rounded-xl border border-brand-red/60 bg-brand-red/15 px-4 py-3 text-sm font-medium text-red-200">
              <AlertCircle className="h-5 w-5 shrink-0 text-brand-red" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="mt-5 flex items-center gap-2.5 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-4 py-3 text-sm font-medium text-emerald-200">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="mt-6">
            {jogadoresList.length < 6 ? (
              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-center text-sm text-amber-200">
                <p>
                  São necessários pelo menos{" "}
                  <strong>6 jogadores cadastrados</strong> para iniciar uma
                  partida (atualmente há {jogadoresList.length}).
                </p>
                <button
                  type="button"
                  onClick={openNovoJogadorModal}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-black transition hover:bg-amber-300"
                >
                  <UserPlus className="h-4 w-4" />
                  Cadastrar Novo Jogador
                </button>
              </div>
            ) : (
              <PlayerPicker
                jogadores={jogadoresList}
                time1Ids={time1Ids}
                time2Ids={time2Ids}
                time1Nome={time1Nome}
                time2Nome={time2Nome}
                onChangeTime1Ids={setTime1Ids}
                onChangeTime2Ids={setTime2Ids}
                onChangeTime1Nome={setTime1Nome}
                onChangeTime2Nome={setTime2Nome}
              />
            )}
          </div>

          <div className="mt-8 flex flex-col-reverse gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <Link
              href={`/campeonato/${campeonatoId}`}
              className="rounded-xl border border-white/15 px-5 py-3 text-center text-sm font-semibold text-white/75 transition hover:bg-white/10 hover:text-white"
            >
              Cancelar
            </Link>

            <button
              type="submit"
              disabled={!isReady || submitting}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-action px-7 py-3.5 text-base font-bold text-black shadow-lg transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <PlayCircle className="h-5 w-5" />
              {submitting ? "Criando mesa..." : "Iniciar Partida Agora"}
            </button>
          </div>
        </div>
      </form>

      {/* Modal: Sorteio de Trios (Beta) */}
      <SorteioModal
        open={sorteioOpen}
        onClose={() => setSorteioOpen(false)}
        jogadores={jogadoresList}
        submitting={submitting}
        onConfirmAndStart={handleConfirmSorteio}
      />

      {/* Modal: Cadastrar Novo Jogador (somente criação; edição exclusiva do Admin Geral) */}
      <Modal
        open={novoJogOpen}
        onClose={() => setNovoJogOpen(false)}
        title="Cadastrar Novo Jogador"
        subtitle="O jogador ficará disponível imediatamente para seleção nas equipes. Alterações cadastrais são feitas apenas pelo Administrador Geral."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCadastrarNovoJogador} className="space-y-4">
          {novoJogError && (
            <div className="flex items-start gap-2 rounded-xl border border-brand-red/60 bg-brand-red/15 px-3.5 py-2.5 text-xs text-red-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-red" />
              <span>{novoJogError}</span>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-white/80">
              Nome completo ou principal *
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={novoNome}
              onChange={(e) => setNovoNome(e.target.value)}
              placeholder="Ex: Maria Clara"
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-brand-action focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-white/80">
              Apelido (opcional)
            </label>
            <input
              type="text"
              maxLength={50}
              value={novoApelido}
              onChange={(e) => setNovoApelido(e.target.value)}
              placeholder="Ex: Clarinha"
              className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-brand-action focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-white/80">
                Sexo (opcional)
              </label>
              <select
                value={novoSexo}
                onChange={(e) =>
                  setNovoSexo(e.target.value as "" | SexoJogador)
                }
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white focus:border-brand-action focus:outline-none"
              >
                <option value="">Não informar</option>
                <option value="F">Feminino</option>
                <option value="M">Masculino</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-white/80">
                Nascimento (opcional)
              </label>
              <input
                type="date"
                value={novoNascimento}
                onChange={(e) => setNovoNascimento(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white focus:border-brand-action focus:outline-none"
              />
            </div>
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setNovoJogOpen(false)}
              className="flex-1 rounded-xl border border-white/15 py-2.5 text-sm font-semibold text-white/80 hover:bg-white/10"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={novoJogSaving}
              className="flex-1 rounded-xl bg-brand-action py-2.5 text-sm font-bold text-black hover:bg-emerald-400 disabled:opacity-50"
            >
              {novoJogSaving ? "Cadastrando..." : "Cadastrar Jogador"}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
