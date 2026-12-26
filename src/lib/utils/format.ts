export function formatDateBR(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const parts = dateStr.split("T")[0]?.split("-");
  if (!parts || parts.length !== 3) return dateStr;
  const [year, month, day] = parts;
  return `${day}/${month}/${year}`;
}

export function formatDateTimeBR(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatPoints(value: number): string {
  return new Intl.NumberFormat("pt-BR").format(value);
}

export function formatPercent(value: number): string {
  return `${Number(value).toFixed(2).replace(".", ",")}%`;
}

export function normalizeText(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function getPlayerDisplayName(jogador: {
  nome: string;
  apelido?: string | null;
}): string {
  if (jogador.apelido && jogador.apelido.trim().length > 0) {
    return `${jogador.nome} (${jogador.apelido.trim()})`;
  }
  return jogador.nome;
}

export function getInitials(nome: string): string {
  const parts = nome.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]?.[0] ?? "";
  const second = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : (parts[0]?.[1] ?? "");
  return `${first}${second}`.toUpperCase();
}

export function isCampeonatoEmSuspenseLocal(camp: {
  suspense_mode: boolean;
  suspense_mode_data_agendada: string | null;
}): boolean {
  if (camp.suspense_mode) return true;
  if (!camp.suspense_mode_data_agendada) return false;
  const today = new Date().toISOString().slice(0, 10);
  return today >= camp.suspense_mode_data_agendada;
}

export function formatDuration(totalSeconds: number | null | undefined): string {
  if (totalSeconds === null || totalSeconds === undefined || totalSeconds < 0) {
    return "—";
  }
  const sec = Math.floor(totalSeconds);
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const seconds = sec % 60;
  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, "0")}min`;
  }
  if (minutes > 0) {
    return `${minutes}min ${String(seconds).padStart(2, "0")}s`;
  }
  return `${seconds}s`;
}

export function formatStopwatch(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const seconds = sec % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function calculateAge(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const parts = dateStr.split("T")[0]?.split("-");
  if (!parts || parts.length !== 3) return null;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!year || !month || !day) return null;

  const today = new Date();
  let age = today.getFullYear() - year;
  const mDiff = today.getMonth() + 1 - month;
  if (mDiff < 0 || (mDiff === 0 && today.getDate() < day)) {
    age--;
  }
  return age >= 0 ? age : null;
}

export function formatSexo(sexo: string | null | undefined): string {
  if (sexo === "M") return "Masculino";
  if (sexo === "F") return "Feminino";
  if (sexo === "OUTRO") return "Outro";
  return "Não informado";
}

export function formatTeamPlayers(
  jogadores: ReadonlyArray<{ nome: string }> | null | undefined,
  fallback = "Equipe"
): string {
  if (!jogadores || jogadores.length === 0) return fallback;
  return jogadores.map((j) => j.nome).join(" · ");
}

