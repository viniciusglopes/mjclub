import "server-only";

import { getRepository } from "./db";
import { getSession, isClientSession } from "./session";
import { isLegacyTenant } from "./tenant";
import type { Tenant } from "./types";

/** Nome e celular de quem já entrou, para não pedir de novo. A conta ainda é só da MJ. */
export async function clienteLogado(
  tenant: Tenant,
): Promise<{ fullName: string; phone: string | null } | null> {
  if (!isLegacyTenant(tenant)) return null;
  const session = await getSession();
  if (!isClientSession(session)) return null;
  if (session.kind === "client") return { fullName: session.fullName, phone: session.phone };

  const profile = await getRepository(tenant.id).getProfile(session.profileId);
  return profile ? { fullName: profile.fullName, phone: profile.phone } : null;
}
