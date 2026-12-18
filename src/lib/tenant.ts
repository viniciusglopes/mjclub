import "server-only";

import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { cache } from "react";

import { memberCodePrefix } from "./codes";
import { findTenantBySlug, getPlatform, legacyTenantId } from "./db";
import type { Tenant } from "./types";

/**
 * Barbearia do endereço `/[slug]`, resolvida a cada requisição.
 *
 * O `cache` do React vale só dentro de UMA renderização: layout, página e
 * `generateMetadata` perguntam a mesma coisa e o banco responde uma vez. Nada
 * fica guardado entre requisições.
 */
export const resolveTenant = cache(
  async (slug: string): Promise<Tenant | null> => findTenantBySlug(getPlatform(), slug),
);

/** Como `resolveTenant`, mas responde 404 quando não há barbearia ativa. */
export async function requireTenant(slug: string): Promise<Tenant> {
  const tenant = await resolveTenant(slug);
  if (!tenant) notFound();
  return tenant;
}

/** A MJ ainda é dona de `/entrar`, `/minha-conta`, `/admin` e `/parceiro`. */
export function isLegacyTenant(tenant: Tenant): boolean {
  return tenant.id === legacyTenantId();
}

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const DEFAULT_BRAND = "#c8a24a";

/**
 * Cor da barbearia como variável CSS. Os utilitários `gold` do Tailwind leem
 * `--color-gold`, então sobrescrever a variável no contêiner pinta o site todo.
 * A cor vem do banco: só hexadecimal passa, para ninguém injetar CSS por ali.
 */
export function brandStyle(tenant: Tenant): CSSProperties {
  const color = HEX_COLOR.test(tenant.brandPrimary) ? tenant.brandPrimary : DEFAULT_BRAND;
  return {
    "--color-gold": color,
    "--color-gold-soft": `color-mix(in oklab, ${color} 70%, white)`,
  } as CSSProperties;
}

/** Luminância relativa (WCAG) de uma cor `#rrggbb`. */
function luminancia(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Mistura a cor com preto (alvo 0) ou branco (alvo 255). */
function misturar(hex: string, alvo: 0 | 255, quanto: number): string {
  const canais = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16);
    return Math.round(v + (alvo - v) * quanto);
  });
  return `#${canais.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

/**
 * Cores do site público da barbearia: a dela, a do texto que vai por cima, uma
 * versão escura para texto sobre o creme e uma clara para texto sobre o preto
 * (as duas com contraste de 4,5 ou mais).
 * Qualquer cor que o dono escolher continua legível.
 */
export function temaBarbearia(tenant: Tenant): CSSProperties {
  const cor = HEX_COLOR.test(tenant.brandPrimary) ? tenant.brandPrimary : DEFAULT_BRAND;
  const l = luminancia(cor);
  const creme = luminancia("#f3ead6");
  const tinta = luminancia("#12100d");
  let texto = cor;
  for (let q = 0; q <= 1 && (creme + 0.05) / (luminancia(texto) + 0.05) < 4.8; q += 0.04) {
    texto = misturar(cor, 0, q);
  }
  let clara = cor;
  for (let q = 0; q <= 1 && (luminancia(clara) + 0.05) / (tinta + 0.05) < 4.8; q += 0.04) {
    clara = misturar(cor, 255, q);
  }
  return {
    "--marca": cor,
    "--marca-sobre": l > 0.18 ? "#12100d" : "#fcf8ee",
    "--marca-texto": texto,
    "--marca-clara": clara,
  } as CSSProperties;
}

/** Sigla curta para o selo do cabeçalho ("MJ Barbearia" → "MJ"). */
export function tenantInitials(tenant: Tenant): string {
  return memberCodePrefix(tenant.name).slice(0, 3);
}

/** Nome do clube de cada barbearia na vitrine dela. */
export function clubName(tenant: Tenant): string {
  return `Clube ${tenant.name}`;
}
