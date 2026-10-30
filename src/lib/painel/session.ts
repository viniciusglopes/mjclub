import "server-only";

import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import { PainelRepo, type PanelTenant } from "./repo";
import type { Role } from "./rules";

/**
 * Sessão da equipe (Supabase Auth). A chave pública (anon/publishable) é lida em
 * tempo de execução, como a URL: tudo fala com o Supabase pelo servidor, e o
 * navegador só guarda o cookie.
 */
export function panelEnv(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
}

export async function createSessionClient(): Promise<SupabaseClient> {
  const env = panelEnv();
  if (!env) throw new Error("SUPABASE_ANON_KEY não configurada.");

  const store = await cookies();
  // Atrás do Traefik o protocolo real vem no cabeçalho. Enquanto o site estiver em
  // http, um cookie `secure` simplesmente não voltaria e ninguém conseguiria entrar.
  const secure = (await headers()).get("x-forwarded-proto") === "https";

  return createServerClient(env.url, env.key, {
    cookieOptions: { httpOnly: true, sameSite: "lax", secure, path: "/" },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Server Component não grava cookie; quem renova a sessão é o middleware.
        }
      },
    },
  });
}

/** Usuário conferido no servidor de Auth (`getUser`, nunca só o cookie). */
export const currentUser = cache(async (): Promise<User | null> => {
  if (!panelEnv()) return null;
  const db = await createSessionClient();
  const { data } = await db.auth.getUser();
  return data.user ?? null;
});

export type PanelContext = {
  db: SupabaseClient;
  repo: PainelRepo;
  user: User;
  tenant: PanelTenant;
  role: Role;
  /** Profissional da agenda ligado a este login, se houver. */
  staffId: string | null;
};

/**
 * Porta de toda página e ação do painel. Quem não é da barbearia recebe 404, e não
 * "sem permissão": nem a existência do painel daquele endereço é confirmada.
 */
export const requirePanel = cache(async (slug: string): Promise<PanelContext> => {
  const user = await currentUser();
  if (!user) redirect("/painel/entrar");
  if (user.user_metadata?.must_change_password) redirect("/painel/trocar-senha");

  const db = await createSessionClient();
  const { data: tenantRow } = await db.from("tenants").select("id").eq("slug", slug).eq("active", true).maybeSingle();
  if (!tenantRow) notFound();

  const { data: member } = await db
    .from("tenant_members")
    .select("role")
    .eq("tenant_id", tenantRow.id)
    .eq("profile_id", user.id)
    .eq("active", true)
    .maybeSingle();
  if (!member) notFound();

  const { data: staff } = await db
    .from("staff")
    .select("id")
    .eq("tenant_id", tenantRow.id)
    .eq("profile_id", user.id)
    .maybeSingle();

  const repo = new PainelRepo(db, tenantRow.id);
  return {
    db,
    repo,
    user,
    tenant: await repo.getTenant(),
    role: member.role as Role,
    staffId: staff?.id ?? null,
  };
});

/** Barbearias em que este login trabalha. */
export async function myTenants(): Promise<{ slug: string; name: string; role: Role }[]> {
  const user = await currentUser();
  if (!user) return [];
  const db = await createSessionClient();
  const { data } = await db
    .from("tenant_members")
    .select("role, tenants!inner(slug, name, active)")
    .eq("profile_id", user.id)
    .eq("active", true);
  /* eslint-disable-next-line @typescript-eslint/no-explicit-any -- embed do PostgREST */
  return (data ?? []).filter((r: any) => r.tenants.active).map((r: any) => ({
    slug: r.tenants.slug,
    name: r.tenants.name,
    role: r.role,
  }));
}
