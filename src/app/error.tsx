"use client";

import { classeSite } from "@/app/fontes";
import { BotaoLink } from "@/components/site/ui";

/** Falha ao carregar (banco fora do ar, por exemplo): avisa sem jargão. */
export default function Erro({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className={`${classeSite} grid min-h-dvh place-items-center bg-ouro! px-5 py-12 text-center`}>
      <div>
        {/* eslint-disable-next-line @next/next/no-img-element -- arquivo já no tamanho certo */}
        <img src="/site/mascote-520.webp" alt="" width={520} height={527} className="mx-auto w-64" />
        <h1 className="titulo mt-6 text-[clamp(2.4rem,8vw,4rem)]">Voltamos já</h1>
        <p className="mx-auto mt-4 max-w-md text-lg leading-snug">
          Esta página não abriu agora. Tente de novo em alguns minutos.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={reset} className="min-h-12 rounded-full border-2 border-current px-6 font-semibold">
            Tentar de novo
          </button>
          <BotaoLink href="/">Ir para o início</BotaoLink>
        </div>
      </div>
    </main>
  );
}
