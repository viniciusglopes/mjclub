import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/* Peças do site público. Painel e área legada seguem em `components/ui.tsx`. */

const BOTAO =
  "inline-flex items-center justify-center rounded-full px-6 py-3.5 text-center text-base font-semibold transition-colors disabled:cursor-wait disabled:opacity-60";

const VARIANTES = {
  tinta: "bg-tinta text-creme hover:bg-carvao",
  ouro: "bg-ouro text-tinta hover:bg-ouro-claro",
  marca: "bg-marca text-marca-sobre hover:brightness-110",
  contorno: "border-2 border-current hover:bg-current/10",
} as const;

type Variante = keyof typeof VARIANTES;

export function classeBotao(variante: Variante = "tinta", extra = "") {
  return `${BOTAO} ${VARIANTES[variante]} ${extra}`;
}

export function BotaoLink({
  variante,
  className,
  ...props
}: ComponentProps<typeof Link> & { variante?: Variante }) {
  return <Link className={classeBotao(variante, className)} {...props} />;
}

export function Faixa({
  children,
  className = "",
  miolo = "",
  ...props
}: ComponentProps<"section"> & { miolo?: string }) {
  return (
    <section className={`scroll-mt-16 ${className}`} {...props}>
      <div className={`mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-24 ${miolo}`}>{children}</div>
    </section>
  );
}

export function Titulo({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <h2 className={`titulo max-w-3xl text-[clamp(2.2rem,6vw,3.9rem)] ${className}`}>{children}</h2>
  );
}

export function Campo({
  rotulo,
  dica,
  erro,
  className = "",
  children,
}: {
  rotulo: string;
  dica?: string;
  erro?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block font-medium">{rotulo}</span>
      {children}
      {dica ? <span className="mt-1.5 block text-sm opacity-80">{dica}</span> : null}
      {erro ? (
        <span role="alert" className="mt-1.5 block font-semibold text-[#8f1d12]">
          {erro}
        </span>
      ) : null}
    </label>
  );
}

export const classeCampo =
  "h-13 w-full rounded-xl border-2 border-tinta/70 bg-papel px-4 text-base text-tinta placeholder:text-fumo/80 focus:border-tinta aria-invalid:border-[#8f1d12]";

export function Aviso({ tom, children }: { tom: "erro" | "ok" | "info"; children: ReactNode }) {
  const tons = {
    erro: "border-[#8f1d12] bg-[#fbe3dc] text-[#6f140b]",
    ok: "border-[#2f6b3a] bg-[#e2efd9] text-[#1e4a27]",
    info: "border-areia bg-papel text-fumo",
  };
  return (
    <div role={tom === "erro" ? "alert" : "status"} className={`rounded-xl border-2 px-4 py-3 ${tons[tom]}`}>
      {children}
    </div>
  );
}

/** Rosto do mascote com o nome: a assinatura do MJClub. */
export function Marca({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- arquivo já no tamanho certo */}
      <img src="/site/rosto.webp" alt="" width={44} height={44} className="size-11" />
      <span className="titulo text-2xl">MJClub</span>
    </span>
  );
}
