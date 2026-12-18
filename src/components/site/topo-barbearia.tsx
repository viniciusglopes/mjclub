import Link from "next/link";

import { PAINEL_NO_AR } from "@/lib/planos-app";
import { getSession } from "@/lib/session";
import { isLegacyTenant, tenantInitials } from "@/lib/tenant";
import type { Tenant } from "@/lib/types";

/** Cabeçalho e rodapé das páginas públicas de uma barbearia. */
export async function TopoBarbearia({ tenant }: { tenant: Tenant }) {
  const base = `/${tenant.slug}`;
  // Carteirinha e entrada do membro ainda são só da MJ.
  const legado = isLegacyTenant(tenant);
  const sessao = legado ? await getSession() : null;
  const membro = sessao?.kind === "member";
  const menu = [
    { href: `${base}/agendar`, nome: "Agendar" },
    { href: `${base}/clube`, nome: "Clube" },
    { href: `${base}/clube/parceiros`, nome: "Benefícios" },
  ];

  return (
    <header className="no-escuro sticky top-0 z-30 bg-tinta text-creme">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link href={base} className="flex min-w-0 items-center gap-3">
          <Selo tenant={tenant} className="size-10 text-base" />
          <span className="titulo truncate text-xl sm:text-2xl">{tenant.name}</span>
        </Link>
        <nav aria-label="Principal" className="hidden gap-7 font-medium sm:flex">
          {menu.map((m) => (
            <Link key={m.href} href={m.href} className="py-2 underline-offset-8 hover:underline">
              {m.nome}
            </Link>
          ))}
        </nav>
        {legado ? (
          <Link
            href={membro ? "/minha-conta" : "/entrar"}
            className="shrink-0 rounded-full border-2 border-creme/50 px-4 py-2 font-semibold hover:border-creme"
          >
            {membro ? "Minha carteirinha" : "Entrar"}
          </Link>
        ) : (
          <Link
            href={`${base}/agendar`}
            className="shrink-0 rounded-full bg-marca px-5 py-2.5 font-semibold text-marca-sobre"
          >
            Agendar
          </Link>
        )}
      </div>
      <nav aria-label="Seções" className="flex justify-between gap-3 border-t border-creme/15 px-5 sm:hidden">
        {menu.map((m) => (
          <Link key={m.href} href={m.href} className="py-3 font-medium">
            {m.nome}
          </Link>
        ))}
      </nav>
    </header>
  );
}

export function Selo({ tenant, className = "" }: { tenant: Tenant; className?: string }) {
  return (
    <span
      aria-hidden
      className={`titulo grid shrink-0 place-items-center rounded-full bg-marca leading-none text-marca-sobre ${className}`}
    >
      {tenantInitials(tenant)}
    </span>
  );
}

export function RodapeBarbearia({ tenant }: { tenant: Tenant }) {
  const base = `/${tenant.slug}`;
  const legado = isLegacyTenant(tenant);

  return (
    <footer className="no-escuro mt-auto bg-tinta text-creme">
      <div className="poste" aria-hidden />
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-7 px-5 py-11 sm:px-8 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="titulo text-2xl">{tenant.name}</p>
          {tenant.address ? <p className="mt-2 text-nevoa">{tenant.address}</p> : null}
          <Link href="/" className="mt-2 inline-block py-1 text-nevoa underline underline-offset-4 hover:text-creme">
            Feito com MJClub
          </Link>
        </div>
        <nav aria-label="Rodapé" className="flex flex-wrap gap-x-6">
          <Link href={`${base}/agendar`} className="py-2 hover:text-marca-clara">
            Agendar
          </Link>
          <Link href={`${base}/clube`} className="py-2 hover:text-marca-clara">
            Clube
          </Link>
          {/* Áreas com senha: sempre sem prefetch, senão o navegador pede a senha sozinho. */}
          {PAINEL_NO_AR ? (
            <Link href="/painel/entrar" prefetch={false} className="py-2 hover:text-marca-clara">
              Área da equipe
            </Link>
          ) : null}
          {legado ? (
            <>
              <Link href="/parceiro" prefetch={false} className="py-2 hover:text-marca-clara">
                Sou parceiro
              </Link>
              <Link href="/admin" prefetch={false} className="py-2 hover:text-marca-clara">
                Barbearia
              </Link>
            </>
          ) : null}
        </nav>
      </div>
    </footer>
  );
}
