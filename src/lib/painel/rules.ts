/** Regras puras do painel: papéis, máscaras e validações. Sem acesso a banco. */

export type Role = "owner" | "manager" | "barber";

export const ROLE_LABEL: Record<Role, string> = {
  owner: "Dono",
  manager: "Gerente / recepção",
  barber: "Barbeiro",
};

export const canManage = (role: Role) => role === "owner" || role === "manager";
export const isOwner = (role: Role) => role === "owner";

/** Quem precisa do telefone completo para falar com o cliente. */
export const seesFullPhone = (role: Role) => canManage(role);
/** CPF completo só para o dono: a recepção confere pelos últimos dígitos. */
export const seesFullCpf = (role: Role) => role === "owner";

export function maskPhone(raw: string | null): string {
  if (!raw) return "";
  return `(**) *****-${raw.slice(-4)}`;
}

export function maskCpf(raw: string | null): string {
  if (!raw) return "";
  return `***.***.**${raw.slice(8, 9)}-${raw.slice(9, 11)}`;
}

export function formatCpf(raw: string): string {
  return raw.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
}

/** Telefone/CPF como cada papel pode ver. */
export function phoneForRole(role: Role, raw: string | null, formatFull: (v: string) => string): string {
  if (!raw) return "";
  return seesFullPhone(role) ? formatFull(raw) : maskPhone(raw);
}

export function cpfForRole(role: Role, raw: string | null): string {
  if (!raw) return "";
  return seesFullCpf(role) ? formatCpf(raw) : maskCpf(raw);
}

/** Dígitos verificadores do CPF. */
export function cpfValido(digits: string): boolean {
  if (!/^\d{11}$/.test(digits) || /^(\d)\1{10}$/.test(digits)) return false;
  const check = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(digits[i]) * (len + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return check(9) === Number(digits[9]) && check(10) === Number(digits[10]);
}

export function telefoneValido(digits: string): boolean {
  return /^\d{10,13}$/.test(digits);
}

/** "35,90", "R$ 1.234,50" ou "35" → centavos. `null` se não for valor. */
export function parseBRLToCents(raw: string): number | null {
  const clean = raw.replace(/[R$\s]/g, "");
  if (!clean) return null;
  const normalized = clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return Math.round(Number(normalized) * 100);
}

export function centsToInput(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "";
  return (cents / 100).toFixed(2).replace(".", ",");
}

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** A cor vira botão com texto escuro e texto sobre fundo escuro: precisa dar leitura. */
export function corLegivel(hex: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(hex) && contrastRatio(hex, "#0e0e10") >= 4.5;
}

/** Início e fim de um dia em Brasília. */
export function dayRange(dateISO: string): { fromISO: string; toISO: string } {
  const next = new Date(`${dateISO}T12:00:00-03:00`);
  next.setUTCDate(next.getUTCDate() + 1);
  return {
    fromISO: `${dateISO}T00:00:00-03:00`,
    toISO: `${next.toISOString().slice(0, 10)}T00:00:00-03:00`,
  };
}

export function shiftDate(dateISO: string, days: number): string {
  const d = new Date(`${dateISO}T12:00:00-03:00`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const isDateISO = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

/** Senha provisória sem caracteres ambíguos, para ser ditada ou copiada. */
export function gerarSenhaProvisoria(randomBytes: (n: number) => Uint8Array): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return Array.from(randomBytes(14), (b) => alphabet[b % alphabet.length]).join("");
}
