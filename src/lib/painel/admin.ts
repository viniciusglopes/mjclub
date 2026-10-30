import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * O ÚNICO uso de service role do painel: criar login e trocar senha são operações
 * da API admin do Auth, que não existem com a sessão do usuário. Só chamar DEPOIS
 * de conferir que quem pediu é dono da barbearia.
 */
function adminClient(): SupabaseClient {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Service role não configurada.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Perfil já existente com este e-mail: a pessoa pode trabalhar em duas barbearias. */
export async function findProfileByEmail(email: string): Promise<string | null> {
  const { data, error } = await adminClient().from("profiles").select("id").eq("email", email).maybeSingle();
  if (error) throw new Error(error.message);
  return data?.id ?? null;
}

export async function createTeamUser(input: {
  email: string;
  fullName: string;
  password: string;
}): Promise<string> {
  const admin = adminClient();
  const created = await admin.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    user_metadata: { full_name: input.fullName, must_change_password: true },
  });
  if (created.error) throw new Error(created.error.message);

  const { error } = await admin
    .from("profiles")
    .insert({ id: created.data.user.id, full_name: input.fullName, email: input.email });
  if (error) throw new Error(error.message);
  return created.data.user.id;
}

/**
 * Trocar a senha de alguém que também está em OUTRA barbearia (ou é usuário de
 * parceiro) seria tomar a conta dele lá. Nesses casos, recusa.
 */
export async function resetTeamPassword(input: {
  profileId: string;
  tenantId: string;
  password: string;
}): Promise<"ok" | "outra_barbearia"> {
  const admin = adminClient();
  const [members, partners] = await Promise.all([
    admin
      .from("tenant_members")
      .select("tenant_id", { count: "exact", head: true })
      .eq("profile_id", input.profileId)
      .neq("tenant_id", input.tenantId),
    admin.from("partner_users").select("partner_id", { count: "exact", head: true }).eq("profile_id", input.profileId),
  ]);
  if (members.error) throw new Error(members.error.message);
  if (partners.error) throw new Error(partners.error.message);
  // Contagem nula sem erro = não deu para conferir: na dúvida, recusa.
  if (members.count === null || partners.count === null || members.count > 0 || partners.count > 0) {
    return "outra_barbearia";
  }

  const { data: current } = await admin.auth.admin.getUserById(input.profileId);
  const { error } = await admin.auth.admin.updateUserById(input.profileId, {
    password: input.password,
    user_metadata: { ...current.user?.user_metadata, must_change_password: true },
  });
  if (error) throw new Error(error.message);
  return "ok";
}
