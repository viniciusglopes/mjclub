import type { SupabaseClient } from "@supabase/supabase-js";

import type { AppointmentStatus } from "../types";
import type { Role } from "./rules";

/* eslint-disable @typescript-eslint/no-explicit-any -- linhas cruas do Postgres */
type Row = Record<string, any>;

function unwrap<T>(res: { data: T; error: { message: string; code?: string } | null }): NonNullable<T> {
  if (res.error) throw Object.assign(new Error(res.error.message), { code: res.error.code });
  return (res.data ?? []) as NonNullable<T>;
}

/** UPDATE que a RLS barrou não dá erro: volta zero linhas. Aqui isso é falha. */
function unwrapChanged(res: { data: Row[] | null; error: { message: string; code?: string } | null }) {
  const rows = unwrap(res);
  if (rows.length === 0) throw Object.assign(new Error("sem permissão"), { code: "42501" });
  return rows;
}

export type PanelTenant = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  whatsapp: string | null;
  address: string | null;
  timezone: string;
  brandPrimary: string;
  active: boolean;
};

const toTenant = (r: Row): PanelTenant => ({
  id: r.id,
  slug: r.slug,
  name: r.name,
  tagline: r.tagline,
  whatsapp: r.whatsapp,
  address: r.address,
  timezone: r.timezone,
  brandPrimary: r.brand_primary,
  active: r.active !== false,
});

export type TeamMember = {
  profileId: string;
  role: Role;
  active: boolean;
  fullName: string;
  email: string | null;
};

export type StaffRow = {
  id: string;
  profileId: string | null;
  name: string;
  nickname: string | null;
  bio: string | null;
  active: boolean;
  serviceIds: string[];
};

export type ServiceRow = {
  id: string;
  name: string;
  description: string | null;
  durationMin: number;
  priceCents: number;
  memberPriceCents: number | null;
  active: boolean;
};

export type ProductRow = {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  stockQty: number | null;
  active: boolean;
};

export type CustomerRow = {
  id: string;
  fullName: string;
  phone: string | null;
  cpf: string | null;
  notes: string | null;
  active: boolean;
  membership: {
    id: string;
    planId: string;
    planName: string;
    memberCode: string;
    currentPeriodEnd: string | null;
  } | null;
};

export type MaskedCustomerRow = {
  id: string;
  fullName: string;
  phoneMasked: string | null;
  cpfMasked: string | null;
  active: boolean;
  planName: string | null;
  currentPeriodEnd: string | null;
};

export type SaleRow = {
  id: string;
  staffId: string | null;
  customerId: string | null;
  paymentMethod: string;
  totalCents: number;
  status: "completed" | "canceled";
  createdAt: string;
  items: { productName: string; qty: number; unitPriceCents: number }[];
};

export type PhotoRow = { id: string; url: string };

/** Tira do termo o que tem significado na sintaxe de filtro do PostgREST. */
const safeTerm = (q: string) => q.replace(/[,()*%\\:"]/g, " ").trim();

/**
 * Acesso a dados do painel, sempre com a SESSÃO do usuário: quem decide o que
 * volta é a RLS. O `.eq("tenant_id")` fica porque um usuário pode trabalhar em
 * duas barbearias, e a tela é de uma só.
 */
export class PainelRepo {
  constructor(
    private db: SupabaseClient,
    private tenantId: string,
  ) {}

  // ---------------------------------------------------------------- barbearia

  async getTenant(): Promise<PanelTenant> {
    return toTenant(unwrap(await this.db.from("tenants").select("*").eq("id", this.tenantId).single()));
  }

  async updateTenant(input: {
    name: string;
    tagline: string | null;
    whatsapp: string | null;
    address: string | null;
    brandPrimary: string;
  }) {
    unwrapChanged(
      await this.db
        .from("tenants")
        .update({
          name: input.name,
          tagline: input.tagline,
          whatsapp: input.whatsapp,
          address: input.address,
          brand_primary: input.brandPrimary,
        })
        .eq("id", this.tenantId)
        .select("id"),
    );
  }

  async listPhotos(): Promise<PhotoRow[]> {
    const rows = unwrap(
      await this.db
        .from("tenant_photos")
        .select("id, url")
        .eq("tenant_id", this.tenantId)
        .eq("active", true)
        .order("sort_order")
        .order("created_at"),
    );
    return rows.map((r: Row) => ({ id: r.id, url: r.url }));
  }

  async addPhoto(path: string, url: string) {
    unwrap(await this.db.from("tenant_photos").insert({ tenant_id: this.tenantId, path, url }));
  }

  async deactivatePhoto(id: string) {
    unwrapChanged(
      await this.db
        .from("tenant_photos")
        .update({ active: false })
        .eq("id", id)
        .eq("tenant_id", this.tenantId)
        .select("id"),
    );
  }

  // ---------------------------------------------------------------- agenda

  async listAppointments(range: { fromISO: string; toISO: string }, staffId?: string) {
    let q = this.db
      .from("appointments")
      .select("*")
      .eq("tenant_id", this.tenantId)
      .gte("starts_at", range.fromISO)
      .lt("starts_at", range.toISO)
      .order("starts_at");
    if (staffId) q = q.eq("staff_id", staffId);
    return unwrap(await q).map((r: Row) => ({
      id: r.id as string,
      staffId: r.staff_id as string,
      serviceId: r.service_id as string,
      customerName: r.customer_name as string,
      customerPhone: r.customer_phone as string,
      startsAt: r.starts_at as string,
      status: r.status as AppointmentStatus,
      priceCents: r.price_cents as number,
      membershipId: r.membership_id as string | null,
      notes: r.notes as string | null,
    }));
  }

  async setAppointmentStatus(id: string, status: AppointmentStatus) {
    unwrapChanged(
      await this.db
        .from("appointments")
        .update({ status })
        .eq("id", id)
        .eq("tenant_id", this.tenantId)
        .select("id"),
    );
  }

  async createAppointment(input: {
    staffId: string;
    serviceId: string;
    customerName: string;
    customerPhone: string;
    startsAt: string;
    endsAt: string;
    priceCents: number;
  }) {
    unwrap(
      await this.db.from("appointments").insert({
        tenant_id: this.tenantId,
        staff_id: input.staffId,
        service_id: input.serviceId,
        customer_name: input.customerName,
        customer_phone: input.customerPhone,
        starts_at: input.startsAt,
        ends_at: input.endsAt,
        price_cents: input.priceCents,
      }),
    );
  }

  // ---------------------------------------------------------------- serviços

  async listServices(onlyActive = false): Promise<ServiceRow[]> {
    let q = this.db.from("services").select("*").eq("tenant_id", this.tenantId).order("sort_order").order("name");
    if (onlyActive) q = q.eq("active", true);
    return unwrap(await q).map((r: Row) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      durationMin: r.duration_min,
      priceCents: r.price_cents,
      memberPriceCents: r.member_price_cents,
      active: r.active,
    }));
  }

  async saveService(
    id: string | null,
    input: Omit<ServiceRow, "id">,
  ) {
    const row = {
      name: input.name,
      description: input.description,
      duration_min: input.durationMin,
      price_cents: input.priceCents,
      member_price_cents: input.memberPriceCents,
      active: input.active,
    };
    if (id) {
      unwrapChanged(
        await this.db.from("services").update(row).eq("id", id).eq("tenant_id", this.tenantId).select("id"),
      );
    } else {
      unwrap(await this.db.from("services").insert({ ...row, tenant_id: this.tenantId }));
    }
  }

  // ---------------------------------------------------------------- equipe

  async listStaff(onlyActive = false): Promise<StaffRow[]> {
    let q = this.db
      .from("staff")
      .select("*, staff_services(service_id)")
      .eq("tenant_id", this.tenantId)
      .order("sort_order")
      .order("name");
    if (onlyActive) q = q.eq("active", true);
    return unwrap(await q).map((r: Row) => ({
      id: r.id,
      profileId: r.profile_id,
      name: r.name,
      nickname: r.nickname,
      bio: r.bio,
      active: r.active,
      serviceIds: (r.staff_services ?? []).map((s: Row) => s.service_id),
    }));
  }

  async saveStaff(
    id: string | null,
    input: { name: string; nickname: string | null; bio: string | null; active: boolean; serviceIds: string[] },
  ) {
    const row = { name: input.name, nickname: input.nickname, bio: input.bio, active: input.active };
    let staffId = id;
    if (id) {
      unwrapChanged(await this.db.from("staff").update(row).eq("id", id).eq("tenant_id", this.tenantId).select("id"));
      unwrap(await this.db.from("staff_services").delete().eq("staff_id", id));
    } else {
      const created = unwrap(
        await this.db.from("staff").insert({ ...row, tenant_id: this.tenantId }).select("id").single(),
      ) as Row;
      staffId = created.id;
    }
    if (input.serviceIds.length > 0) {
      unwrap(
        await this.db
          .from("staff_services")
          .insert(input.serviceIds.map((service_id) => ({ staff_id: staffId, service_id }))),
      );
    }
  }

  async linkStaffToProfile(staffId: string, profileId: string) {
    unwrapChanged(
      await this.db
        .from("staff")
        .update({ profile_id: profileId })
        .eq("id", staffId)
        .eq("tenant_id", this.tenantId)
        .select("id"),
    );
  }

  async listTeam(): Promise<TeamMember[]> {
    const rows = unwrap(
      await this.db
        .from("tenant_members")
        .select("profile_id, role, active, profiles(full_name, email)")
        .eq("tenant_id", this.tenantId)
        .order("created_at"),
    );
    return rows.map((r: Row) => ({
      profileId: r.profile_id,
      role: r.role,
      active: r.active,
      fullName: r.profiles?.full_name ?? "",
      email: r.profiles?.email ?? null,
    }));
  }

  async addMember(profileId: string, role: Role) {
    unwrap(await this.db.from("tenant_members").insert({ tenant_id: this.tenantId, profile_id: profileId, role }));
  }

  async updateMember(profileId: string, patch: { role?: Role; active?: boolean }) {
    unwrapChanged(
      await this.db
        .from("tenant_members")
        .update(patch)
        .eq("tenant_id", this.tenantId)
        .eq("profile_id", profileId)
        .select("profile_id"),
    );
  }

  // ---------------------------------------------------------------- horários

  async listSchedules(staffId: string) {
    const rows = unwrap(
      await this.db
        .from("work_schedules")
        .select("weekday, start_time, end_time")
        .eq("tenant_id", this.tenantId)
        .eq("staff_id", staffId)
        .order("weekday")
        .order("start_time"),
    );
    return rows.map((r: Row) => ({
      weekday: r.weekday as number,
      startTime: String(r.start_time).slice(0, 5),
      endTime: String(r.end_time).slice(0, 5),
    }));
  }

  async saveSchedule(staffId: string, rows: { weekday: number; start: string; end: string }[]) {
    const { error } = await this.db.rpc("save_work_schedule", { p_staff: staffId, p_rows: rows });
    if (error) throw Object.assign(new Error(error.message), { code: error.code });
  }

  // ---------------------------------------------------------------- produtos

  async listProducts(filter: { q?: string; onlyActive?: boolean } = {}): Promise<ProductRow[]> {
    let q = this.db.from("products").select("*").eq("tenant_id", this.tenantId).order("name");
    if (filter.onlyActive) q = q.eq("active", true);
    const term = safeTerm(filter.q ?? "");
    if (term) q = q.ilike("name", `%${term}%`);
    return unwrap(await q).map((r: Row) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      priceCents: r.price_cents,
      stockQty: r.stock_qty,
      active: r.active,
    }));
  }

  async saveProduct(id: string | null, input: Omit<ProductRow, "id">) {
    const row = {
      name: input.name,
      description: input.description,
      price_cents: input.priceCents,
      stock_qty: input.stockQty,
      active: input.active,
    };
    if (id) {
      unwrapChanged(
        await this.db.from("products").update(row).eq("id", id).eq("tenant_id", this.tenantId).select("id"),
      );
    } else {
      unwrap(await this.db.from("products").insert({ ...row, tenant_id: this.tenantId }));
    }
  }

  // ---------------------------------------------------------------- vendas

  async listSales(range: { fromISO: string; toISO: string }): Promise<SaleRow[]> {
    const rows = unwrap(
      await this.db
        .from("sales")
        .select("*, sale_items(product_name, qty, unit_price_cents)")
        .eq("tenant_id", this.tenantId)
        .gte("created_at", range.fromISO)
        .lt("created_at", range.toISO)
        .order("created_at", { ascending: false }),
    );
    return rows.map((r: Row) => ({
      id: r.id,
      staffId: r.staff_id,
      customerId: r.customer_id,
      paymentMethod: r.payment_method,
      totalCents: r.total_cents,
      status: r.status,
      createdAt: r.created_at,
      items: (r.sale_items ?? []).map((i: Row) => ({
        productName: i.product_name,
        qty: i.qty,
        unitPriceCents: i.unit_price_cents,
      })),
    }));
  }

  async registerSale(input: {
    staffId: string | null;
    customerId: string | null;
    paymentMethod: string;
    items: { product_id: string; qty: number }[];
    requestId: string;
  }): Promise<string> {
    const { data, error } = await this.db.rpc("register_sale", {
      p_tenant: this.tenantId,
      p_staff: input.staffId,
      p_customer: input.customerId,
      p_payment: input.paymentMethod,
      p_items: input.items,
      p_request: input.requestId,
    });
    if (error) throw Object.assign(new Error(error.message), { code: error.code });
    return data as string;
  }

  async cancelSale(id: string) {
    const { error } = await this.db.rpc("cancel_sale", { p_sale: id });
    if (error) throw Object.assign(new Error(error.message), { code: error.code });
  }

  // ---------------------------------------------------------------- clientes

  /** Dono e gerente. Para barbeiro a RLS devolve vazio: ele usa a visão mascarada. */
  async listCustomers(filter: { q?: string; club?: boolean } = {}): Promise<CustomerRow[]> {
    let q = this.db
      .from("customers")
      .select(
        "*, customer_memberships(id, plan_id, member_code, status, current_period_end, plans(name))",
      )
      .eq("tenant_id", this.tenantId)
      .order("full_name");

    const term = safeTerm(filter.q ?? "");
    if (term) {
      const digits = term.replace(/\D/g, "");
      q = digits.length >= 3
        ? q.or(`full_name.ilike.%${term}%,phone.like.%${digits}%,cpf.like.%${digits}%`)
        : q.ilike("full_name", `%${term}%`);
    }

    const rows = unwrap(await q).map((r: Row): CustomerRow => {
      const m = (r.customer_memberships ?? []).find((x: Row) => x.status === "active");
      return {
        id: r.id,
        fullName: r.full_name,
        phone: r.phone,
        cpf: r.cpf,
        notes: r.notes,
        active: r.active,
        membership: m
          ? {
              id: m.id,
              planId: m.plan_id,
              planName: m.plans?.name ?? "",
              memberCode: m.member_code,
              currentPeriodEnd: m.current_period_end,
            }
          : null,
      };
    });
    return filter.club ? rows.filter((r) => r.membership) : rows;
  }

  async listCustomersMasked(filter: { q?: string; club?: boolean } = {}): Promise<MaskedCustomerRow[]> {
    let q = this.db
      .from("customers_masked")
      .select("*")
      .eq("tenant_id", this.tenantId)
      .eq("active", true)
      .order("full_name");
    const term = safeTerm(filter.q ?? "");
    if (term) q = q.ilike("full_name", `%${term}%`);
    if (filter.club) q = q.eq("club_status", "active");
    return unwrap(await q).map((r: Row) => ({
      id: r.id,
      fullName: r.full_name,
      phoneMasked: r.phone_masked,
      cpfMasked: r.cpf_masked,
      active: r.active,
      planName: r.plan_name,
      currentPeriodEnd: r.current_period_end,
    }));
  }

  async saveCustomer(
    id: string | null,
    input: { fullName: string; phone: string | null; cpf: string | null; notes: string | null; active: boolean },
  ): Promise<string> {
    const row = {
      full_name: input.fullName,
      phone: input.phone,
      cpf: input.cpf,
      notes: input.notes,
      active: input.active,
    };
    if (id) {
      unwrapChanged(
        await this.db.from("customers").update(row).eq("id", id).eq("tenant_id", this.tenantId).select("id"),
      );
      return id;
    }
    const created = unwrap(
      await this.db.from("customers").insert({ ...row, tenant_id: this.tenantId }).select("id").single(),
    ) as Row;
    return created.id;
  }

  async enrollCustomer(input: {
    customerId: string;
    planId: string;
    memberCode: string;
    currentPeriodEnd: string | null;
  }) {
    unwrap(
      await this.db.from("customer_memberships").insert({
        tenant_id: this.tenantId,
        customer_id: input.customerId,
        plan_id: input.planId,
        member_code: input.memberCode,
        current_period_end: input.currentPeriodEnd,
      }),
    );
  }

  async updateMembership(id: string, input: { planId: string; currentPeriodEnd: string | null }) {
    unwrapChanged(
      await this.db
        .from("customer_memberships")
        .update({ plan_id: input.planId, current_period_end: input.currentPeriodEnd })
        .eq("id", id)
        .eq("tenant_id", this.tenantId)
        .select("id"),
    );
  }

  async cancelMembership(id: string) {
    unwrapChanged(
      await this.db
        .from("customer_memberships")
        .update({ status: "canceled", canceled_at: new Date().toISOString() })
        .eq("id", id)
        .eq("tenant_id", this.tenantId)
        .select("id"),
    );
  }

  async listPlans() {
    const rows = unwrap(
      await this.db
        .from("plans")
        .select("id, name, price_cents")
        .eq("tenant_id", this.tenantId)
        .eq("active", true)
        .order("sort_order"),
    );
    return rows.map((r: Row) => ({ id: r.id as string, name: r.name as string, priceCents: r.price_cents as number }));
  }
}
