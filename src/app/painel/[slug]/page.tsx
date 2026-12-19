import Link from "next/link";

import { Badge, EmptyState, inputClass } from "@/components/ui";
import { todayInSP } from "@/lib/availability";
import { formatBRL, formatDateLabel, formatPhone, formatTime } from "@/lib/format";
import { formaLabel, FORMAS_ATENDIMENTO } from "@/lib/painel/custos";
import { canManage, dayRange, isDateISO, phoneForRole, seesFullPhone, shiftDate } from "@/lib/painel/rules";
import { requirePanel } from "@/lib/painel/session";
import type { AppointmentStatus } from "@/lib/types";

import { completeAppointment, createAppointment, setAppointmentStatus } from "../actions";
import { addButton, Chips, PageHead, rowButton, rowList, WhatsappLink } from "../_ui/bits";
import { ActionButton, ActionForm, FormField, Modal, TextField } from "../_ui/form";

const STATUS: Record<AppointmentStatus, { label: string; tone: "gold" | "green" | "muted" | "red" }> = {
  pending: { label: "Aguardando", tone: "muted" },
  confirmed: { label: "Confirmado", tone: "gold" },
  completed: { label: "Atendido", tone: "green" },
  canceled: { label: "Cancelado", tone: "red" },
  no_show: { label: "Não veio", tone: "red" },
};

export default async function AgendaPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ data?: string; profissional?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const { repo, role, tenant, staffId } = await requirePanel(slug);
  const base = `/painel/${tenant.slug}`;

  const today = todayInSP();
  const date = isDateISO(sp.data) ? sp.data : today;
  const filterStaff = role !== "barber" ? sp.profissional : undefined;

  const [appointments, services, staff] = await Promise.all([
    repo.listAppointments(dayRange(date), filterStaff),
    repo.listServices(true),
    repo.listStaff(true),
  ]);

  const payments = canManage(role)
    ? await repo.listPaymentMethods(appointments.filter((a) => a.status === "completed").map((a) => a.id))
    : {};

  const nameOfStaff = (id: string) => {
    const s = staff.find((x) => x.id === id);
    return s?.nickname ?? s?.name ?? "";
  };
  const live = appointments.filter((a) => a.status !== "canceled");
  const href = (d: string, prof?: string) => {
    const q = new URLSearchParams();
    if (d !== today) q.set("data", d);
    if (prof) q.set("profissional", prof);
    const s = q.toString();
    return s ? `${base}?${s}` : base;
  };

  return (
    <>
      <PageHead
        title="Agenda"
        count={`${live.length} no dia`}
        action={
          role === "barber" && !staffId ? null : (
            <Modal trigger="Novo agendamento" triggerClassName={addButton} title="Novo agendamento">
              <ActionForm action={createAppointment} submitLabel="Agendar">
                <input type="hidden" name="slug" value={tenant.slug} />
                <TextField name="name" label="Cliente" autoFocus />
                <TextField name="phone" label="Telefone" inputMode="tel" placeholder="(11) 99999-0000" />
                <FormField name="service" label="Serviço">
                  <select name="service" className={inputClass} defaultValue="">
                    <option value="" disabled>
                      Escolha
                    </option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} · {s.durationMin} min · {formatBRL(s.priceCents)}
                      </option>
                    ))}
                  </select>
                </FormField>
                {role === "barber" ? null : (
                  <FormField name="staff" label="Profissional">
                    <select name="staff" className={inputClass} defaultValue={filterStaff ?? ""}>
                      <option value="" disabled>
                        Escolha
                      </option>
                      {staff.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.nickname ?? s.name}
                        </option>
                      ))}
                    </select>
                  </FormField>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <TextField name="date" label="Data" type="date" defaultValue={date} />
                  <TextField name="time" label="Horário" type="time" step={300} />
                </div>
              </ActionForm>
            </Modal>
          )
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Link href={href(shiftDate(date, -1), filterStaff)} aria-label="Dia anterior" className="rounded-lg border border-line px-3 py-1.5 text-sm hover:border-gold">
          ‹
        </Link>
        <span className="min-w-32 text-center text-sm font-semibold first-letter:uppercase">{formatDateLabel(date)}</span>
        <Link href={href(shiftDate(date, 1), filterStaff)} aria-label="Próximo dia" className="rounded-lg border border-line px-3 py-1.5 text-sm hover:border-gold">
          ›
        </Link>
        {date !== today ? (
          <Link href={href(today, filterStaff)} className="px-2 text-sm text-gold-soft underline underline-offset-2">
            Hoje
          </Link>
        ) : null}
      </div>

      {role === "barber" ? null : (
        <div className="mb-4">
          <Chips
            items={[
              { href: href(date), label: "Todos", active: !filterStaff },
              ...staff.map((s) => ({
                href: href(date, s.id),
                label: s.nickname ?? s.name,
                active: filterStaff === s.id,
              })),
            ]}
          />
        </div>
      )}

      {appointments.length === 0 ? (
        <EmptyState>Nenhum agendamento em {formatDateLabel(date)}.</EmptyState>
      ) : (
        <ul className={rowList}>
          {appointments.map((a) => {
            const service = services.find((s) => s.id === a.serviceId)?.name ?? "Serviço";
            const phone = phoneForRole(role, a.customerPhone, formatPhone);
            const open = a.status === "confirmed" || a.status === "pending";
            return (
              <li key={a.id} className="flex items-center">
                <Modal
                  trigger={
                    <span className="flex w-full min-w-0 items-center gap-3">
                      <span className="w-12 shrink-0 font-mono font-bold text-gold-soft">{formatTime(a.startsAt)}</span>
                      <span className="min-w-0 flex-1 truncate" title={`${a.customerName} · ${service}`}>
                        <span className="font-semibold">{a.customerName}</span>
                        <span className="text-muted">
                          {" "}
                          · {service}
                          {role === "barber" ? "" : ` · ${nameOfStaff(a.staffId)}`}
                        </span>
                      </span>
                      <span className="hidden shrink-0 text-xs text-muted sm:inline">{phone}</span>
                      <span className="shrink-0">
                        <Badge tone={STATUS[a.status].tone}>{STATUS[a.status].label}</Badge>
                      </span>
                    </span>
                  }
                  triggerClassName={`${rowButton} min-w-0 flex-1`}
                  title={`${formatTime(a.startsAt)} · ${a.customerName}`}
                >
                  <dl className="mb-5 space-y-1 text-sm">
                    <div>
                      <dt className="inline text-muted">Serviço: </dt>
                      <dd className="inline">{service}</dd>
                    </div>
                    <div>
                      <dt className="inline text-muted">Profissional: </dt>
                      <dd className="inline">{nameOfStaff(a.staffId)}</dd>
                    </div>
                    <div>
                      <dt className="inline text-muted">Telefone: </dt>
                      <dd className="inline">{phone}</dd>
                    </div>
                    <div>
                      <dt className="inline text-muted">Valor: </dt>
                      <dd className="inline">{formatBRL(a.priceCents)}</dd>
                    </div>
                    {a.notes ? (
                      <div>
                        <dt className="inline text-muted">Observação: </dt>
                        <dd className="inline">{a.notes}</dd>
                      </div>
                    ) : null}
                  </dl>
                  {open || (a.status === "completed" && canManage(role)) ? (
                    <section className="mb-5">
                      <h3 className="text-sm font-semibold">
                        {open ? "Marcar atendido: como o cliente pagou?" : `Pagamento: ${formaLabel(payments[a.id] ?? null)}`}
                      </h3>
                      <p className="mb-3 mt-1 text-xs text-muted">
                        {open
                          ? "Plano do clube é para quem já paga a mensalidade."
                          : "Toque em outra forma se precisar corrigir."}
                      </p>
                      <div className="flex flex-wrap items-start gap-2">
                        {FORMAS_ATENDIMENTO.filter((f) => f.id !== payments[a.id]).map((f) => (
                          <ActionButton
                            key={f.id}
                            action={completeAppointment}
                            fields={{ slug: tenant.slug, id: a.id, payment: f.id }}
                            label={f.label}
                            tone={open ? "primary" : "outline"}
                          />
                        ))}
                      </div>
                    </section>
                  ) : null}
                  {open ? (
                    <div className="flex flex-wrap items-start gap-2 border-t border-line pt-4">
                      <ActionButton
                        action={setAppointmentStatus}
                        fields={{ slug: tenant.slug, id: a.id, status: "no_show" }}
                        label="Não veio"
                      />
                      <ActionButton
                        action={setAppointmentStatus}
                        fields={{ slug: tenant.slug, id: a.id, status: "canceled" }}
                        label="Cancelar"
                      />
                    </div>
                  ) : (
                    <p className="text-sm text-muted">Situação: {STATUS[a.status].label}.</p>
                  )}
                </Modal>
                {seesFullPhone(role) ? (
                  <span className="pr-3">
                    <WhatsappLink phone={a.customerPhone} />
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
