import Link from "next/link";
import { Spade, Home } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <div className="rounded-3xl border border-white/15 bg-brand-dark/95 p-8 shadow-felt">
        <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-red/20 text-brand-red">
          <Spade className="h-7 w-7" />
        </span>
        <h1 className="text-2xl font-extrabold text-white">
          Mesa ou página não encontrada
        </h1>
        <p className="mt-2 text-sm text-white/65">
          Verifique se o link da partida ou campeonato foi copiado corretamente.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand-red px-5 py-3 text-sm font-bold text-white hover:bg-brand-red-dark"
        >
          <Home className="h-4 w-4" />
          Voltar para o Início
        </Link>
      </div>
    </div>
  );
}

