/**
 * Dados de teste da stack local: duas barbearias e uma equipe em cada papel.
 * Usuários são criados pela API admin do GoTrue, como em produção.
 * Recusa rodar fora de 127.0.0.1.
 */
import { execFileSync } from "node:child_process";

import { createClient } from "@supabase/supabase-js";

import { A, B, PASSWORD, USERS } from "./stack-seed-data";

const url = process.env.SUPABASE_URL!;
if (!/^http:\/\/127\.0\.0\.1:/.test(url)) throw new Error("stack-seed só roda contra a stack local.");

const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const sql = (query: string) =>
  execFileSync("docker", ["exec", "-i", "mjclub-f2-pg", "psql", "-U", "postgres", "-d", "mjclub", "-v", "ON_ERROR_STOP=1", "-q"], {
    input: query,
    encoding: "utf8",
  });

async function main() {
  for (const u of Object.values(USERS)) {
    const created = await admin.auth.admin.createUser({
      id: u.id,
      email: u.email,
      password: PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: u.name },
    });
    if (created.error) throw new Error(`${u.email}: ${created.error.message}`);
  }

  const tenantId = (key: "A" | "B") => (key === "A" ? A.tenant : B.tenant);
  const profiles = Object.values(USERS)
    .map((u) => `('${u.id}', '${u.name}', '${u.email}')`)
    .join(",");
  const members = Object.values(USERS)
    .map((u) => `('${tenantId(u.tenant)}', '${u.id}', '${u.role}')`)
    .join(",");

  sql(`
    insert into profiles (id, full_name, email) values ${profiles};
    insert into tenants (id, slug, name, brand_primary) values ('${B.tenant}', '${B.slug}', 'Navalha de Ouro', '#7fb3d5');
    insert into tenant_members (tenant_id, profile_id, role) values ${members};
    update staff set profile_id = '${USERS.barbeiroA.id}' where id = '${A.staff1}';
    update staff set profile_id = '${USERS.barbeiro2A.id}' where id = '${A.staff2}';

    insert into staff (id, tenant_id, name, nickname) values ('${B.staff}', '${B.tenant}', 'Tião da Navalha', 'Tião');
    insert into services (id, tenant_id, name, duration_min, price_cents) values ('${B.service}', '${B.tenant}', 'Corte B', 30, 5000);
    insert into staff_services values ('${B.staff}', '${B.service}');
    insert into plans (id, tenant_id, name, price_cents) values ('${B.plan}', '${B.tenant}', 'Plano B', 9900);
    insert into products (id, tenant_id, name, price_cents, stock_qty) values
      ('${A.product}', '${A.tenant}', 'Pomada modeladora', 3000, 5),
      ('dddddddd-0000-4000-8000-00000000000b', '${A.tenant}', 'Óleo para barba', 4500, null),
      ('dddddddd-0000-4000-8000-00000000000c', '${A.tenant}', 'Shampoo anticaspa com nome bem comprido para testar corte', 3900, 12),
      ('${B.product}', '${B.tenant}', 'Cera B', 2000, 10);
    insert into customers (tenant_id, full_name, phone, cpf) values
      ('${A.tenant}', 'João Pereira', '${A.phone}', '${A.cpf}'),
      ('${A.tenant}', 'Carlos Lima', '11977770000', null),
      ('${B.tenant}', 'Cliente da Navalha', '11955554444', null);
    insert into customer_memberships (tenant_id, customer_id, plan_id, member_code, current_period_end)
      select c.tenant_id, c.id, (select id from plans where tenant_id = c.tenant_id order by highlight desc, sort_order limit 1), 'MJ-TEST-001', now() + interval '30 days'
      from customers c where c.cpf = '${A.cpf}';
    insert into appointments (tenant_id, staff_id, service_id, customer_name, customer_phone, starts_at, ends_at, price_cents)
      select '${A.tenant}', v.staff::uuid, (select id from services where tenant_id = '${A.tenant}' order by sort_order limit 1),
             v.name, v.phone,
             (timezone('America/Sao_Paulo', now())::date + v.at)::timestamp at time zone 'America/Sao_Paulo',
             (timezone('America/Sao_Paulo', now())::date + v.at + interval '30 minutes')::timestamp at time zone 'America/Sao_Paulo',
             4500
      from (values
        ('${A.staff1}', 'João Pereira', '${A.phone}', time '09:00'),
        ('${A.staff1}', 'Bruno Martins', '11966665555', time '10:30'),
        ('${A.staff2}', 'Carlos Lima', '11977770000', time '11:00')
      ) as v (staff, name, phone, at);
  `);
  console.log("Stack semeada.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
