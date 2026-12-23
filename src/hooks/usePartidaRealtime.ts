"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import type {
  PartidaCompleta,
  StoredMarkerSession,
  ValidarMarkerKeyResult,
} from "@/types/domain";
import {
  clearMarkerSession,
  loadMarkerSession,
  saveMarkerSession,
} from "@/hooks/useMarkerKeys";

export type RealtimeStatus = "connecting" | "connected" | "error";

interface UsePartidaRealtimeOptions {
  initialPartida: PartidaCompleta;
  isAdminInitial: boolean;
}

export function usePartidaRealtime({
  initialPartida,
  isAdminInitial,
}: UsePartidaRealtimeOptions) {
  const [partida, setPartida] = useState<PartidaCompleta>(initialPartida);
  const [realtimeStatus, setRealtimeStatus] =
    useState<RealtimeStatus>("connecting");
  const [markerSession, setMarkerSession] =
    useState<StoredMarkerSession | null>(null);
  const [isMarker, setIsMarker] = useState<boolean>(false);
  const [demotedNotice, setDemotedNotice] = useState<string | null>(null);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const broadcastChannelRef = useRef<RealtimeChannel | null>(null);
  const lastSnapshotRef = useRef<string>(JSON.stringify(initialPartida));
  const inFlightRef = useRef<boolean>(false);

  const viewKey = initialPartida.view_key;
  const partidaId = initialPartida.id;

  const refreshPartida = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("obter_partida_publica", {
        p_view_key: viewKey,
      });
      if (!error && data) {
        const serialized = JSON.stringify(data);
        if (serialized !== lastSnapshotRef.current) {
          lastSnapshotRef.current = serialized;
          setPartida(data as PartidaCompleta);
        }
      }
    } finally {
      inFlightRef.current = false;
    }
  }, [viewKey]);

  const scheduleRefresh = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void refreshPartida();
    }, 120);
  }, [refreshPartida]);

  // Notifica imediatamente todos os observadores via Realtime Broadcast
  const notifySpectators = useCallback(async () => {
    const ch = broadcastChannelRef.current;
    if (!ch) return;
    try {
      await ch.send({
        type: "broadcast",
        event: "partida_updated",
        payload: { partidaId, ts: Date.now() },
      });
    } catch {
      // Fallback de polling + postgres_changes garante consistência mesmo se broadcast falhar
    }
  }, [partidaId]);

  // Valida a marker_key salva localmente sempre que a página abre ou marker_version muda
  const validateLocalSession = useCallback(
    async (
      session: StoredMarkerSession | null,
      wasPreviouslyMarker: boolean
    ) => {
      if (!session) {
        setIsMarker(false);
        return;
      }

      const supabase = createClient();
      const { data, error } = await supabase.rpc("validar_marker_key", {
        p_view_key: viewKey,
        p_marker_key: session.marker_key,
      });

      if (error || !data) {
        return;
      }

      const result = data as ValidarMarkerKeyResult;
      if (result.valida) {
        setIsMarker(true);
        if (
          typeof result.marker_version === "number" &&
          result.marker_version !== session.marker_version
        ) {
          const updated: StoredMarkerSession = {
            ...session,
            marker_version: result.marker_version,
          };
          saveMarkerSession(updated);
          setMarkerSession(updated);
        }
      } else {
        clearMarkerSession(viewKey);
        setMarkerSession(null);
        setIsMarker(false);
        if (wasPreviouslyMarker) {
          setDemotedNotice(
            "A responsabilidade de marcação foi transferida para outro dispositivo. Você agora está no modo observador."
          );
        }
      }
    },
    [viewKey]
  );

  // Carrega sessão do localStorage no mount
  useEffect(() => {
    const stored = loadMarkerSession(viewKey);
    setMarkerSession(stored);
    void validateLocalSession(stored, false);
  }, [viewKey, validateLocalSession]);

  // Revalida instantaneamente quando marker_version mudar via Realtime/sync
  useEffect(() => {
    if (
      markerSession &&
      partida.marker_version !== markerSession.marker_version
    ) {
      void validateLocalSession(markerSession, isMarker);
    }
  }, [partida.marker_version, markerSession, isMarker, validateLocalSession]);

  // Camada 1 & 2: Supabase Realtime Broadcast (instantâneo) + Postgres Changes (WAL)
  useEffect(() => {
    const supabase = createClient();
    const instanceSuffix = Math.random().toString(36).slice(2, 8);

    // Canal Broadcast compartilhado pela mesma sala da partida
    const broadcastChannel = supabase
      .channel(`partida-sync-${partidaId}`, {
        config: { broadcast: { self: false } },
      })
      .on("broadcast", { event: "partida_updated" }, () => {
        scheduleRefresh();
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setRealtimeStatus("connected");
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          setRealtimeStatus("error");
        }
      });

    broadcastChannelRef.current = broadcastChannel;

    // Canal Postgres Changes com sufixo único (evita colisão em Strict Mode / reconexão)
    const dbChannel = supabase
      .channel(`partida-db-${partidaId}-${instanceSuffix}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "partidas",
          filter: `id=eq.${partidaId}`,
        },
        () => scheduleRefresh()
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "times_partida",
          filter: `partida_id=eq.${partidaId}`,
        },
        () => scheduleRefresh()
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "time_jogadores",
          filter: `partida_id=eq.${partidaId}`,
        },
        () => scheduleRefresh()
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "rodadas",
          filter: `partida_id=eq.${partidaId}`,
        },
        () => scheduleRefresh()
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setRealtimeStatus("connected");
        }
      });

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      broadcastChannelRef.current = null;
      void supabase.removeChannel(broadcastChannel);
      void supabase.removeChannel(dbChannel);
    };
  }, [partidaId, scheduleRefresh]);

  // Camada 3: Re-sync automático ao voltar para a aba/acordar celular + polling leve de segurança
  useEffect(() => {
    if (partida.status !== "EM_ANDAMENTO") return;

    const handleWakeSync = () => {
      if (document.visibilityState === "visible") {
        void refreshPartida();
      }
    };

    window.addEventListener("focus", handleWakeSync);
    window.addEventListener("online", handleWakeSync);
    document.addEventListener("visibilitychange", handleWakeSync);

    const intervalMs = realtimeStatus === "connected" ? 4000 : 2500;
    const pollTimer = setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshPartida();
      }
    }, intervalMs);

    return () => {
      window.removeEventListener("focus", handleWakeSync);
      window.removeEventListener("online", handleWakeSync);
      document.removeEventListener("visibilitychange", handleWakeSync);
      clearInterval(pollTimer);
    };
  }, [partida.status, realtimeStatus, refreshPartida]);

  const activateMarkerSession = useCallback((session: StoredMarkerSession) => {
    saveMarkerSession(session);
    setMarkerSession(session);
    setIsMarker(true);
    setDemotedNotice(null);
  }, []);

  const canEdit =
    (isMarker || isAdminInitial) &&
    (partida.status === "EM_ANDAMENTO" || isAdminInitial);

  return {
    partida,
    realtimeStatus,
    markerSession,
    isMarker,
    isAdmin: isAdminInitial,
    canEdit,
    demotedNotice,
    dismissDemotedNotice: () => setDemotedNotice(null),
    refreshPartida,
    notifySpectators,
    activateMarkerSession,
  };
}
