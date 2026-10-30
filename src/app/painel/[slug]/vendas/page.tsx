import { randomUUID } from "node:crypto";
import Link from "next/link";

import { Badge, Card, EmptyState } from "@/components/ui";
import { todayInSP } from "@/lib/availability";
import { formatBRL, formatDateLabel, formatTime } from "@/lib/format";
import { canManage, dayRange, isDateISO, shiftDate } from "@/lib/painel/rules";
import { requirePanel } from "@/lib/painel/session";

import { cancelSale } from "../../actions";
import { addButton, PageHead, rowButton, rowList } from "../../_ui/bits";
import { ActionButton, Modal } from "../../_ui/form";
import { SaleForm } from "./sale-form";

const PAYMENT: Record<string, string> = { pix: "Pix", dinheiro: "Dinheiro", debito: "Débito", credito: "Crédito" };

export default async function VendasPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ data?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const { repo, role, tenant, staffId } = await requirePanel(slug);
  const base = `/painel/${tenant.slug}/vendas`;
  const manage = canManage(role);

  const today = todayInSP();
  const date = isDateISO(sp.data) ? sp.data : today;

  const [sales, products, staff, customers] = await Promise.all([
    repo.listSales(dayRange(date)),
    repo.listProducts({ onlyActive: true }),
    repo.listStaff(true),
    manage ? repo.listCustomers() : repo.listCustomersMasked(),
  ]);

  const completed = sales.filter((s) => s.status === "completed");
  const total = completed.reduce((sum, s) => sum + s.totalCents, 0);
  const nameOf = (id: string | null) => {
    const s = staff.find((x) => x.id === id);
    return s ? s.nickname ?? s.name : "Balcão";
  };
  const canSell = manage || Boolean(staffId);

  return (
    <>
      <PageHead
        title="Vendas"
        count={`${completed.length} no dia`}
        action={
          canSell ? (
            <Modal trigger="Nova venda" triggerClassName={addButton} title="Nova venda">
              <SaleForm
                slug={tenant.slug}
                requestId={randomUUID()}
                products={products.map((p) => ({ id: p.id, name: p.name, priceCents: p.priceCents, stockQty: p.stockQty }))}
                customers={customers.filter((c) => c.active).map((c) => ({ id: c.id, label: c.fullName }))}
                staff={manage ? staff.map((s) => ({ id: s.id, label: s.nickname ?? s.name })) : []}
                defaultStaff={staffId ?? ""}
              />
            </Modal>
          ) : null
        }
      />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Link href={`${base}?data=${shiftDate(date, -1)}`} aria-label="Dia anterior" className="rounded-lg border border-line px-3 py-1.5 text-sm hover:border-gold">
          ‹
        </Link>
        <span className="min-w-32 text-center text-sm font-semibold first-letter:uppercase">{formatDateLabel(date)}</span>
        <Link href={`${base}?data=${shiftDate(date, 1)}`} aria-label="Próximo dia" className="rounded-lg border border-line px-3 py-1.5 text-sm hover:border-gold">
          ›
        </Link>
        {date !== today ? (
          <Link href={base} className="px-2 text-sm text-gold-soft underline underline-offset-2">
            Hoje
          </Link>
        ) : null}
      </div>

      <Card className="mb-4 flex items-baseline justify-between">
        <span className="text-sm text-muted">{manage ? "Total do dia" : "Suas vendas no dia"}</span>
        <span className="text-xl font-bold">{total === 0 ? "R$ 0,00" : formatBRL(total)}</span>
      </Card>

      {sales.length === 0 ? (
        <EmptyState>Nenhuma venda em {formatDateLabel(date)}.</EmptyState>
      ) : (
        <ul className={rowList}>
          {sales.map((s) => {
            const summary = s.items.map((i) => `${i.qty}× ${i.productName}`).join(", ");
            return (
              <li key={s.id}>
                <Modal
                  triggerClassName={rowButton}
                  title={`Venda das ${formatTime(s.createdAt)}`}
                  trigger={
                    <>
                      <span className="w-12 shrink-0 font-mono font-bold text-gold-soft">{formatTime(s.createdAt)}</span>
                      <span className="min-w-0 flex-1 truncate" title={summary}>{summary}</span>
                      <span className="hidden shrink-0 text-xs text-muted sm:inline">{PAYMENT[s.paymentMethod]}</span>
                      <span className="w-20 shrink-0 text-right font-semibold">{formatBRL(s.totalCents)}</span>
                      {s.status === "canceled" ? <Badge tone="red">Cancelada</Badge> : null}
                    </>
                  }
                >
                  <ul className="mb-4 space-y-1 text-sm">
                    {s.items.map((i, n) => (
                      <li key={n} className="flex justify-between gap-3">
                        <span>
                          {i.qty}× {i.productName}
                        </span>
                        <span className="font-semibold">{formatBRL(i.unitPriceCents * i.qty)}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mb-4 text-sm text-muted">
                    {PAYMENT[s.paymentMethod]} · {nameOf(s.staffId)}
                  </p>
                  {manage && s.status === "completed" ? (
                    <ActionButton action={cancelSale} fields={{ slug: tenant.slug, id: s.id }} label="Cancelar venda" />
                  ) : null}
                </Modal>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
