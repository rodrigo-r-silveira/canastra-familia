"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  LogIn,
  ShieldCheck,
  Spade,
  Menu,
  X,
  Home,
  Trophy,
} from "lucide-react";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

interface CampeonatoAtivoNav {
  id: string;
  nome: string;
}

interface NavbarProps {
  initialIsLoggedIn?: boolean;
  campeonatoAtivo?: CampeonatoAtivoNav | null;
}

export function Navbar({
  initialIsLoggedIn = false,
  campeonatoAtivo = null,
}: NavbarProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(initialIsLoggedIn);

  useEffect(() => {
    setIsLoggedIn(initialIsLoggedIn);
  }, [initialIsLoggedIn]);

  useEffect(() => {
    const supabase = createClient();

    void supabase.auth.getSession().then(({ data }) => {
      setIsLoggedIn(Boolean(data.session?.user));
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsLoggedIn(Boolean(session?.user));
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const navItems = [
    {
      href: "/",
      label: "Início",
      title: "Página inicial",
      icon: Home,
      isActive: pathname === "/",
    },
    ...(campeonatoAtivo
      ? [
          {
            href: `/campeonato/${campeonatoAtivo.id}`,
            label: "Campeonato Atual",
            title: campeonatoAtivo.nome,
            icon: Trophy,
            isActive: pathname.startsWith(`/campeonato/${campeonatoAtivo.id}`),
          },
        ]
      : []),
    {
      href: "/ranking-historico",
      label: "Ranking Histórico",
      title: "Hall da Fama e Ranking Histórico",
      icon: Award,
      isActive: pathname.startsWith("/ranking-historico"),
    },
    {
      href: "/admin",
      label: isLoggedIn ? "Admin" : "Fazer login",
      title: isLoggedIn ? "Painel Administrativo" : "Fazer login",
      icon: isLoggedIn ? ShieldCheck : LogIn,
      isActive: pathname.startsWith("/admin"),
    },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-black/75 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="group flex items-center gap-2.5 text-white transition-opacity hover:opacity-90"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-red shadow-md shadow-brand-red/30 ring-1 ring-white/20">
            <Spade className="h-5 w-5 fill-white text-white" />
          </span>
          <div className="flex flex-col leading-tight">
            <span className="text-base font-bold tracking-tight sm:text-lg">
              Marcador de Canastra
            </span>
            <span className="text-[10px] font-medium uppercase tracking-widest text-emerald-300/80">
              Campeonato da Família
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1.5 md:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.title}
                className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-all ${
                  item.isActive
                    ? "bg-brand-red text-white shadow-md shadow-brand-red/25"
                    : "text-white/80 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Mobile Toggle */}
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label="Abrir menu"
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white md:hidden"
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Menu */}
      {menuOpen && (
        <nav className="border-t border-white/10 bg-black/95 px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.title}
                  onClick={() => setMenuOpen(false)}
                  className={`flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-semibold transition-all ${
                    item.isActive
                      ? "bg-brand-red text-white"
                      : "text-white/80 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="truncate">{item.label}</span>
                  {item.href.startsWith("/campeonato/") && campeonatoAtivo && (
                    <span className="ml-auto truncate text-xs font-normal text-white/55">
                      {campeonatoAtivo.nome}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
