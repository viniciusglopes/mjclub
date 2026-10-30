import { Badge, EmptyState, inputClass } from "@/components/ui";
import { todayInSP } from "@/lib/availability";
import { formatBRL, formatPhone } from "@/lib/format";
import { canManage, cpfForRole, seesFullCpf, shiftDate } from "@/lib/painel/rules";
import type { CustomerRow } from "@/lib/painel/repo";
import { requirePanel } from "@/lib/painel/session";

import { cancelMembership, saveCustomer } from "../../actions";
import { addButton, Chips, PageHead, rowButton, rowList, SearchBox, WhatsappLink } from "../../_ui/bits";
import { ActionButton, ActionForm, FormField, Modal, TextField } from "../../_ui/form";

const toDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }) : "");
const toLabel = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "");

function CustomerForm({
  slug,
  customer,
  plans,
  fullCpf,
  defaultUntil,
}: {
  slug: string;
  customer?: CustomerRow;
  plans: { id: string; name: string; priceCents: number }[];
  fullCpf: boolean;
  defaultUntil: string;
}) {
  const m = customer?.membership;
  const cpfValue = customer?.cpf ? cpfForRole(fullCpf ? "owner" : "manager", customer.cpf) : "";
  return (
    <>
      <ActionForm action={saveCustomer} submitLabel={customer ? "Salvar" : "Cadastrar cliente"}>
        <input type="hidden" name="slug" value={slug} />
        {customer ? <input type="hidden" name="id" value={customer.id} /> : null}
        {m ? <input type="hidden" name="membership" value={m.id} /> : null}
        <TextField name="name" label="Nome" defaultValue={customer?.fullName} autoFocus={!customer} />
        <div className="grid grid-cols-2 gap-3">
          <TextField name="phone" label="Telefone" inputMode="tel" placeholder="(11) 99999-0000" defaultValue={customer?.phone ? formatPhone(customer.phone) : ""} />
          <TextField name="cpf" label="CPF" inputMode="numeric" hint={customer?.cpf && !fullCpf ? "Mascarado. Digite para trocar." : "Telefone ou CPF basta."} defaultValue={cpfValue} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FormField name="plan" label="Plano do clube">
            <select name="plan" className={inputClass} defaultValue={m?.planId ?? ""}>
              {m ? null : <option value="">Não entra no clube agora</option>}
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {formatBRL(p.priceCents)}
                </option>
              ))}
            </select>
          </FormField>
          <TextField name="until" label="Validade" type="date" defaultValue={m ? toDate(m.currentPeriodEnd) : defaultUntil} />
        </div>
        <TextField name="notes" label="Observação (opcional)" defaultValue={customer?.notes ?? ""} />
        {customer ? (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="active" defaultChecked={customer.active} className="size-4 accent-gold" />
            Cliente ativo
          </label>
        ) : null}
      </ActionForm>
      {m ? (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <span className="font-mono text-sm text-gold-soft">{m.memberCode}</span>
          <ActionButton action={cancelMembership} fields={{ slug, id: m.id }} label="Tirar do clube" />
        </div>
      ) : null}
    </>
  );
}

export default async function ClientesPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string; filtro?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const { repo, role, tenant } = await requirePanel(slug);
  const base = `/painel/${tenant.slug}/clientes`;
  const manage = canManage(role);
  const q = sp.q ?? "";
  const club = sp.filtro === "clube";
  const link = (clube: boolean, keepQ = true) => {
    const s = new URLSearchParams();
    if (keepQ && q) s.set("q", q);
    if (clube) s.set("filtro", "clube");
    const t = s.toString();
    return t ? `${base}?${t}` : base;
  };

  const chips = [
    { href: link(false), label: "Todos", active: !club },
    { href: link(true), label: "No clube", active: club },
    ...(q ? [{ href: link(club, false), label: `“${q}” ×`, active: true }] : []),
  ];
  const filters = (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <SearchBox action={base} q={q} placeholder={manage ? "Nome, telefone ou CPF" : "Nome"} hidden={club ? { filtro: "clube" } : undefined} />
      <Chips items={chips} />
    </div>
  );

  if (!manage) {
    // Barbeiro: a consulta vai na visão mascarada; o dado completo nem chega ao servidor.
    const rows = await repo.listCustomersMasked({ q, club });
    return (
      <>
        <PageHead title="Clientes" count={`${rows.length}`} />
        {filters}
        {rows.length === 0 ? (
          <EmptyState>Nenhum cliente encontrado.</EmptyState>
        ) : (
          <ul className={rowList}>
            {rows.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                <span className="min-w-0 flex-1 truncate font-medium" title={c.fullName}>{c.fullName}</span>
                <span className="hidden shrink-0 text-xs text-muted sm:inline">{c.phoneMasked ?? c.cpfMasked}</span>
                {c.planName ? <Badge>{c.planName}</Badge> : <Badge tone="muted">Sem clube</Badge>}
              </li>
            ))}
          </ul>
        )}
      </>
    );
  }

  const [rows, plans] = await Promise.all([repo.listCustomers({ q, club }), repo.listPlans()]);
  const fullCpf = seesFullCpf(role);
  const defaultUntil = shiftDate(todayInSP(), 30);

  return (
    <>
      <PageHead
        title="Clientes"
        count={`${rows.length}${club ? " no clube" : ""}`}
        action={
          <Modal trigger="Novo cliente" triggerClassName={addButton} title="Novo cliente">
            <CustomerForm slug={tenant.slug} plans={plans} fullCpf={fullCpf} defaultUntil={defaultUntil} />
          </Modal>
        }
      />
      {filters}
      {rows.length === 0 ? (
        <EmptyState>{q ? "Nada encontrado com essa busca." : "Nenhum cliente. Cadastre o primeiro em “Novo cliente”."}</EmptyState>
      ) : (
        <ul className={rowList}>
          {rows.map((c) => (
            <li key={c.id} className="flex items-center">
              <Modal
                triggerClassName={`${rowButton} min-w-0 flex-1`}
                title={c.fullName}
                trigger={
                  <>
                    <span className="min-w-0 flex-1 truncate font-medium" title={c.fullName}>
                      {c.fullName}
                    </span>
                    <span className="hidden shrink-0 text-xs text-muted sm:inline">
                      {c.phone ? formatPhone(c.phone) : cpfForRole(role, c.cpf)}
                    </span>
                    {c.membership ? (
                      <span title={`Validade ${toLabel(c.membership.currentPeriodEnd)}`}>
                        <Badge>{c.membership.planName}</Badge>
                      </span>
                    ) : null}
                    {c.active ? null : <Badge tone="muted">Inativo</Badge>}
                  </>
                }
              >
                <CustomerForm slug={tenant.slug} customer={c} plans={plans} fullCpf={fullCpf} defaultUntil={defaultUntil} />
              </Modal>
              {c.phone ? (
                <span className="pr-3">
                  <WhatsappLink phone={c.phone} />
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
