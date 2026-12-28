"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Trophy,
  Users,
  Upload,
  LogOut,
  ShieldCheck,
  SlidersHorizontal,
  UserCog,
  FileClock,
  Database,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { PortalRole, PortalUser } from "@/types/domain";

interface AdminNavProps {
  user: PortalUser;
}

const ROLE_LABELS: Record<PortalRole, { label: string; color: string }> = {
  ADMIN_GERAL: {
    label: "Admin Geral",
    color: "bg-emerald-500/20 text-emerald-300 border-emerald-400/30",
  },
  ADMIN_CAMPEONATO: {
    label: "Admin de Campeonato",
    color: "bg-amber-400/20 text-amber-300 border-amber-400/30",
  },
  SECRETARIO: {
    label: "Secretário",
    color: "bg-sky-500/20 text-sky-300 border-sky-400/30",
  },
  SEM_PERMISSAO: {
    label: "Aguardando Liberação",
    color: "bg-white/10 text-white/65 border-white/15",
  },
};

export function AdminNav({ user }: AdminNavProps) {
  const pathname = usePathname();
  const router = useRouter();

  const links = [
    ...(user.role !== "SEM_PERMISSAO"
      ? [
          {
            href: "/admin",
            label: "Campeonatos",
            icon: Trophy,
            exact: true,
          },
          {
            href: "/admin/importar",
            label: user.isAdminGeral ? "Importar Histórico" : "Importar Partidas",
            icon: Upload,
            exact: false,
          },
          {
            href: "/admin/configuracoes",
            label: "Parâmetros",
            icon: SlidersHorizontal,
            exact: false,
          },
        ]
      : []),
    ...(user.isAdminGeral
      ? [
          {
            href: "/admin/jogadores",
            label: "Jogadores",
            icon: Users,
            exact: false,
          },
          {
            href: "/admin/usuarios",
            label: "Usuários",
            icon: UserCog,
            exact: false,
          },
          {
            href: "/admin/auditoria",
            label: "Auditoria",
            icon: FileClock,
            exact: false,
          },
          {
            href: "/admin/armazenamento",
            label: "Uso do Banco & Armazenamento",
            icon: Database,
            exact: false,
          },
        ]
      : []),
  ];

  const badge = ROLE_LABELS[user.role];

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <div className="mb-6 flex flex-col justify-between gap-3 rounded-2xl border border-white/15 bg-black/55 p-3.5 lg:flex-row lg:items-center">
      <div className="flex flex-wrap items-center gap-1.5">
        {links.map((item) => {
          const Icon = item.icon;
          const active = item.exact
            ? pathname === item.href ||
              pathname.startsWith("/admin/campeonatos")
            : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition sm:text-sm ${
                active
                  ? "bg-brand-red text-white shadow-md"
                  : "text-white/75 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-white/10 pt-2.5 lg:border-t-0 lg:pt-0">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badge.color}`}
          >
            <ShieldCheck className="h-3 w-3" />
            {badge.label}
          </span>
          <span className="max-w-[160px] truncate text-xs font-medium text-white/80">
            {user.nome}
          </span>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/80 hover:bg-brand-red hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" /> Sair
        </button>
      </div>
    </div>
  );
}
