import { EmptyState } from "@/components/ui";
import { canManage } from "@/lib/painel/rules";
import { requirePanel } from "@/lib/painel/session";

import { saveSchedule } from "../../actions";
import { Chips, PageHead } from "../../_ui/bits";
import { ActionForm, FormField } from "../../_ui/form";

const DAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const timeInput =
  "min-w-0 flex-1 rounded-lg border border-line bg-surface-2 px-1.5 py-2 text-sm sm:max-w-32 sm:px-2 text-cream focus:border-gold focus:outline-none disabled:opacity-50";

export default async function HorariosPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ profissional?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const { repo, role, tenant, staffId } = await requirePanel(slug);
  const base = `/painel/${tenant.slug}/horarios`;
  const edit = canManage(role);

  const staff = await repo.listStaff(true);
  const chosen = edit ? staff.find((s) => s.id === sp.profissional) ?? staff[0] : staff.find((s) => s.id === staffId);

  if (!chosen) {
    return (
      <>
        <PageHead title="Horários" />
        <EmptyState>{edit ? "Cadastre um profissional em Equipe." : "Seu login não está ligado a um profissional da agenda."}</EmptyState>
      </>
    );
  }

  const rows = await repo.listSchedules(chosen.id);
  // A tela trabalha com um período por dia; dois períodos no banco aparecem do
  // início do primeiro ao fim do último.
  const byDay = DAYS.map((_, weekday) => {
    const day = rows.filter((r) => r.weekday === weekday);
    return day.length ? { start: day[0].startTime, end: day[day.length - 1].endTime } : null;
  });

  return (
    <>
      <PageHead title="Horários" count={chosen.nickname ?? chosen.name} />
      {edit ? (
        <div className="mb-4">
          <Chips
            items={staff.map((s) => ({
              href: `${base}?profissional=${s.id}`,
              label: s.nickname ?? s.name,
              active: s.id === chosen.id,
            }))}
          />
        </div>
      ) : null}

      {edit ? (
        <ActionForm key={chosen.id} action={saveSchedule} submitLabel="Salvar horários">
          <input type="hidden" name="slug" value={tenant.slug} />
          <input type="hidden" name="staff" value={chosen.id} />
          <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
            {DAYS.map((label, weekday) => (
              <li key={label} className="px-3 py-2.5 sm:px-4">
                <FormField name={`day_${weekday}`} label="" className="[&>span:first-child]:hidden">
                  <span className="flex items-center gap-2 sm:gap-3">
                    <span className="flex w-24 shrink-0 items-center gap-2 text-sm font-medium sm:w-28">
                      <input type="checkbox" name={`on_${weekday}`} defaultChecked={Boolean(byDay[weekday])} aria-label={`Trabalha ${label}`} className="size-4 accent-gold" />
                      {label}
                    </span>
                    <input type="time" step={300} name={`start_${weekday}`} defaultValue={byDay[weekday]?.start ?? "09:00"} aria-label={`Início ${label}`} className={timeInput} />
                    <span className="hidden text-muted sm:inline">às</span>
                    <input type="time" step={300} name={`end_${weekday}`} defaultValue={byDay[weekday]?.end ?? "19:00"} aria-label={`Fim ${label}`} className={timeInput} />
                  </span>
                </FormField>
              </li>
            ))}
          </ul>
        </ActionForm>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
          {DAYS.map((label, weekday) => (
            <li key={label} className="flex justify-between gap-3 px-4 py-3 text-sm">
              <span className="font-medium">{label}</span>
              <span className="text-muted">
                {byDay[weekday] ? `${byDay[weekday].start} às ${byDay[weekday].end}` : "Folga"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
