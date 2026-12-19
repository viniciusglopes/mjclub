"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { generateMemberCode, memberCodePrefix } from "@/lib/codes";
import { todayInSP } from "@/lib/availability";
import { onlyDigits } from "@/lib/format";
import { createTeamUser, findProfileByEmail, resetTeamPassword } from "@/lib/painel/admin";
import {
  CATEGORIAS,
  FORMAS,
  FORMAS_ATENDIMENTO,
  isMes,
  nomeDoMes,
  parsePercent,
  type Forma,
} from "@/lib/painel/custos";
import {
  canManage,
  corLegivel,
  cpfValido,
  gerarSenhaProvisoria,
  isDateISO,
  isOwner,
  parseBRLToCents,
  telefoneValido,
  type Role,
} from "@/lib/painel/rules";
import { createSessionClient, panelEnv, requirePanel, type PanelContext } from "@/lib/painel/session";
import type { AppointmentStatus } from "@/lib/types";

import type { ActionState } from "./_ui/form";

const uuid = z.string().uuid();
const str = (d: FormData, k: string) => String(d.get(k) ?? "").trim();
const opt = (d: FormData, k: string) => str(d, k) || null;

const success = (message?: string): ActionState => ({ ok: true, message, nonce: Date.now() });
const failure = (message: string): ActionState => ({ ok: false, message });
const fields = (f: Record<string, string>): ActionState => ({ ok: false, fields: f });

/** Traduz o erro do banco. Nunca mostra SQL na tela: o detalhe vai para o log. */
function friendly(err: unknown): ActionState {
  const e = err as { message?: string; code?: string };
  const msg = e.message ?? "";
  if (msg.includes("customers_tenant_phone_key")) return fields({ phone: "Já há cliente com este telefone." });
  if (msg.includes("customers_tenant_cpf_key")) return fields({ cpf: "Já há cliente com este CPF." });
  if (msg.includes("appointments_no_overlap")) return fields({ time: "Esse horário já está ocupado." });
  if (msg.includes("customer_memberships_one_active")) return failure("Este cliente já está no clube.");
  if (msg.includes("tenant_members_pkey")) return fields({ email: "Esta pessoa já está na equipe." });
  if (msg.includes("expenses_recurring_month_key")) return failure("Esta conta já foi paga neste mês.");
  if (msg.includes("membership_payments_one_per_month")) return failure("Esta mensalidade já foi recebida neste mês.");
  if (msg.includes("forma de pagamento.") || msg.includes("Este atendimento foi cancelado")) return failure(msg);
  if (msg.includes("Estoque insuficiente") || msg.includes("dono ativo") || msg.includes("Produto indisponível")) {
    return failure(msg);
  }
  if (e.code === "42501") return failure("Seu acesso não permite esta ação.");
  console.error("[painel]", e.code, msg);
  return failure("Não foi possível salvar. Tente de novo em instantes.");
}

/** Porta de toda ação: sessão, barbearia e papel. A RLS confere de novo no banco. */
async function guarded(
  data: FormData,
  allowed: (role: Role) => boolean,
  run: (ctx: PanelContext) => Promise<ActionState>,
): Promise<ActionState> {
  const ctx = await requirePanel(str(data, "slug"));
  if (!allowed(ctx.role)) return failure("Seu acesso não permite esta ação.");
  try {
    const result = await run(ctx);
    if (result.ok) revalidatePath(`/painel/${ctx.tenant.slug}`, "layout");
    return result;
  } catch (err) {
    return friendly(err);
  }
}

const anyone = () => true;

// ------------------------------------------------------------------ acesso

export async function signIn(_: ActionState, data: FormData): Promise<ActionState> {
  if (!panelEnv()) return failure("Login indisponível neste ambiente.");
  const email = str(data, "email").toLowerCase();
  const password = String(data.get("password") ?? "");

  const errors: Record<string, string> = {};
  if (!z.string().email().safeParse(email).success) errors.email = "Informe um e-mail válido.";
  if (!password) errors.password = "Informe a senha.";
  if (Object.keys(errors).length) return fields(errors);

  const db = await createSessionClient();
  const { error } = await db.auth.signInWithPassword({ email, password });
  // Mesma resposta para e-mail inexistente e senha errada.
  if (error) return failure("E-mail ou senha incorretos.");
  redirect("/painel");
}

export async function signOutPanel(): Promise<void> {
  if (panelEnv()) await (await createSessionClient()).auth.signOut();
  redirect("/painel/entrar");
}

export async function changePassword(_: ActionState, data: FormData): Promise<ActionState> {
  const password = String(data.get("password") ?? "");
  const confirm = String(data.get("confirm") ?? "");
  if (password.length < 8) return fields({ password: "Use ao menos 8 caracteres." });
  if (password !== confirm) return fields({ confirm: "As senhas não são iguais." });

  const db = await createSessionClient();
  const { data: who } = await db.auth.getUser();
  if (!who.user) redirect("/painel/entrar");

  const { error } = await db.auth.updateUser({ password, data: { must_change_password: false } });
  if (error) {
    return error.code === "same_password"
      ? fields({ password: "Escolha uma senha diferente da provisória." })
      : failure("Não foi possível trocar a senha. Tente de novo.");
  }
  redirect("/painel");
}

// ------------------------------------------------------------------ agenda

const STATUSES: AppointmentStatus[] = ["pending", "confirmed", "completed", "canceled", "no_show"];

export async function setAppointmentStatus(_: ActionState, data: FormData): Promise<ActionState> {
  return guarded(data, anyone, async ({ repo }) => {
    const status = str(data, "status") as AppointmentStatus;
    if (!uuid.safeParse(str(data, "id")).success || !STATUSES.includes(status)) return failure("Pedido inválido.");
    // Concluir passa por `completeAppointment`, que registra a forma de pagamento.
    if (status === "completed") return failure("Escolha a forma de pagamento para marcar como atendido.");
    await repo.setAppointmentStatus(str(data, "id"), status);
    return success();
  });
}

export async function completeAppointment(_: ActionState, data: FormData): Promise<ActionState> {
  return guarded(data, anyone, async ({ repo }) => {
    const payment = str(data, "payment");
    if (!uuid.safeParse(str(data, "id")).success || !FORMAS_ATENDIMENTO.some((f) => f.id === payment)) {
      return failure("Pedido inválido.");
    }
    await repo.completeAppointment(str(data, "id"), payment);
    return success();
  });
}

export async function createAppointment(_: ActionState, data: FormData): Promise<ActionState> {
  return guarded(data, anyone, async ({ repo, role, staffId }) => {
    const name = str(data, "name");
    const phone = onlyDigits(str(data, "phone"));
    const date = str(data, "date");
    const time = str(data, "time");
    // Barbeiro agenda só para si, venha o que vier do formulário.
    const chosenStaff = role === "barber" ? staffId : str(data, "staff");

    const errors: Record<string, string> = {};
    if (name.length < 2) errors.name = "Informe o nome do cliente.";
    if (!telefoneValido(phone)) errors.phone = "Telefone com DDD.";
    if (!isDateISO(date)) errors.date = "Data inválida.";
    if (!/^\d{2}:\d{2}$/.test(time)) errors.time = "Informe o horário.";
    if (!chosenStaff) errors.staff = "Escolha o profissional.";
    if (!str(data, "service")) errors.service = "Escolha o serviço.";
    if (Object.keys(errors).length) return fields(errors);

    const [services, staff] = await Promise.all([repo.listServices(true), repo.listStaff(true)]);
    const service = services.find((s) => s.id === str(data, "service"));
    const professional = staff.find((s) => s.id === chosenStaff);
    if (!service) return fields({ service: "Serviço indisponível." });
    if (!professional) return fields({ staff: "Profissional indisponível." });
    if (!professional.serviceIds.includes(service.id)) {
      return fields({ service: `${professional.nickname ?? professional.name} não faz este serviço.` });
    }

    const start = new Date(`${date}T${time}:00-03:00`);
    if (Number.isNaN(start.getTime())) return fields({ time: "Horário inválido." });
    await repo.createAppointment({
      staffId: professional.id,
      serviceId: service.id,
      customerName: name,
      customerPhone: phone,
      startsAt: start.toISOString(),
      endsAt: new Date(start.getTime() + service.durationMin * 60_000).toISOString(),
      priceCents: service.priceCents,
    });
    return success();
  });
}

// ------------------------------------------------------------------ serviços

export async function saveService(_: ActionState, data: FormData): Promise<ActionState> {
  return guarded(data, canManage, async ({ repo }) => {
    const name = str(data, "name");
    const duration = Number(str(data, "duration"));
    const price = parseBRLToCents(str(data, "price"));
    const memberRaw = str(data, "member_price");
    const member = memberRaw ? parseBRLToCents(memberRaw) : null;

    const errors: Record<string, string> = {};
    if (name.length < 2) errors.name = "Informe o nome.";
    if (!Number.isInteger(duration) || duration <= 0 || duration > 600) errors.duration = "Minutos, de 1 a 600.";
    if (price === null) errors.price = "Valor inválido. Ex.: 35,00";
    if (memberRaw && member === null) errors.member_price = "Valor inválido. Ex.: 25,00";
    if (Object.keys(errors).length) return fields(errors);

    await repo.saveService(opt(data, "id"), {
      name,
      description: opt(data, "description"),
      durationMin: duration,
      priceCents: price!,
      memberPriceCents: member,
      active: data.get("active") === "on",
    });
    return success();
  });
}

// ------------------------------------------------------------------ equipe

export async function saveStaff(_: ActionState, data: FormData): Promise<ActionState> {
  return guarded(data, canManage, async ({ repo }) => {
    const name = str(data, "name");
    if (name.length < 2) return fields({ name: "Informe o nome." });
    await repo.saveStaff(opt(data, "id"), {
      name,
      nickname: opt(data, "nickname"),
      bio: opt(data, "bio"),
      active: data.get("active") === "on",
      serviceIds: data.getAll("services").map(String).filter((v) => uuid.safeParse(v).success),
    });
    return success();
  });
}

export async function addTeamMember(_: ActionState, data: FormData): Promise<ActionState> {
  return guarded(data, isOwner, async ({ repo, tenant }) => {
    const fullName = str(data, "name");
    const email = str(data, "email").toLowerCase();
    const role = str(data, "role") as Role;
    const staff = opt(data, "staff");

    const errors: Record<string, string> = {};
    if (fullName.length < 2) errors.name = "Informe o nome.";
    if (!z.string().email().safeParse(email).success) errors.email = "E-mail inválido.";
    if (!["owner", "manager", "barber"].includes(role)) errors.role = "Escolha o papel.";
    if (role === "barber" && !staff) errors.staff = "Barbeiro precisa estar ligado a um profissional da agenda.";
    if (Object.keys(errors).length) return fields(errors);

    // Já tem login (trabalha em outra barbearia)? Só entra nesta, com a mesma senha.
    let profileId = await findProfileByEmail(email);
    let secret: string | undefined;
    if (!profileId) {
      secret = gerarSenhaProvisoria((n) => randomBytes(n));
      try {
        profileId = await createTeamUser({ email, fullName, password: secret });
      } catch {
        return fields({ email: "Não foi possível criar o login com este e-mail." });
      }
    }

    await repo.addMember(profileId, role);
    if (staff) await repo.linkStaffToProfile(staff, profileId);

    return {
      ok: true,
      nonce: Date.now(),
      secret,
      message: secret
        ? `Login criado. Passe a senha para ${fullName}; ela será trocada no primeiro acesso.`
        : `${fullName} já tinha login no MJCLUB e agora também acessa ${tenant.name}.`,
    };
  });
}

export async function updateTeamMember(_: ActionState, data: FormData): Promise<ActionState> {
  return guarded(data, isOwner, async ({ repo }) => {
    const profileId = str(data, "profile");
    if (!uuid.safeParse(profileId).success) return failure("Pedido inválido.");
    const role = opt(data, "role") as Role | null;
    if (role && !["owner", "manager", "barber"].includes(role)) return failure("Papel inválido.");
    const activeRaw = opt(data, "active");
    await repo.updateMember(profileId, {
      ...(role ? { role } : {}),
      ...(activeRaw ? { active: activeRaw === "true" } : {}),
    });
    return success();
  });
}

export async function resetMemberPassword(_: ActionState, data: FormData): Promise<ActionState> {
  return guarded(data, isOwner, async ({ repo, tenant, user }) => {
    const profileId = str(data, "profile");
    if (profileId === user.id) return failure("Sua própria senha se troca em “Trocar senha”.");
    const team = await repo.listTeam();
    // Só quem é desta barbearia; o id vem do formulário.
    if (!team.some((m) => m.profileId === profileId)) return failure("Pessoa não encontrada na equipe.");

    const password = gerarSenhaProvisoria((n) => randomBytes(n));
    const result = await resetTeamPassword({ profileId, tenantId: tenant.id, password });
    if (result === "outra_barbearia") {
      return failure("Esta pessoa também tem acesso em outro lugar do MJCLUB. Ela mesma precisa trocar a senha.");
    }
    return { ok: true, nonce: Date.now(), secret: password };
  });
}

// ------------------------------------------------------------------ horários

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function saveSchedule(_: ActionState, data: FormData): Promise<ActionState> {
  return guarded(data, canManage, async ({ repo }) => {
    const staffId = str(data, "staff");
    if (!uuid.safeParse(staffId).success) return failure("Escolha o profissional.");

    const rows: { weekday: number; start: string; end: string }[] = [];
    const errors: Record<string, string> = {};
    for (let weekday = 0; weekday <= 6; weekday++) {
      if (data.get(`on_${weekday}`) !== "on") continue;
      const start = str(data, `start_${weekday}`);
      const end = str(data, `end_${weekday}`);
      if (!HHMM.test(start) || !HHMM.test(end)) errors[`day_${weekday}`] = "Informe início e fim.";
      else if (end <= start) errors[`day_${weekday}`] = "O fim precisa ser depois do início.";
      else rows.push({ weekday, start, end });
    }
    if (Object.keys(errors).length) return fields(errors);

    await repo.saveSchedule(staffId, rows);
    return success("Horários salvos.");
  });
}

// ------------------------------------------------------------------ barbearia

export async function saveTenant(_: ActionState, data: FormData): Promise<ActionState> {
  return guarded(data, canManage, async ({ repo }) => {
    const name = str(data, "name");
    const whatsapp = onlyDigits(str(data, "whatsapp"));
    const color = str(data, "color");

    const errors: Record<string, string> = {};
    if (name.length < 2) errors.name = "Informe o nome.";
    if (whatsapp && !telefoneValido(whatsapp)) errors.whatsapp = "WhatsApp com DDD.";
    if (!corLegivel(color)) errors.color = "Cor escura demais: o texto e os botões ficariam ilegíveis. Escolha uma mais clara.";
    if (Object.keys(errors).length) return fields(errors);

    await repo.updateTenant({
      name,
      tagline: opt(data, "tagline"),
      whatsapp: whatsapp || null,
      address: opt(data, "address"),
      brandPrimary: color,
    });
    return success("Dados salvos.");
  });
}

const MAX_PHOTOS = 12;
const MAX_PHOTO_BYTES = 3 * 1024 * 1024;

/** Confere o conteúdo, não só o tipo declarado pelo navegador. */
function imageExtension(b: Uint8Array): { ext: string; type: string } | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { ext: "png", type: "image/png" };
  if (String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") {
    return { ext: "webp", type: "image/webp" };
  }
  return null;
}

export async function uploadPhoto(_: ActionState, data: FormData): Promise<ActionState> {
  return guarded(data, canManage, async ({ db, repo, tenant }) => {
    const file = data.get("photo");
    if (!(file instanceof File) || file.size === 0) return fields({ photo: "Escolha uma foto." });
    if (file.size > MAX_PHOTO_BYTES) return fields({ photo: "A foto precisa ter até 3 MB." });
    if ((await repo.listPhotos()).length >= MAX_PHOTOS) return fields({ photo: `Limite de ${MAX_PHOTOS} fotos.` });

    const bytes = new Uint8Array(await file.arrayBuffer());
    const image = imageExtension(bytes);
    if (!image) return fields({ photo: "Use JPG, PNG ou WebP." });

    const path = `${tenant.id}/${randomUUID()}.${image.ext}`;
    const bucket = db.storage.from("tenant-photos");
    const { error } = await bucket.upload(path, bytes, { contentType: image.type, upsert: false });
    if (error) {
      console.error("[painel] upload", error.message);
      return fields({ photo: "Não foi possível enviar a foto. Tente de novo." });
    }
    await repo.addPhoto(path, bucket.getPublicUrl(path).data.publicUrl);
    return success("Foto adicionada.");
  });
}

export async function removePhoto(_: ActionState, data: FormData): Promise<ActionState> {
  return guarded(data, canManage, async ({ repo }) => {
    await repo.deactivatePhoto(str(data, "id"));
    return success();
  });
}

// ------------------------------------------------------------------ produtos

export async function saveProduct(_: ActionState, data: FormData): Promise<ActionState> {
  return guarded(data, canManage, async ({ repo }) => {
    const name = str(data, "name");
    const price = parseBRLToCents(str(data, "price"));
    const stockRaw = str(data, "stock");
    const stock = stockRaw === "" ? null : Number(stockRaw);

    const errors: Record<string, string> = {};
    if (name.length < 2) errors.name = "Informe o nome.";
    if (price === null) errors.price = "Valor inválido. Ex.: 35,00";
    if (stock !== null && (!Number.isInteger(stock) || stock < 0)) errors.stock = "Número inteiro, ou vazio para não controlar.";
    if (Object.keys(errors).length) return fields(errors);

    await repo.saveProduct(opt(data, "id"), {
      name,
      description: opt(data, "description"),
      priceCents: price!,
      stockQty: stock,
      active: data.get("active") === "on",
    });
    return success();
  });
}

// ------------------------------------------------------------------ vendas

const saleItems = z
  .array(z.object({ product_id: z.string().uuid(), qty: z.number().int().positive().max(999) }))
  .min(1);

export async function registerSale(_: ActionState, data: FormData): Promise<ActionState> {
  return guarded(data, anyone, async ({ repo, role, staffId }) => {
    const payment = str(data, "payment");
    if (!["dinheiro", "pix", "debito", "credito"].includes(payment)) return fields({ payment: "Escolha a forma de pagamento." });

    let raw: unknown;
    try {
      raw = JSON.parse(str(data, "items") || "[]");
    } catch {
      raw = [];
    }
    const items = saleItems.safeParse(raw);
    if (!items.success) return fields({ items: "Adicione ao menos um produto." });

    const requestId = str(data, "request_id");
    if (!uuid.safeParse(requestId).success) return failure("Recarregue a página e tente de novo.");

    const seller = role === "barber" ? staffId : opt(data, "staff");
    if (role === "barber" && !seller) return failure("Seu login não está ligado a um profissional da agenda.");

    await repo.registerSale({
      staffId: seller,
      customerId: opt(data, "customer"),
      paymentMethod: payment,
      items: items.data,
      requestId,
    });
    return success();
  });
}

export async function cancelSale(_: ActionState, data: FormData): Promise<ActionState> {
  return guarded(data, canManage, async ({ repo }) => {
    await repo.cancelSale(str(data, "id"));
    return success();
  });
}

// ------------------------------------------------------------------ clientes

function periodEnd(raw: string): string | null {
  return isDateISO(raw) ? `${raw}T23:59:59-03:00` : null;
}

export async function saveCustomer(_: ActionState, data: FormData): Promise<ActionState> {
  return guarded(data, canManage, async ({ repo, tenant, role }) => {
    const id = opt(data, "id");
    const fullName = str(data, "name");
    const phone = onlyDigits(str(data, "phone"));
    const cpfRaw = str(data, "cpf");
    // Gerente vê o CPF mascarado: campo intocado mantém o que está gravado.
    const keepCpf = Boolean(id) && role !== "owner" && cpfRaw.includes("*");
    const cpf = keepCpf ? null : onlyDigits(cpfRaw);
    const planId = opt(data, "plan");

    const errors: Record<string, string> = {};
    if (fullName.length < 2) errors.name = "Informe o nome.";
    if (phone && !telefoneValido(phone)) errors.phone = "Telefone com DDD.";
    if (cpf && !cpfValido(cpf)) errors.cpf = "CPF inválido.";
    if (!phone && !cpf && !keepCpf) errors.phone = "Informe telefone ou CPF.";
    if (planId && !uuid.safeParse(planId).success) errors.plan = "Plano inválido.";
    if (Object.keys(errors).length) return fields(errors);

    let storedCpf = cpf || null;
    if (keepCpf) {
      const current = (await repo.listCustomers()).find((c) => c.id === id);
      storedCpf = current?.cpf ?? null;
    }

    const customerId = await repo.saveCustomer(id, {
      fullName,
      phone: phone || null,
      cpf: storedCpf,
      notes: opt(data, "notes"),
      active: id ? data.get("active") === "on" : true,
    });

    const until = periodEnd(str(data, "until"));
    const membershipId = opt(data, "membership");
    if (membershipId) {
      if (planId) await repo.updateMembership(membershipId, { planId, currentPeriodEnd: until });
    } else if (planId) {
      await repo.enrollCustomer({
        customerId,
        planId,
        memberCode: generateMemberCode(memberCodePrefix(tenant.name)),
        currentPeriodEnd: until,
      });
    }
    return success();
  });
}

export async function cancelMembership(_: ActionState, data: FormData): Promise<ActionState> {
  return guarded(data, canManage, async ({ repo }) => {
    await repo.cancelMembership(str(data, "id"));
    return success();
  });
}

// ------------------------------------------------------------------ custos

const isForma = (v: string): v is Forma => FORMAS.some((f) => f.id === v);

/** Valor, forma e data: iguais em despesa, conta fixa paga e mensalidade. */
function paymentInput(data: FormData, errors: Record<string, string>) {
  const amountCents = parseBRLToCents(str(data, "amount")) ?? 0;
  const payment = str(data, "payment");
  const date = str(data, "date");
  if (amountCents <= 0) errors.amount = "Informe o valor.";
  if (!isForma(payment)) errors.payment = "Escolha a forma.";
  if (!isDateISO(date)) errors.date = "Data inválida.";
  else if (date > todayInSP()) errors.date = "A data não pode ser no futuro.";
  return { amountCents, payment: payment as Forma, date };
}

export async function saveExpense(_: ActionState, data: FormData): Promise<ActionState> {
  return guarded(data, canManage, async ({ repo }) => {
    const errors: Record<string, string> = {};
    const { amountCents, payment, date } = paymentInput(data, errors);
    const description = str(data, "description");
    const category = str(data, "category");
    if (description.length < 2) errors.description = "Informe a descrição.";
    if (!CATEGORIAS.includes(category)) errors.category = "Escolha a categoria.";
    if (Object.keys(errors).length) return fields(errors);
    await repo.addExpense({ recurringId: null, spentOn: date, category, description, amountCents, paymentMethod: payment });
    return success();
  });
}

export async function payRecurring(_: ActionState, data: FormData): Promise<ActionState> {
  return guarded(data, canManage, async ({ repo }) => {
    const mes = str(data, "mes");
    const bill = (await repo.listRecurring()).find((r) => r.id === str(data, "id"));
    if (!bill || !isMes(mes)) return failure("Pedido inválido.");
    const errors: Record<string, string> = {};
    const { amountCents, payment, date } = paymentInput(data, errors);
    // A data decide de qual mês é a conta: fora dele, quitaria o mês errado.
    if (!errors.date && !date.startsWith(mes)) errors.date = `Use uma data de ${nomeDoMes(mes).toLowerCase()}.`;
    if (Object.keys(errors).length) return fields(errors);
    await repo.addExpense({
      recurringId: bill.id,
      spentOn: date,
      category: bill.category,
      description: bill.name,
      amountCents,
      paymentMethod: payment,
    });
    return success();
  });
}

export async function cancelExpense(_: ActionState, data: FormData): Promise<ActionState> {
  return guarded(data, canManage, async ({ repo }) => {
    if (!uuid.safeParse(str(data, "id")).success) return failure("Pedido inválido.");
    await repo.cancelExpense(str(data, "id"));
    return success();
  });
}

export async function saveRecurring(_: ActionState, data: FormData): Promise<ActionState> {
  return guarded(data, canManage, async ({ repo }) => {
    const id = opt(data, "id");
    if (id && !uuid.safeParse(id).success) return failure("Pedido inválido.");
    const name = str(data, "name");
    const category = str(data, "category");
    const amountCents = parseBRLToCents(str(data, "amount")) ?? 0;
    const dueDay = Number(str(data, "day"));
    const errors: Record<string, string> = {};
    if (name.length < 2) errors.name = "Informe o nome.";
    if (!CATEGORIAS.includes(category)) errors.category = "Escolha a categoria.";
    if (amountCents <= 0) errors.amount = "Informe o valor.";
    if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) errors.day = "Dia de 1 a 31.";
    if (Object.keys(errors).length) return fields(errors);
    await repo.saveRecurring(id, { name, category, amountCents, dueDay, active: data.get("active") === "on" });
    return success();
  });
}

export async function receiveMembership(_: ActionState, data: FormData): Promise<ActionState> {
  return guarded(data, canManage, async ({ repo }) => {
    const mes = str(data, "mes");
    const staffId = opt(data, "staff");
    if (
      !uuid.safeParse(str(data, "id")).success ||
      (staffId && !uuid.safeParse(staffId).success) ||
      !isMes(mes) ||
      mes > todayInSP().slice(0, 7)
    ) {
      return failure("Pedido inválido.");
    }
    const errors: Record<string, string> = {};
    const { amountCents, payment, date } = paymentInput(data, errors);
    if (Object.keys(errors).length) return fields(errors);
    await repo.receiveMembershipPayment({
      membershipId: str(data, "id"),
      mes,
      amountCents,
      paymentMethod: payment,
      paidOn: date,
      staffId,
    });
    return success();
  });
}

export async function cancelMembershipPayment(_: ActionState, data: FormData): Promise<ActionState> {
  return guarded(data, canManage, async ({ repo }) => {
    if (!uuid.safeParse(str(data, "id")).success) return failure("Pedido inválido.");
    await repo.cancelMembershipPayment(str(data, "id"));
    return success();
  });
}

export async function saveFinanceRules(_: ActionState, data: FormData): Promise<ActionState> {
  return guarded(data, canManage, async ({ repo }) => {
    const errors: Record<string, string> = {};
    const pct = (key: string) => {
      const v = parsePercent(str(data, key) || "0");
      if (v === null) errors[key] = "De 0 a 100, com até 2 casas.";
      return v ?? 0;
    };
    const fees = { dinheiro: pct("dinheiro"), pix: pct("pix"), debito: pct("debito"), credito: pct("credito") };
    const workDays = Number(str(data, "workDays"));
    if (!Number.isInteger(workDays) || workDays < 1 || workDays > 31) errors.workDays = "De 1 a 31.";
    const commissions: Record<string, number> = {};
    for (const key of data.keys()) {
      if (!key.startsWith("pct_")) continue;
      const id = key.slice(4);
      if (!uuid.safeParse(id).success) return failure("Pedido inválido.");
      commissions[id] = pct(key);
    }
    if (Object.keys(errors).length) return fields(errors);
    await repo.saveFinanceRules({ fees, commissionOnNet: data.get("onNet") === "on", workDays, commissions });
    return success("Ajustes salvos. O mês atual foi recalculado.");
  });
}
