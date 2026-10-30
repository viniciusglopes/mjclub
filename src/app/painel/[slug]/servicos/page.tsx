import { redirect } from "next/navigation";

import { Badge, EmptyState } from "@/components/ui";
import { formatBRL } from "@/lib/format";
import { canManage, centsToInput } from "@/lib/painel/rules";
import type { ServiceRow } from "@/lib/painel/repo";
import { requirePanel } from "@/lib/painel/session";

import { saveService } from "../../actions";
import { addButton, Chips, PageHead, rowButton, rowList } from "../../_ui/bits";
import { ActionForm, Modal, TextField } from "../../_ui/form";

function ServiceForm({ slug, service }: { slug: string; service?: ServiceRow }) {
  return (
    <ActionForm action={saveService} submitLabel="Salvar">
      <input type="hidden" name="slug" value={slug} />
      {service ? <input type="hidden" name="id" value={service.id} /> : null}
      <TextField name="name" label="Nome" defaultValue={service?.name} />
      <TextField name="description" label="Descrição (opcional)" defaultValue={service?.description ?? ""} />
      <div className="grid grid-cols-3 gap-3">
        <TextField name="duration" label="Minutos" inputMode="numeric" defaultValue={service?.durationMin ?? 30} />
        <TextField name="price" label="Preço" inputMode="decimal" placeholder="35,00" defaultValue={centsToInput(service?.priceCents)} />
        <TextField name="member_price" label="Membro" inputMode="decimal" hint="Opcional" defaultValue={centsToInput(service?.memberPriceCents)} />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="active" defaultChecked={service ? service.active : true} className="size-4 accent-gold" />
        Disponível para agendar
      </label>
    </ActionForm>
  );
}

export default async function ServicosPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ ver?: string }>;
}) {
  const { slug } = await params;
  const { ver } = await searchParams;
  const { repo, role, tenant } = await requirePanel(slug);
  const base = `/painel/${tenant.slug}`;
  if (!canManage(role)) redirect(base);

  const all = await repo.listServices();
  const showInactive = ver === "inativos";
  const shown = all.filter((s) => s.active !== showInactive);

  return (
    <>
      <PageHead
        title="Serviços"
        count={`${shown.length} ${showInactive ? "inativos" : "ativos"}`}
        action={
          <Modal trigger="Novo serviço" triggerClassName={addButton} title="Novo serviço">
            <ServiceForm slug={tenant.slug} />
          </Modal>
        }
      />
      <div className="mb-4">
        <Chips
          items={[
            { href: `${base}/servicos`, label: "Ativos", active: !showInactive },
            { href: `${base}/servicos?ver=inativos`, label: "Inativos", active: showInactive },
          ]}
        />
      </div>
      {shown.length === 0 ? (
        <EmptyState>Nenhum serviço aqui.</EmptyState>
      ) : (
        <ul className={rowList}>
          {shown.map((s) => (
            <li key={s.id}>
              <Modal
                triggerClassName={rowButton}
                title={s.name}
                trigger={
                  <>
                    <span className="min-w-0 flex-1 truncate font-medium" title={s.name}>{s.name}</span>
                    <span className="shrink-0 text-muted">{s.durationMin} min</span>
                    <span className="w-24 shrink-0 text-right font-semibold">{formatBRL(s.priceCents)}</span>
                    {s.active ? null : <Badge tone="muted">Inativo</Badge>}
                  </>
                }
              >
                <ServiceForm slug={tenant.slug} service={s} />
              </Modal>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
