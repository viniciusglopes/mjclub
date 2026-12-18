import type { Metadata } from "next";

import "./globals.css";

/**
 * Layout raiz: só o esqueleto. Cada área põe o próprio cabeçalho —
 * a página do produto (`(produto)`), o site de cada barbearia (`[slug]`) e as
 * áreas que ainda são da MJ (`(legado)`).
 */
export const metadata: Metadata = {
  metadataBase: new URL("https://www.mjclub.com.br"),
  title: {
    default: "MJClub: o clube de benefícios da sua barbearia",
    template: "%s · MJClub",
  },
  description:
    "Carteirinha digital, horário marcado e vantagens em empresas parceiras, direto no navegador. Para a barbearia, gestão completa por R$ 29,90 por usuário ativo por mês.",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "MJClub",
    images: [{ url: "/site/og.jpg", width: 1200, height: 630, alt: "MJClub" }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
