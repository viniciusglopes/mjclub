"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

export type NavItem = { href: string; label: string; icon: string };

const STORAGE_KEY = "mjclub_menu_recolhido";

/** Menu lateral recolhível no computador (lembra a escolha); faixa inferior no celular. */
export function PanelShell({
  nav,
  tenantName,
  initials,
  userLabel,
  signOut,
  children,
}: {
  nav: NavItem[];
  tenantName: string;
  initials: string;
  userLabel: string;
  signOut: () => Promise<void>;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- preferência só existe no navegador
      setCollapsed(localStorage.getItem(STORAGE_KEY) === "1");
    } catch {
      // Navegador sem storage: fica aberto.
    }
  }, []);

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
    } catch {
      // Sem storage a escolha vale só até recarregar.
    }
  };

  const isActive = (href: string) =>
    nav[0].href === href ? pathname === href : pathname.startsWith(href);

  return (
    <div className="min-h-dvh md:flex">
      <aside
        className={`sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-surface md:flex ${
          collapsed ? "w-16" : "w-56"
        }`}
      >
        <div className="flex items-center gap-2.5 px-3 py-4">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-gold text-sm font-black text-ink">
            {initials}
          </span>
          {collapsed ? null : <span className="truncate font-bold tracking-tight">{tenantName}</span>}
        </div>

        <nav className="flex-1 space-y-1 px-2">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              title={item.label}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${
                isActive(item.href) ? "bg-gold/15 text-gold-soft" : "text-muted hover:bg-surface-2 hover:text-cream"
              }`}
            >
              <span aria-hidden className="w-4 shrink-0 text-center">
                {item.icon}
              </span>
              {collapsed ? null : <span className="truncate">{item.label}</span>}
            </Link>
          ))}
        </nav>

        <div className="space-y-1 border-t border-line p-2">
          {collapsed ? null : <p className="truncate px-3 py-1 text-xs text-muted">{userLabel}</p>}
          <button
            type="button"
            onClick={toggle}
            className="w-full rounded-lg px-3 py-2 text-left text-sm text-muted hover:bg-surface-2 hover:text-cream"
            aria-label={collapsed ? "Abrir menu" : "Recolher menu"}
          >
            {collapsed ? "»" : "« Recolher"}
          </button>
          <form action={signOut}>
            <button
              type="submit"
              title="Sair"
              className="w-full rounded-lg px-3 py-2 text-left text-sm text-muted hover:bg-surface-2 hover:text-cream"
            >
              {collapsed ? "⎋" : "Sair"}
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 md:hidden">
          <div className="flex min-w-0 items-center gap-2">
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-gold text-xs font-black text-ink">
              {initials}
            </span>
            <span className="truncate font-bold tracking-tight">{tenantName}</span>
          </div>
          <form action={signOut}>
            <button type="submit" className="text-sm text-muted hover:text-cream">
              Sair
            </button>
          </form>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-5 sm:px-6 md:pb-10">{children}</main>

        <nav className="fixed inset-x-0 bottom-0 z-20 flex overflow-x-auto border-t border-line bg-surface md:hidden">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`flex min-w-[4.5rem] flex-1 flex-col items-center gap-0.5 px-2 py-2 text-[11px] font-medium ${
                isActive(item.href) ? "text-gold-soft" : "text-muted"
              }`}
            >
              <span aria-hidden className="text-base leading-5">
                {item.icon}
              </span>
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}

/** Aviso com X. Só volta se o `id` mudar, ou seja, com fato novo. */
export function Notice({ id, children }: { id: string; children: ReactNode }) {
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- preferência só existe no navegador
      setHidden(localStorage.getItem(`mjclub_aviso_${id}`) === "1");
    } catch {
      setHidden(false);
    }
  }, [id]);

  if (hidden) return null;
  return (
    <div className="mb-4 flex items-start justify-between gap-3 rounded-lg border border-line bg-surface-2 px-4 py-3 text-sm text-muted">
      <div>{children}</div>
      <button
        type="button"
        aria-label="Fechar aviso"
        className="-m-1 p-1 text-lg leading-none hover:text-cream"
        onClick={() => {
          setHidden(true);
          try {
            localStorage.setItem(`mjclub_aviso_${id}`, "1");
          } catch {
            // Sem storage o aviso volta ao recarregar.
          }
        }}
      >
        ×
      </button>
    </div>
  );
}
