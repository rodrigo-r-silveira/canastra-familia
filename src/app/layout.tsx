import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/layout/Navbar";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-poppins",
  display: "swap",
});

function resolveMetadataBase(): URL {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : undefined) ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined) ||
    "http://localhost:3000";

  try {
    return new URL(raw);
  } catch {
    return new URL("http://localhost:3000");
  }
}

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: {
    default: "Canastra da Família Silveira",
    template: "%s | Canastra da Família Silveira",
  },
  description:
    "Placar ao vivo, ranking da edição e Hall da Fama histórico (2005–Atual)",
  applicationName: "Canastra da Família Silveira",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Canastra Silveira",
  },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Canastra da Família Silveira",
    title: "Canastra da Família Silveira",
    description:
      "Placar ao vivo, ranking da edição e Hall da Fama histórico (2005–Atual)",
  },
  twitter: {
    card: "summary_large_image",
    title: "Canastra da Família Silveira",
    description:
      "Placar ao vivo, ranking da edição e Hall da Fama histórico (2005–Atual)",
  },
};

export const viewport: Viewport = {
  themeColor: "#014A24",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let initialIsLoggedIn = false;
  let campeonatoAtivo: { id: string; nome: string } | null = null;

  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    try {
      const supabase = await createClient();
      const [{ data: userData }, { data: campData }] = await Promise.all([
        supabase.auth.getUser(),
        supabase
          .from("vw_campeonatos_publicos")
          .select("id, nome")
          .eq("status", "ATIVO")
          .order("criado_em", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);

      initialIsLoggedIn = Boolean(userData.user);
      if (campData) {
        campeonatoAtivo = {
          id: campData.id as string,
          nome: campData.nome as string,
        };
      }
    } catch {
      // Fallback silencioso se o Supabase estiver temporariamente inacessível
    }
  }

  return (
    <html lang="pt-BR" className={poppins.variable}>
      <body className="font-sans antialiased selection:bg-brand-red selection:text-white">
        <div className="flex min-h-screen flex-col">
          <Navbar
            initialIsLoggedIn={initialIsLoggedIn}
            campeonatoAtivo={campeonatoAtivo}
          />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </main>
          <footer className="border-t border-white/10 bg-black/30 py-4 text-center text-xs text-white/60">
            <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 sm:flex-row">
              <span>♠ ♥ ♦ ♣ Marcador de Canastra da Família</span>
              <span>Placar ao vivo em tempo real · Sem login para mesa</span>
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
