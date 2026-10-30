import { redirect } from "next/navigation";

import { Badge, EmptyState } from "@/components/ui";
import { formatBRL } from "@/lib/format";
import { canManage, centsToInput } from "@/lib/painel/rules";
import type { ProductRow } from "@/lib/painel/repo";
import { requirePanel } from "@/lib/painel/session";

import { saveProduct } from "../../actions";
import { addButton, Chips, PageHead, rowButton, rowList, SearchBox } from "../../_ui/bits";
import { ActionForm, Modal, TextField } from "../../_ui/form";

function ProductForm({ slug, product }: { slug: string; product?: ProductRow }) {
  return (
    <ActionForm action={saveProduct} submitLabel="Salvar">
      <input type="hidden" name="slug" value={slug} />
      {product ? <input type="hidden" name="id" value={product.id} /> : null}
      <TextField name="name" label="Nome" defaultValue={product?.name} />
      <TextField name="description" label="Descrição (opcional)" defaultValue={product?.description ?? ""} />
      <div className="grid grid-cols-2 gap-3">
        <TextField name="price" label="Preço" inputMode="decimal" placeholder="35,00" defaultValue={centsToInput(product?.priceCents)} />
        <TextField name="stock" label="Estoque" inputMode="numeric" hint="Vazio = não controla" defaultValue={product?.stockQty ?? ""} />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="active" defaultChecked={product ? product.active : true} className="size-4 accent-gold" />
        Disponível para venda
      </label>
    </ActionForm>
  );
}

export default async function ProdutosPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string; ver?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const { repo, role, tenant } = await requirePanel(slug);
  const base = `/painel/${tenant.slug}/produtos`;
  if (!canManage(role)) redirect(`/painel/${tenant.slug}`);

  const q = sp.q ?? "";
  const showInactive = sp.ver === "inativos";
  const shown = (await repo.listProducts({ q })).filter((p) => p.active !== showInactive);
  const withQ = (extra: string) => {
    const s = new URLSearchParams();
    if (q) s.set("q", q);
    if (extra) s.set("ver", extra);
    const t = s.toString();
    return t ? `${base}?${t}` : base;
  };

  return (
    <>
      <PageHead
        title="Produtos"
        count={`${shown.length} ${shown.length === 1 ? "item" : "itens"}`}
        action={
          <Modal trigger="Novo produto" triggerClassName={addButton} title="Novo produto">
            <ProductForm slug={tenant.slug} />
          </Modal>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchBox action={base} q={q} placeholder="Buscar produto" hidden={showInactive ? { ver: "inativos" } : undefined} />
        <Chips
          items={[
            { href: withQ(""), label: "Ativos", active: !showInactive },
            { href: withQ("inativos"), label: "Inativos", active: showInactive },
            ...(q ? [{ href: showInactive ? `${base}?ver=inativos` : base, label: `“${q}” ×`, active: true }] : []),
          ]}
        />
      </div>

      {shown.length === 0 ? (
        <EmptyState>{q ? "Nada encontrado com essa busca." : "Nenhum produto. Cadastre o primeiro em “Novo produto”."}</EmptyState>
      ) : (
        <ul className={rowList}>
          {shown.map((p) => (
            <li key={p.id}>
              <Modal
                triggerClassName={rowButton}
                title={p.name}
                trigger={
                  <>
                    <span className="min-w-0 flex-1 truncate font-medium" title={p.name}>{p.name}</span>
                    <span className="shrink-0 text-xs text-muted">
                      {p.stockQty === null ? "sem controle" : `${p.stockQty} em estoque`}
                    </span>
                    <span className="w-24 shrink-0 text-right font-semibold">{formatBRL(p.priceCents)}</span>
                    {p.active ? null : <Badge tone="muted">Inativo</Badge>}
                  </>
                }
              >
                <ProductForm slug={tenant.slug} product={p} />
              </Modal>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
