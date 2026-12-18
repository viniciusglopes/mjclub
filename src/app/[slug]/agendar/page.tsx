import Link from "next/link";
import type { Metadata } from "next";

import { Aviso, Campo, Faixa, classeBotao, classeCampo } from "@/components/site/ui";
import { getAvailability, priceForPhone } from "@/lib/booking";
import { clienteLogado } from "@/lib/cliente-logado";
import { nextDates, todayInSP } from "@/lib/availability";
import { getRepository } from "@/lib/db";
import { formatBRL, formatDateLabel, formatDateTime, formatPhone } from "@/lib/format";
import { priceFor } from "@/lib/pricing";
import { requireTenant } from "@/lib/tenant";

import { bookAppointment } from "./actions";

export const metadata: Metadata = { title: "Agendar" };

type Search = {
  servico?: string;
  profissional?: string;
  data?: string;
  horario?: string;
  erro?: string;
};

function href(path: string, base: Search, patch: Search) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...base, ...patch })) {
    if (v && k !== "erro") params.set(k, v);
  }
  return `${path}?${params.toString()}`;
}

const PASSOS = ["Serviço", "Profissional", "Horário", "Seus dados"];

/** Passo feito vira link para voltar; o atual fica na cor da barbearia. */
function Passos({ atual, links }: { atual: number; links: string[] }) {
  return (
    <ol className="mb-10 grid grid-cols-4 gap-1.5 sm:gap-3">
      {PASSOS.map((nome, i) => {
        const miolo = (
          <>
            <span className="block text-sm font-bold sm:text-base">{i + 1}</span>
            <span className="block truncate text-sm sm:text-base">{nome}</span>
          </>
        );
        const cor = i === atual ? "border-tinta font-bold" : i < atual ? "border-marca" : "border-areia text-fumo";
        return (
          <li key={nome} aria-current={i === atual ? "step" : undefined} className={`border-t-6 pt-2 ${cor}`}>
            {i < atual ? (
              <Link href={links[i]} className="block hover:underline">
                {miolo}
              </Link>
            ) : (
              miolo
            )}
          </li>
        );
      })}
    </ol>
  );
}

const CARTAO =
  "flex h-full flex-col rounded-2xl border-2 border-areia bg-papel p-5 transition-colors hover:border-tinta";

export default async function AgendarPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Search>;
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const tenant = await requireTenant(slug);
  const path = `/${tenant.slug}/agendar`;

  const repo = getRepository(tenant.id);
  const [services, staff, plans] = await Promise.all([
    repo.listServices(),
    repo.listStaff(),
    repo.listPlans(),
  ]);

  const featured = plans.find((p) => p.highlight) ?? plans[0] ?? null;
  const service = services.find((s) => s.id === sp.servico) ?? null;
  const professional = staff.find((s) => s.id === sp.profissional) ?? null;
  const dateISO = sp.data ?? todayInSP();

  const step = sp.horario && service && professional ? 3 : professional ? 2 : service ? 1 : 0;

  const cliente = step === 3 ? await clienteLogado(tenant) : null;
  const preco =
    cliente?.phone && service ? await priceForPhone(tenant.id, service, cliente.phone) : null;

  return (
    <Faixa miolo="max-w-4xl! py-10! sm:py-14!">
      <h1 className="titulo mb-8 text-[clamp(2.4rem,8vw,3.6rem)]">Agendar horário</h1>

      <Passos
        atual={step}
        links={[
          path,
          href(path, {}, { servico: sp.servico }),
          href(path, {}, { servico: sp.servico, profissional: sp.profissional, data: sp.data }),
        ]}
      />

      {sp.erro ? (
        <div className="mb-6">
          <Aviso tom="erro">{sp.erro}</Aviso>
        </div>
      ) : null}

      {/* ---------------------------------------------------- 1. serviço */}
      {step === 0 ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {services.map((s) => {
            const { fullCents, finalCents } = priceFor(s, featured);
            return (
              <li key={s.id}>
                <Link
                  href={href(path, sp, { servico: s.id })}
                  className={CARTAO}
                >
                  <span className="text-xl font-bold">{s.name}</span>
                  <span className="mt-1 text-fumo">{s.description}</span>
                  <span className="mt-auto flex items-baseline justify-between gap-2 pt-4">
                    <span className="titulo text-2xl">{formatBRL(fullCents)}</span>
                    <span className="text-fumo">{s.durationMin} min</span>
                  </span>
                  {finalCents < fullCents ? (
                    <span className="mt-2 font-semibold text-marca-texto">
                      {formatBRL(finalCents)} para membros
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}

      {/* ----------------------------------------------- 2. profissional */}
      {step === 1 && service ? (
        <div>
          <Summary service={service.name} />
          <ul className="grid gap-3 sm:grid-cols-3">
            {staff
              .filter((p) => p.serviceIds.includes(service.id))
              .map((p) => (
                <li key={p.id}>
                  <Link
                    href={href(path, sp, { profissional: p.id })}
                    className={CARTAO}
                  >
                    <span aria-hidden
                      className="titulo grid size-16 place-items-center rounded-full bg-marca text-2xl text-marca-sobre">
                      {(p.nickname ?? p.name).charAt(0)}
                    </span>
                    <span className="mt-4 text-xl font-bold">{p.name}</span>
                    <span className="mt-1 text-fumo">{p.bio}</span>
                  </Link>
                </li>
              ))}
          </ul>
        </div>
      ) : null}

      {/* ---------------------------------------------------- 3. horário */}
      {step === 2 && service && professional ? (
        <SlotPicker
          path={path}
          sp={sp}
          tenantId={tenant.id}
          dateISO={dateISO}
          serviceName={service.name}
          staffName={professional.name}
          staffId={professional.id}
          serviceId={service.id}
        />
      ) : null}

      {/* ------------------------------------------------------ 4. dados */}
      {step === 3 && service && professional && sp.horario ? (
        <div className="max-w-xl">
          <Summary
            service={service.name}
            staff={professional.name}
            when={formatDateTime(sp.horario)}
          />

          <form action={bookAppointment} className="space-y-5">
            <input type="hidden" name="slug" value={tenant.slug} />
            <input type="hidden" name="serviceId" value={service.id} />
            <input type="hidden" name="staffId" value={professional.id} />
            <input type="hidden" name="startsAt" value={sp.horario} />

            <Campo rotulo="Seu nome">
              <input
                name="name"
                required
                autoComplete="name"
                defaultValue={cliente?.fullName}
                className={classeCampo}
                placeholder="Nome e sobrenome"
              />
            </Campo>

            <Campo rotulo="Celular com DDD" dica={preco?.plan ? undefined : "Se você for do clube, use o celular do seu cadastro."}>
              <input
                name="phone"
                required
                type="tel"
                autoComplete="tel"
                defaultValue={cliente?.phone ? formatPhone(cliente.phone) : undefined}
                className={classeCampo}
                placeholder="(11) 90000-0000"
              />
            </Campo>

            <Campo rotulo="Observação (opcional)">
              <input
                name="notes"
                className={classeCampo}
                placeholder="Ex.: máquina 2 nas laterais"
              />
            </Campo>

            <div className="space-y-2 border-y-2 border-areia py-4">
              {preco?.plan && preco.breakdown.discountCents > 0 ? (
                <>
                  <p className="flex items-baseline justify-between text-fumo">
                    <span>Valor de tabela</span>
                    <span className="line-through">{formatBRL(service.priceCents)}</span>
                  </p>
                  <p className="flex items-baseline justify-between">
                    <span>Com o seu {preco.plan.name}</span>
                    <span className="titulo text-2xl">{formatBRL(preco.breakdown.finalCents)}</span>
                  </p>
                </>
              ) : (
                <p className="flex items-baseline justify-between">
                  <span className="text-fumo">Valor de tabela</span>
                  <span className="titulo text-2xl">{formatBRL(service.priceCents)}</span>
                </p>
              )}
              {preco?.plan && preco.breakdown.discountCents === 0 ? (
                <p className="text-fumo">
                  Você é do <strong className="text-tinta">{preco.plan.name}</strong>. O que já está
                  incluso no plano é acertado na barbearia.
                </p>
              ) : null}
            </div>

            <button type="submit" className={classeBotao("tinta", "w-full text-lg")}>
              Confirmar agendamento
            </button>
          </form>
        </div>
      ) : null}

    </Faixa>
  );
}

function Summary({
  service,
  staff,
  when,
}: {
  service: string;
  staff?: string;
  when?: string;
}) {
  return (
    <p className="mb-7 text-lg text-fumo">
      <strong className="text-tinta">{service}</strong>
      {staff ? (
        <>
          {" "}
          com <strong className="text-tinta">{staff}</strong>
        </>
      ) : null}
      {when ? (
        <>
          , <strong className="text-tinta">{when}</strong>
        </>
      ) : null}
    </p>
  );
}

async function SlotPicker({
  path,
  sp,
  tenantId,
  dateISO,
  serviceId,
  staffId,
  serviceName,
  staffName,
}: {
  path: string;
  sp: Search;
  tenantId: string;
  dateISO: string;
  serviceId: string;
  staffId: string;
  serviceName: string;
  staffName: string;
}) {
  const dates = nextDates(14);
  const slots = await getAvailability({ tenantId, staffId, serviceId, dateISO });

  return (
    <div>
      <Summary service={serviceName} staff={staffName} />

      <div className="-mx-5 mb-7 flex gap-2 overflow-x-auto px-5 pb-3 sm:mx-0 sm:px-0">
        {dates.map((d) => (
          <Link
            key={d}
            href={href(path, sp, { data: d })}
            aria-current={d === dateISO ? "date" : undefined}
            className={`shrink-0 rounded-full border-2 px-4 py-2.5 font-medium transition-colors ${
              d === dateISO ? "border-tinta bg-tinta text-creme" : "border-areia bg-papel hover:border-tinta"
            }`}
          >
            {formatDateLabel(d)}
          </Link>
        ))}
      </div>

      {slots.length === 0 ? (
        <Aviso tom="info">
          <p>
            {staffName} não tem horário livre em {formatDateLabel(dateISO)}. Escolha outra
            data acima.
          </p>
        </Aviso>
      ) : (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {slots.map((slot) => (
            <li key={slot.startsAt}>
              <Link
                href={href(path, sp, { horario: slot.startsAt })}
                className="block rounded-xl border-2 border-areia bg-papel py-3 text-center text-lg font-bold tabular-nums transition-colors hover:border-tinta hover:bg-marca hover:text-marca-sobre"
              >
                {slot.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
