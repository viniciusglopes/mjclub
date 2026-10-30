import { redirect } from "next/navigation";

import { Badge, EmptyState, inputClass } from "@/components/ui";
import { canManage, isOwner, ROLE_LABEL } from "@/lib/painel/rules";
import type { ServiceRow, StaffRow } from "@/lib/painel/repo";
import { requirePanel } from "@/lib/painel/session";

import { addTeamMember, resetMemberPassword, saveStaff, updateTeamMember } from "../../actions";
import { addButton, PageHead, rowButton, rowList } from "../../_ui/bits";
import { ActionButton, ActionForm, FormField, Modal, TextField } from "../../_ui/form";

function StaffForm({ slug, staff, services }: { slug: string; staff?: StaffRow; services: ServiceRow[] }) {
  return (
    <ActionForm action={saveStaff} submitLabel="Salvar">
      <input type="hidden" name="slug" value={slug} />
      {staff ? <input type="hidden" name="id" value={staff.id} /> : null}
      <div className="grid grid-cols-2 gap-3">
        <TextField name="name" label="Nome" defaultValue={staff?.name} />
        <TextField name="nickname" label="Apelido" defaultValue={staff?.nickname ?? ""} />
      </div>
      <TextField name="bio" label="Apresentação (opcional)" defaultValue={staff?.bio ?? ""} />
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Serviços que faz</legend>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
          {services.map((s) => (
            <label key={s.id} className="flex min-w-0 items-center gap-2 text-sm">
              <input type="checkbox" name="services" value={s.id} defaultChecked={staff?.serviceIds.includes(s.id)} className="size-4 shrink-0 accent-gold" />
              <span className="truncate" title={s.name}>{s.name}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="active" defaultChecked={staff ? staff.active : true} className="size-4 accent-gold" />
        Aparece na agenda
      </label>
    </ActionForm>
  );
}

export default async function EquipePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { repo, role, tenant, user } = await requirePanel(slug);
  if (!canManage(role)) redirect(`/painel/${tenant.slug}`);

  const [staff, services, team] = await Promise.all([repo.listStaff(), repo.listServices(true), repo.listTeam()]);
  const owner = isOwner(role);
  const freeStaff = staff.filter((s) => !s.profileId && s.active);

  return (
    <>
      <PageHead
        title="Equipe"
        count={`${staff.filter((s) => s.active).length} na agenda`}
        action={
          <Modal trigger="Novo profissional" triggerClassName={addButton} title="Novo profissional">
            <StaffForm slug={tenant.slug} services={services} />
          </Modal>
        }
      />

      <ul className={rowList}>
        {staff.map((s) => (
          <li key={s.id}>
            <Modal
              triggerClassName={rowButton}
              title={s.nickname ?? s.name}
              trigger={
                <>
                  <span className="min-w-0 flex-1 truncate font-medium" title={s.name}>
                    {s.nickname ?? s.name}
                    {s.nickname ? <span className="font-normal text-muted"> · {s.name}</span> : null}
                  </span>
                  <span className="shrink-0 text-xs text-muted">{s.serviceIds.length} serviços</span>
                  {s.active ? null : <Badge tone="muted">Inativo</Badge>}
                </>
              }
            >
              <StaffForm slug={tenant.slug} staff={s} services={services} />
            </Modal>
          </li>
        ))}
      </ul>

      {owner ? (
        <section className="mt-10">
          <PageHead
            title="Acessos ao sistema"
            count={`${team.filter((m) => m.active).length} ativos`}
            action={
              <Modal trigger="Novo acesso" triggerClassName={addButton} title="Novo acesso">
                <ActionForm action={addTeamMember} submitLabel="Criar acesso" keepOpen>
                  <input type="hidden" name="slug" value={tenant.slug} />
                  <TextField name="name" label="Nome" />
                  <TextField name="email" label="E-mail" type="email" inputMode="email" />
                  <FormField name="role" label="Papel">
                    <select name="role" className={inputClass} defaultValue="barber">
                      <option value="barber">{ROLE_LABEL.barber}</option>
                      <option value="manager">{ROLE_LABEL.manager}</option>
                      <option value="owner">{ROLE_LABEL.owner}</option>
                    </select>
                  </FormField>
                  <FormField name="staff" label="Profissional na agenda" hint="Obrigatório para barbeiro: é o que define a agenda dele.">
                    <select name="staff" className={inputClass} defaultValue="">
                      <option value="">Nenhum</option>
                      {freeStaff.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.nickname ?? s.name}
                        </option>
                      ))}
                    </select>
                  </FormField>
                </ActionForm>
              </Modal>
            }
          />
          {team.length === 0 ? (
            <EmptyState>Nenhum acesso criado.</EmptyState>
          ) : (
            <ul className={rowList}>
              {team.map((m) => (
                <li key={m.profileId}>
                  <Modal
                    triggerClassName={rowButton}
                    title={m.fullName}
                    trigger={
                      <>
                        <span className="min-w-0 flex-1 truncate" title={m.email ?? ""}>
                          <span className="font-medium">{m.fullName}</span>
                          <span className="text-muted"> · {m.email}</span>
                        </span>
                        <span className="shrink-0 text-xs text-muted">{ROLE_LABEL[m.role]}</span>
                        {m.active ? null : <Badge tone="muted">Desativado</Badge>}
                      </>
                    }
                  >
                    <ActionForm action={updateTeamMember} submitLabel="Salvar">
                      <input type="hidden" name="slug" value={tenant.slug} />
                      <input type="hidden" name="profile" value={m.profileId} />
                      <FormField name="role" label="Papel">
                        <select name="role" className={inputClass} defaultValue={m.role}>
                          <option value="barber">{ROLE_LABEL.barber}</option>
                          <option value="manager">{ROLE_LABEL.manager}</option>
                          <option value="owner">{ROLE_LABEL.owner}</option>
                        </select>
                      </FormField>
                    </ActionForm>
                    {m.profileId === user.id ? null : (
                      <div className="mt-5 flex flex-wrap items-start gap-3 border-t border-line pt-4">
                        <ActionButton
                          action={updateTeamMember}
                          fields={{ slug: tenant.slug, profile: m.profileId, active: String(!m.active) }}
                          label={m.active ? "Desativar acesso" : "Reativar acesso"}
                        />
                        <ActionButton
                          action={resetMemberPassword}
                          fields={{ slug: tenant.slug, profile: m.profileId }}
                          label="Gerar nova senha"
                        />
                      </div>
                    )}
                  </Modal>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </>
  );
}
