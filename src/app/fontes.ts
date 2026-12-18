import localFont from "next/font/local";

/** Títulos do site: letra gorda de letreiro, no traço do mascote. */
export const fonteTitulo = localFont({
  src: "./fontes/caprasimo.woff2",
  variable: "--fonte-titulo",
  display: "swap",
  adjustFontFallback: "Times New Roman",
  fallback: ["Georgia", "serif"],
});

/** Texto corrido do site. */
export const fonteTexto = localFont({
  src: "./fontes/instrument-sans.woff2",
  weight: "400 700",
  variable: "--fonte-texto",
  display: "swap",
  fallback: ["system-ui", "Arial", "sans-serif"],
});

/** Classe do contêiner das páginas públicas. Painel e área legada não usam. */
export const classeSite = `site ${fonteTitulo.variable} ${fonteTexto.variable}`;
