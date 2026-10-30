/**
 * Cria o PRIMEIRO acesso de uma barbearia (dono), que é quem depois cria o resto
 * da equipe pelo painel. A senha provisória sai só no terminal.
 *
 *   npx tsx --env-file=<arquivo> scripts/criar-dono.ts <slug> <email> "<nome>"
 *
 * Usa a service role do ambiente apontado. Não crie nada em produção sem combinar.
 */
import { randomBytes } from "node:crypto";

import { createClient } from "@supabase/supabase-js";

import { gerarSenhaProvisoria } from "@/lib/painel/rules";

const [slug, emailArg, name] = process.argv.slice(2);
if (!slug || !emailArg || !name) {
  console.error('uso: criar-dono.ts <slug> <email> "<nome>"');
  process.exit(1);
}
const email = emailArg.toLowerCase();

const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function main() {
  const { data: tenant, error } = await admin.from("tenants").select("id").eq("slug", slug).maybeSingle();
  if (error) throw new Error(error.message);
  if (!tenant) throw new Error(`Barbearia "${slug}" não encontrada.`);

  const { data: existing } = await admin.from("profiles").select("id").eq("email", email).maybeSingle();
  let profileId = existing?.id as string | undefined;
  let password: string | null = null;

  if (!profileId) {
    password = gerarSenhaProvisoria((n) => randomBytes(n));
    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: name, must_change_password: true },
    });
    if (created.error) throw new Error(created.error.message);
    profileId = created.data.user.id;
    const inserted = await admin.from("profiles").insert({ id: profileId, full_name: name, email });
    if (inserted.error) throw new Error(inserted.error.message);
  }

  const member = await admin
    .from("tenant_members")
    .upsert({ tenant_id: tenant.id, profile_id: profileId, role: "owner", active: true });
  if (member.error) throw new Error(member.error.message);

  console.log(`Dono de ${slug}: ${email}`);
  console.log(password ? `Senha provisória: ${password}` : "Já tinha login: senha mantida.");
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
