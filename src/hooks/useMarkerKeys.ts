"use client";

import type { StoredMarkerSession } from "@/types/domain";

const STORAGE_PREFIX = "canastra_marker_session:";

export function loadMarkerSession(viewKey: string): StoredMarkerSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${viewKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredMarkerSession>;
    if (
      typeof parsed.marker_key === "string" &&
      parsed.marker_key.length > 0
    ) {
      return {
        view_key: viewKey,
        marker_key: parsed.marker_key,
        transfer_key:
          typeof parsed.transfer_key === "string"
            ? parsed.transfer_key
            : undefined,
        marker_version:
          typeof parsed.marker_version === "number" ? parsed.marker_version : 1,
        saved_at:
          typeof parsed.saved_at === "string"
            ? parsed.saved_at
            : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveMarkerSession(session: StoredMarkerSession): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${STORAGE_PREFIX}${session.view_key}`,
      JSON.stringify(session)
    );
  } catch {
    // Ignora quota exceeded em navegadores privados restritos
  }
}

export function clearMarkerSession(viewKey: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(`${STORAGE_PREFIX}${viewKey}`);
  } catch {
    // no-op
  }
}

