"use client";

import { useState } from "react";

import { inputClass } from "@/components/ui";
import { formatBRL } from "@/lib/format";

import { registerSale } from "../../actions";
import { ActionForm, FormField } from "../../_ui/form";

type Option = { id: string; label: string };
type Product = { id: string; name: string; priceCents: number; stockQty: number | null };

const PAYMENTS = [
  { id: "pix", label: "Pix" },
  { id: "dinheiro", label: "Dinheiro" },
  { id: "debito", label: "Débito" },
  { id: "credito", label: "Crédito" },
];

export function SaleForm({
  slug,
  requestId,
  products,
  customers,
  staff,
  defaultStaff,
}: {
  slug: string;
  requestId: string;
  products: Product[];
  customers: Option[];
  /** Vazio para barbeiro: a venda é sempre dele. */
  staff: Option[];
  defaultStaff: string;
}) {
  const [cart, setCart] = useState<Record<string, number>>({});
  const lines = products.filter((p) => cart[p.id]);
  const total = lines.reduce((sum, p) => sum + p.priceCents * cart[p.id], 0);
  const setQty = (id: string, qty: number) =>
    setCart((c) => {
      const next = { ...c };
      if (qty <= 0) delete next[id];
      else next[id] = qty;
      return next;
    });

  return (
    <ActionForm action={registerSale} submitLabel={`Registrar venda${total ? ` · ${formatBRL(total)}` : ""}`}>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="request_id" value={requestId} />
      <input
        type="hidden"
        name="items"
        value={JSON.stringify(lines.map((p) => ({ product_id: p.id, qty: cart[p.id] })))}
      />

      <FormField name="items" label="Adicionar produto">
        <select
          className={inputClass}
          value=""
          onChange={(e) => setQty(e.target.value, (cart[e.target.value] ?? 0) + 1)}
        >
          <option value="" disabled>
            Escolha um produto
          </option>
          {products.map((p) => (
            <option key={p.id} value={p.id} disabled={p.stockQty === 0}>
              {p.name} · {formatBRL(p.priceCents)}
              {p.stockQty === null ? "" : ` · ${p.stockQty} em estoque`}
            </option>
          ))}
        </select>
      </FormField>

      {lines.length ? (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {lines.map((p) => (
            <li key={p.id} className="flex items-center gap-2 px-3 py-2 text-sm">
              <span className="min-w-0 flex-1 truncate" title={p.name}>{p.name}</span>
              <button type="button" aria-label={`Menos ${p.name}`} onClick={() => setQty(p.id, cart[p.id] - 1)} className="size-8 rounded-lg border border-line">
                −
              </button>
              <span className="w-6 text-center font-semibold">{cart[p.id]}</span>
              <button type="button" aria-label={`Mais ${p.name}`} onClick={() => setQty(p.id, cart[p.id] + 1)} className="size-8 rounded-lg border border-line">
                +
              </button>
              <span className="w-20 shrink-0 text-right font-semibold">{formatBRL(p.priceCents * cart[p.id])}</span>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="grid grid-cols-2 gap-3">
        <FormField name="payment" label="Pagamento">
          <select name="payment" className={inputClass} defaultValue="pix">
            {PAYMENTS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </FormField>
        {staff.length ? (
          <FormField name="staff" label="Vendedor">
            <select name="staff" className={inputClass} defaultValue={defaultStaff}>
              <option value="">Balcão</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </FormField>
        ) : null}
      </div>

      <FormField name="customer" label="Cliente (opcional)">
        <select name="customer" className={inputClass} defaultValue="">
          <option value="">Sem identificar</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </FormField>
    </ActionForm>
  );
}
