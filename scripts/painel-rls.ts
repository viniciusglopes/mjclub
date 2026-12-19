/**
 * Isolamento do painel com JWT REAL: login no GoTrue, consultas no PostgREST e no
 * Storage, tudo pelo mesmo `PainelRepo` que as telas usam. Exige a stack local:
 *   bash scripts/stack-local.sh up
 *   npx tsx --env-file=.env.stack scripts/stack-seed.ts
 *   npx tsx --env-file=.env.stack scripts/painel-rls.ts
 */
import assert from "node:assert/strict";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { PainelRepo } from "@/lib/painel/repo";

import { A, B, PASSWORD, USERS } from "./stack-seed-data";

const url = process.env.SUPABASE_URL!;
const anonKey = process.env.SUPABASE_ANON_KEY!;

if (!/^http:\/\/127\.0\.0\.1:/.test(url)) {
  throw new Error("Este teste só roda contra a stack local.");
}

let passed = 0;
const failures: string[] = [];

async function check(label: string, run: () => Promise<void>) {
  try {
    await run();
    passed++;
    console.log(`  ok  ${label}`);
  } catch (err) {
    failures.push(label);
    console.log(`FALHOU  ${label}\n        ${(err as Error).message}`);
  }
}

const anonClient = () => createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });

async function login(email: string): Promise<SupabaseClient> {
  const db = anonClient();
  const { error } = await db.auth.signInWithPassword({ email, password: PASSWORD });
  assert.equal(error, null, `login de ${email}`);
  return db;
}

/** Espera recusa do banco: erro explícito, nunca sucesso silencioso. */
async function refused(run: () => PromiseLike<{ error: unknown }>) {
  const { error } = await run();
  assert.ok(error, "o banco deveria recusar");
  // Tabela ou coluna errada também é "erro", mas não prova nada sobre a regra.
  const code = String((error as { code?: string }).code ?? "");
  assert.ok(!code.startsWith("PGRST2") && !["42P01", "42703", "42883"].includes(code), `erro de esquema, não recusa: ${code}`);
}

/** Recusa de permissão do Storage. Um 500 aqui não prova nada sobre a policy. */
async function storageRefused(run: () => PromiseLike<{ error: unknown }>) {
  const { error } = await run();
  assert.ok(error, "o Storage deveria recusar");
  const status = String((error as { statusCode?: string | number }).statusCode ?? (error as { status?: number }).status);
  assert.ok(status.startsWith("4"), `recusa veio como ${status}: ${(error as Error).message}`);
}

async function rejects(run: () => Promise<unknown>) {
  await assert.rejects(run);
}

async function main() {
  const donoA = await login(USERS.donoA.email);
  const gerA = await login(USERS.gerenteA.email);
  const barA = await login(USERS.barbeiroA.email);
  const bar2A = await login(USERS.barbeiro2A.email);
  const donoB = await login(USERS.donoB.email);
  const anon = anonClient();

  const repoDonoA = new PainelRepo(donoA, A.tenant);
  const repoGerA = new PainelRepo(gerA, A.tenant);
  const repoBarA = new PainelRepo(barA, A.tenant);
  const repoBar2A = new PainelRepo(bar2A, A.tenant);
  const repoDonoB = new PainelRepo(donoB, B.tenant);

  const day = { fromISO: "2020-01-01T00:00:00Z", toISO: "2100-01-01T00:00:00Z" };

  console.log("— login —");
  await check("senha errada é recusada", async () => {
    const { error } = await anonClient().auth.signInWithPassword({ email: USERS.donoA.email, password: "errada-123" });
    assert.ok(error);
  });
  await check("cadastro aberto está fechado na stack", async () => {
    const { error } = await anonClient().auth.signUp({ email: "novo@teste.local", password: "qualquer-123" });
    assert.ok(error);
  });

  console.log("— controle positivo: dono enxerga o que é dele —");
  await check("dono A vê a agenda de A", async () => {
    assert.equal((await repoDonoA.listAppointments(day)).length, 3);
  });
  await check("dono A vê clientes de A com telefone e CPF", async () => {
    const rows = await repoDonoA.listCustomers();
    assert.equal(rows.length, 2);
    assert.ok(rows.some((c) => c.cpf === A.cpf));
  });
  await check("dono A registra venda com preço do banco e baixa estoque", async () => {
    const id = await repoDonoA.registerSale({
      staffId: A.staff1,
      customerId: null,
      paymentMethod: "pix",
      items: [{ product_id: A.product, qty: 2 }],
      requestId: crypto.randomUUID(),
    });
    assert.ok(id);
    const product = (await repoDonoA.listProducts()).find((p) => p.id === A.product)!;
    assert.equal(product.stockQty, 3);
    const sale = (await repoDonoA.listSales(day)).find((s) => s.id === id)!;
    assert.equal(sale.totalCents, 6000);
  });

  console.log("— entre barbearias —");
  await check("dono B NÃO vê agenda de A, mesmo pedindo o tenant de A", async () => {
    assert.equal((await new PainelRepo(donoB, A.tenant).listAppointments(day)).length, 0);
  });
  await check("dono B NÃO vê clientes de A", async () => {
    assert.equal((await new PainelRepo(donoB, A.tenant).listCustomers()).length, 0);
    assert.equal((await new PainelRepo(donoB, A.tenant).listCustomersMasked()).length, 0);
  });
  await check("dono B NÃO vê produtos nem vendas de A", async () => {
    assert.equal((await new PainelRepo(donoB, A.tenant).listProducts()).length, 0);
    assert.equal((await new PainelRepo(donoB, A.tenant).listSales(day)).length, 0);
  });
  await check("sem filtro nenhum, dono B só recebe linhas de B", async () => {
    const { data, error } = await donoB.from("customers").select("tenant_id");
    assert.equal(error, null);
    assert.ok(data!.length > 0);
    assert.ok(data!.every((r) => r.tenant_id === B.tenant));
  });
  await check("dono B NÃO grava cliente em A", async () => {
    await refused(() => donoB.from("customers").insert({ tenant_id: A.tenant, full_name: "Intruso", phone: "11900000001" }));
  });
  await check("dono B NÃO altera produto de A", async () => {
    await rejects(() => new PainelRepo(donoB, A.tenant).saveProduct(A.product, { name: "Hack", description: null, priceCents: 1, stockQty: 0, active: true }));
  });
  await check("dono B NÃO registra venda em A", async () => {
    await rejects(() => new PainelRepo(donoB, A.tenant).registerSale({ staffId: null, customerId: null, paymentMethod: "pix", items: [{ product_id: A.product, qty: 1 }], requestId: crypto.randomUUID() }));
  });
  await check("dono B NÃO vende produto de A dentro de B", async () => {
    await rejects(() => repoDonoB.registerSale({ staffId: null, customerId: null, paymentMethod: "pix", items: [{ product_id: A.product, qty: 1 }], requestId: crypto.randomUUID() }));
  });
  await check("dono B NÃO cancela venda de A", async () => {
    const [sale] = await repoDonoA.listSales(day);
    await rejects(() => repoDonoB.cancelSale(sale.id));
  });
  await check("dono B NÃO marca agendamento em profissional de A", async () => {
    await rejects(() => repoDonoB.createAppointment({ staffId: A.staff1, serviceId: B.service, customerName: "X", customerPhone: "11900000000", startsAt: "2030-01-01T12:00:00Z", endsAt: "2030-01-01T13:00:00Z", priceCents: 1 }));
  });
  await check("dono B NÃO vincula serviço de A a profissional de B", async () => {
    await refused(() => donoB.from("staff_services").insert({ staff_id: B.staff, service_id: A.service }));
  });
  await check("dono B NÃO edita dados da barbearia A", async () => {
    await rejects(() => new PainelRepo(donoB, A.tenant).updateTenant({ name: "Hack", tagline: null, whatsapp: null, address: null, brandPrimary: "#ffffff" }));
  });
  await check("dono B NÃO concede acesso em A", async () => {
    await refused(() => donoB.from("tenant_members").insert({ tenant_id: A.tenant, profile_id: USERS.donoB.id, role: "owner" }));
  });
  await check("mesmo telefone pode existir nas duas barbearias", async () => {
    const id = await repoDonoB.saveCustomer(null, { fullName: "Mesmo Telefone", phone: A.phone, cpf: null, notes: null, active: true });
    assert.ok(id);
  });

  console.log("— Storage —");
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  await check("gerente A sobe foto na pasta de A", async () => {
    const { error } = await gerA.storage.from("tenant-photos").upload(`${A.tenant}/teste-${Date.now()}.png`, png, { contentType: "image/png" });
    assert.equal(error, null);
  });
  await check("dono B NÃO sobe foto na pasta de A", async () => {
    await storageRefused(() => donoB.storage.from("tenant-photos").upload(`${A.tenant}/invasao.png`, png, { contentType: "image/png" }));
  });
  await check("barbeiro A NÃO sobe foto", async () => {
    await storageRefused(() => barA.storage.from("tenant-photos").upload(`${A.tenant}/barbeiro.png`, png, { contentType: "image/png" }));
  });
  await check("visitante NÃO sobe foto", async () => {
    await storageRefused(() => anon.storage.from("tenant-photos").upload(`${A.tenant}/anon.png`, png, { contentType: "image/png" }));
  });
  await check("nome de pasta malformado é recusado sem erro de cast", async () => {
    await storageRefused(() => donoB.storage.from("tenant-photos").upload(`nao-e-uuid/x.png`, png, { contentType: "image/png" }));
  });

  console.log("— entre papéis —");
  await check("barbeiro vê só os atendimentos dele", async () => {
    const rows = await repoBarA.listAppointments(day);
    assert.equal(rows.length, 2);
    assert.ok(rows.every((a) => a.staffId === A.staff1));
  });
  await check("outro barbeiro vê só o dele", async () => {
    const rows = await repoBar2A.listAppointments(day);
    assert.equal(rows.length, 1);
    assert.ok(rows.every((a) => a.staffId === A.staff2));
  });
  await check("gerente vê a agenda inteira", async () => {
    assert.equal((await repoGerA.listAppointments(day)).length, 3);
  });
  await check("barbeiro marca atendido no próprio atendimento", async () => {
    const [mine] = await repoBarA.listAppointments(day);
    await repoBarA.setAppointmentStatus(mine.id, "completed");
  });
  await check("barbeiro NÃO mexe no atendimento do colega", async () => {
    const [other] = await repoBar2A.listAppointments(day);
    await rejects(() => repoBarA.setAppointmentStatus(other.id, "canceled"));
  });
  await check("barbeiro NÃO reprecifica o próprio atendimento", async () => {
    const [mine] = await repoBarA.listAppointments(day);
    await refused(() => barA.from("appointments").update({ price_cents: 1 }).eq("id", mine.id));
  });
  await check("barbeiro NÃO passa o atendimento para o colega", async () => {
    const [mine] = await repoBarA.listAppointments(day);
    await refused(() => barA.from("appointments").update({ staff_id: A.staff2 }).eq("id", mine.id));
  });
  await check("barbeiro NÃO apaga atendimento", async () => {
    const [mine] = await repoBarA.listAppointments(day);
    await barA.from("appointments").delete().eq("id", mine.id);
    assert.ok((await repoBarA.listAppointments(day)).some((a) => a.id === mine.id));
  });
  await check("barbeiro NÃO lê a tabela de clientes", async () => {
    assert.equal((await repoBarA.listCustomers()).length, 0);
  });
  await check("barbeiro lê a visão, sem telefone nem CPF completos", async () => {
    const rows = await repoBarA.listCustomersMasked();
    assert.equal(rows.length, 2);
    const body = JSON.stringify(rows);
    assert.ok(!body.includes(A.phone), "telefone completo vazou");
    assert.ok(!body.includes(A.cpf), "CPF completo vazou");
    assert.ok(rows.some((r) => r.phoneMasked?.endsWith(A.phone.slice(-4))));
  });
  await check("barbeiro NÃO cria cliente", async () => {
    await refused(() => barA.from("customers").insert({ tenant_id: A.tenant, full_name: "Novo", phone: "11900000002" }));
  });
  await check("barbeiro NÃO altera serviço, equipe, grade, plano nem dados da barbearia", async () => {
    await rejects(() => repoBarA.saveService(A.service, { name: "X", description: null, durationMin: 1, priceCents: 1, memberPriceCents: null, active: true }));
    await rejects(() => repoBarA.saveStaff(A.staff1, { name: "X", nickname: null, bio: null, active: true, serviceIds: [] }));
    await rejects(() => repoBarA.saveSchedule(A.staff1, []));
    await rejects(() => repoBarA.updateTenant({ name: "X", tagline: null, whatsapp: null, address: null, brandPrimary: "#ffffff" }));
    const { data } = await barA.from("plans").update({ price_cents: 1 }).eq("tenant_id", A.tenant).select("id");
    assert.equal(data?.length ?? 0, 0);
  });
  await check("barbeiro NÃO altera produto", async () => {
    await rejects(() => repoBarA.saveProduct(A.product, { name: "X", description: null, priceCents: 1, stockQty: 999, active: true }));
  });
  await check("barbeiro NÃO lê telefone de colegas", async () => {
    const { data } = await barA.from("profiles").select("id, phone");
    assert.deepEqual(data?.map((r) => r.id), [USERS.barbeiroA.id]);
  });
  await check("barbeiro NÃO vê os acessos da equipe", async () => {
    const rows = await repoBarA.listTeam();
    assert.deepEqual(rows.map((m) => m.profileId), [USERS.barbeiroA.id]);
  });
  await check("barbeiro vende em nome próprio", async () => {
    const id = await repoBarA.registerSale({ staffId: A.staff1, customerId: null, paymentMethod: "dinheiro", items: [{ product_id: A.product, qty: 1 }], requestId: crypto.randomUUID() });
    assert.ok(id);
  });
  await check("barbeiro NÃO vende em nome do colega", async () => {
    await rejects(() => repoBarA.registerSale({ staffId: A.staff2, customerId: null, paymentMethod: "dinheiro", items: [{ product_id: A.product, qty: 1 }], requestId: crypto.randomUUID() }));
  });
  await check("barbeiro vê só as vendas dele; o colega nenhuma", async () => {
    const mine = await repoBarA.listSales(day);
    assert.ok(mine.length >= 2);
    assert.ok(mine.every((s) => s.staffId === A.staff1));
    assert.ok(mine.every((s) => s.items.length > 0), "itens das próprias vendas aparecem");
    assert.equal((await repoBar2A.listSales(day)).length, 0);
    const { data } = await bar2A.from("sale_items").select("id");
    assert.equal(data?.length ?? 0, 0);
  });
  await check("barbeiro NÃO cancela venda", async () => {
    const [sale] = await repoBarA.listSales(day);
    await rejects(() => repoBarA.cancelSale(sale.id));
  });
  await check("venda não se grava direto na tabela, nem pelo dono", async () => {
    await refused(() => donoA.from("sales").insert({ tenant_id: A.tenant, payment_method: "pix", total_cents: 0, request_id: crypto.randomUUID() }));
  });

  console.log("— gerente —");
  await check("gerente cadastra cliente e inscreve no clube", async () => {
    const plan = (await repoGerA.listPlans())[0];
    const id = await repoGerA.saveCustomer(null, { fullName: "Pelo Gerente", phone: "11977776666", cpf: null, notes: null, active: true });
    await repoGerA.enrollCustomer({ customerId: id, planId: plan.id, memberCode: `T-${Date.now()}`, currentPeriodEnd: null });
    const row = (await repoGerA.listCustomers({ club: true })).find((c) => c.id === id);
    assert.equal(row?.membership?.planId, plan.id);
  });
  await check("cliente sem telefone nem CPF é recusado pelo banco", async () => {
    await refused(() => gerA.from("customers").insert({ tenant_id: A.tenant, full_name: "Sem nada" }));
  });
  await check("telefone repetido na mesma barbearia é recusado", async () => {
    await refused(() => gerA.from("customers").insert({ tenant_id: A.tenant, full_name: "Dup", phone: A.phone }));
  });
  await check("plano de A não serve para cliente de B", async () => {
    const plan = (await repoGerA.listPlans())[0];
    const [customer] = await repoDonoB.listCustomers();
    await refused(() => donoB.from("customer_memberships").insert({ tenant_id: B.tenant, customer_id: customer.id, plan_id: plan.id, member_code: `X-${Date.now()}` }));
  });
  await check("gerente edita a grade", async () => {
    await repoGerA.saveSchedule(A.staff2, [{ weekday: 1, start: "10:00", end: "18:00" }]);
    assert.deepEqual(await repoGerA.listSchedules(A.staff2), [{ weekday: 1, startTime: "10:00", endTime: "18:00" }]);
  });
  await check("gerente edita dados da barbearia, mas não slug nem active", async () => {
    await repoGerA.updateTenant({ name: "MJ Barbearia", tagline: "Teste", whatsapp: null, address: "Rua A", brandPrimary: "#c8a24a" });
    await refused(() => gerA.from("tenants").update({ slug: "outro" }).eq("id", A.tenant));
    await refused(() => gerA.from("tenants").update({ active: false }).eq("id", A.tenant));
  });
  await check("gerente NÃO concede acesso nem muda papel", async () => {
    await refused(() => gerA.from("tenant_members").insert({ tenant_id: A.tenant, profile_id: USERS.donoB.id, role: "owner" }));
    await rejects(() => repoGerA.updateMember(USERS.gerenteA.id, { role: "owner" }));
  });
  await check("gerente cancela venda e o estoque volta", async () => {
    const before = (await repoGerA.listProducts()).find((p) => p.id === A.product)!.stockQty!;
    const sale = (await repoGerA.listSales(day)).find((s) => s.status === "completed" && s.staffId === A.staff1)!;
    const qty = sale.items.reduce((n, i) => n + i.qty, 0);
    await repoGerA.cancelSale(sale.id);
    assert.equal((await repoGerA.listProducts()).find((p) => p.id === A.product)!.stockQty, before + qty);
  });

  console.log("— estoque e reenvio —");
  await check("venda acima do estoque é recusada e nada muda", async () => {
    const before = (await repoDonoA.listProducts()).find((p) => p.id === A.product)!.stockQty!;
    await rejects(() => repoDonoA.registerSale({ staffId: null, customerId: null, paymentMethod: "pix", items: [{ product_id: A.product, qty: before + 1 }], requestId: crypto.randomUUID() }));
    assert.equal((await repoDonoA.listProducts()).find((p) => p.id === A.product)!.stockQty, before);
  });
  await check("mesmo formulário enviado duas vezes vira uma venda só", async () => {
    const requestId = crypto.randomUUID();
    const input = { staffId: null, customerId: null, paymentMethod: "pix", items: [{ product_id: A.product, qty: 1 }], requestId };
    const before = (await repoDonoA.listProducts()).find((p) => p.id === A.product)!.stockQty!;
    const [first, second] = [await repoDonoA.registerSale(input), await repoDonoA.registerSale(input)];
    assert.equal(first, second);
    assert.equal((await repoDonoA.listProducts()).find((p) => p.id === A.product)!.stockQty, before - 1);
  });

  console.log("— custos —");
  const mesAtual = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }).slice(0, 7);
  const regras = {
    fees: { dinheiro: 0, pix: 1, debito: 1.99, credito: 5 },
    commissionOnNet: true,
    workDays: 26,
    commissions: { [A.staff1]: 50, [A.staff2]: 40 },
  };
  await check("dono salva taxas e comissões; gerente lê o mesmo", async () => {
    await repoDonoA.saveFinanceRules(regras);
    const lidas = await repoGerA.getFinanceRules();
    assert.deepEqual(lidas.fees, regras.fees);
    assert.deepEqual(lidas.commissions, regras.commissions);
  });
  await check("barbeiro e outra barbearia NÃO salvam taxas nem comissões de A", async () => {
    await rejects(() => repoBarA.saveFinanceRules(regras));
    await rejects(() => new PainelRepo(donoB, A.tenant).saveFinanceRules(regras));
    await rejects(() => repoDonoB.saveFinanceRules(regras)); // profissionais de A
  });
  await check("barbeiro conclui o próprio com forma de pagamento; repetir não muda nada", async () => {
    const mine = (await repoBarA.listAppointments(day))[1];
    await repoBarA.completeAppointment(mine.id, "credito");
    await repoBarA.completeAppointment(mine.id, "credito");
    const row = (await repoDonoA.listCompleted(day)).find((a) => a.id === mine.id)!;
    assert.deepEqual(row.cost, { chargedCents: 4500, feeCents: 225, commissionCents: 2138 });
    await rejects(() => repoBarA.completeAppointment(mine.id, "pix"));
  });
  await check("barbeiro NÃO conclui o do colega; dono B NÃO conclui o de A", async () => {
    const [other] = await repoBar2A.listAppointments(day);
    await rejects(() => repoBarA.completeAppointment(other.id, "pix"));
    await rejects(() => repoDonoB.completeAppointment(other.id, "pix"));
  });
  await check("atendido antigo aparece sem forma de pagamento", async () => {
    const rows = await repoGerA.listCompleted(day);
    assert.equal(rows.filter((a) => a.cost === null).length, 1);
  });
  await check("conta fixa: gerente cadastra e paga; a segunda vez no mês é recusada", async () => {
    await repoGerA.saveRecurring(null, { name: "Aluguel", category: "Aluguel", amountCents: 200000, dueDay: 5, active: true });
    const [bill] = await repoGerA.listRecurring();
    assert.equal(bill.createdMonth, mesAtual);
    const pay = { recurringId: bill.id, spentOn: `${mesAtual}-01`, category: "Aluguel", description: "Aluguel", amountCents: 200000, paymentMethod: "pix" };
    await repoGerA.addExpense(pay);
    await rejects(() => repoGerA.addExpense(pay));
    const [paid] = await repoGerA.listExpenses(mesAtual);
    await repoGerA.cancelExpense(paid.id);
    assert.equal((await repoGerA.listExpenses(mesAtual)).length, 0);
    await repoGerA.addExpense(pay);
  });
  await check("mensalidade: recebe uma vez por mês, com taxa e comissão congeladas", async () => {
    const [member] = await repoDonoA.listCustomers({ club: true });
    const input = { membershipId: member.membership!.id, mes: mesAtual, amountCents: 10000, paymentMethod: "pix" as const, paidOn: `${mesAtual}-01`, staffId: A.staff1 };
    await rejects(() => repoBarA.receiveMembershipPayment(input));
    await rejects(() => repoDonoB.receiveMembershipPayment(input));
    await rejects(() => repoDonoA.receiveMembershipPayment({ ...input, staffId: B.staff }));
    await repoDonoA.receiveMembershipPayment(input);
    await rejects(() => repoDonoA.receiveMembershipPayment(input));
    const [paid] = await repoDonoA.listMembershipPayments(mesAtual);
    assert.deepEqual([paid.customerName, paid.feeCents, paid.commissionCents], ["João Pereira", 100, 4950]);
    await rejects(() => repoBarA.cancelMembershipPayment(paid.id));
  });
  await check("nem o dono grava taxa e comissão direto na tabela", async () => {
    await refused(() => donoA.from("appointment_costs").update({ fee_cents: 0 }).eq("tenant_id", A.tenant));
    await refused(() => donoA.from("membership_payments").update({ fee_cents: 0 }).eq("tenant_id", A.tenant));
    await refused(() => donoA.from("expenses").delete().eq("tenant_id", A.tenant));
  });
  const custosTables = ["finance_settings", "staff_commissions", "recurring_expenses", "expenses", "membership_payments", "appointment_costs"];
  await check("controle positivo: dono e gerente de A leem as seis tabelas", async () => {
    for (const db of [donoA, gerA]) {
      for (const table of custosTables) {
        const { data, error } = await db.from(table).select("*");
        assert.ok(!error && data!.length > 0, `${table}: ${error?.message ?? "vazia"}`);
      }
    }
  });
  for (const [who, db] of [["barbeiro", barA], ["dono de B", donoB], ["visitante", anon]] as const) {
    await check(`${who} não lê nenhuma tabela de custos de A`, async () => {
      for (const table of custosTables) {
        const { data, error } = await db.from(table).select("*").eq("tenant_id", A.tenant);
        assert.ok(error || data?.length === 0, `${table}: ${data?.length} linha(s)`);
      }
    });
  }
  await check("visitante não chama as funções de custos", async () => {
    const id = crypto.randomUUID();
    await refused(() => anon.rpc("complete_appointment", { p_appointment: id, p_payment: "pix" }));
    await refused(() => anon.rpc("cancel_expense", { p_id: id }));
    await refused(() => anon.rpc("cancel_membership_payment", { p_id: id }));
  });

  console.log("— acesso desativado e dono —");
  await check("desativar o acesso corta o barbeiro na hora", async () => {
    await repoDonoA.updateMember(USERS.barbeiro2A.id, { active: false });
    assert.equal((await repoBar2A.listAppointments(day)).length, 0);
    assert.equal((await repoBar2A.listProducts()).length, 0);
    await repoDonoA.updateMember(USERS.barbeiro2A.id, { active: true });
    assert.equal((await repoBar2A.listAppointments(day)).length, 1);
  });
  await check("último dono não se rebaixa", async () => {
    await rejects(() => repoDonoA.updateMember(USERS.donoA.id, { role: "manager" }));
  });

  console.log("— visitante —");
  for (const table of ["customers", "customer_memberships", "customers_masked", "products", "sales", "sale_items", "appointments", "tenant_members"]) {
    await check(`visitante não lê ${table}`, async () => {
      const { data, error } = await anon.from(table).select("*");
      assert.ok(error || data?.length === 0, `veio ${data?.length} linha(s)`);
    });
  }
  await check("visitante não chama register_sale", async () => {
    await refused(() => anon.rpc("register_sale", { p_tenant: A.tenant, p_staff: null, p_customer: null, p_payment: "pix", p_items: [{ product_id: A.product, qty: 1 }], p_request: crypto.randomUUID() }));
  });
  await check("catálogo público continua aberto", async () => {
    const { data, error } = await anon.from("services").select("id").eq("tenant_id", A.tenant);
    assert.equal(error, null);
    assert.equal(data?.length, 7);
  });

  console.log(`\n${passed} ok, ${failures.length} falha(s)`);
  if (failures.length) {
    failures.forEach((f) => console.log(`  - ${f}`));
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
