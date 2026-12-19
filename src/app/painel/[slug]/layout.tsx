import type { Metadata } from "next";
import type { ReactNode } from "react";

import { canManage, ROLE_LABEL } from "@/lib/painel/rules";
import { requirePanel } from "@/lib/painel/session";
import { brandStyle } from "@/lib/tenant";
import { memberCodePrefix } from "@/lib/codes";

import { signOutPanel } from "../actions";
import { PanelShell, type NavItem } from "../_ui/shell";

export const metadata: Metadata = { title: "Painel", robots: { index: false } };

export default async function PanelLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { tenant, role, user } = await requirePanel(slug);
  const base = `/painel/${tenant.slug}`;

  const nav: NavItem[] = [
    { href: base, label: "Agenda", icon: "▦" },
    { href: `${base}/vendas`, label: "Vendas", icon: "$" },
    { href: `${base}/clientes`, label: "Clientes", icon: "☺" },
    { href: `${base}/horarios`, label: "Horários", icon: "◷" },
    ...(canManage(role)
      ? [
          { href: `${base}/custos`, label: "Custos", icon: "%" },
          { href: `${base}/produtos`, label: "Produtos", icon: "▤" },
          { href: `${base}/servicos`, label: "Serviços", icon: "✂" },
          { href: `${base}/equipe`, label: "Equipe", icon: "♟" },
          { href: `${base}/barbearia`, label: "Barbearia", icon: "⚙" },
        ]
      : []),
  ];

  return (
    <div style={brandStyle({ ...tenant })}>
      <PanelShell
        nav={nav}
        tenantName={tenant.name}
        initials={memberCodePrefix(tenant.name).slice(0, 3)}
        userLabel={`${user.email ?? ""} · ${ROLE_LABEL[role]}`}
        signOut={signOutPanel}
      >
        {children}
      </PanelShell>
    </div>
  );
}
