import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";

import { Aviso, BotaoLink, Faixa } from "@/components/site/ui";
import { getRepository } from "@/lib/db";
import { formatBRL, formatDateTime, formatPhone } from "@/lib/format";
import { clubName, requireTenant } from "@/lib/tenant";

export const metadata: Metadata = { title: "Agendamento confirmado" };

export default async function ConfirmadoPage({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const tenant = await requireTenant(slug);
  const base = `/${tenant.slug}`;
  const repo = getRepository(tenant.id);

  // `getAppointment` filtra pelo tenant: o comprovante de uma barbearia não
  // abre no endereço de outra.
  const [services, staff, appointment] = await Promise.all([
    repo.listServices(),
    repo.listStaff(),
    repo.getAppointment(id),
  ]);

  if (!appointment) notFound();

  const service = services.find((s) => s.id === appointment.serviceId);
  const professional = staff.find((s) => s.id === appointment.staffId);

  return (
    <Faixa miolo="max-w-2xl! py-10! sm:py-14!">
      <h1 className="titulo text-[clamp(2.4rem,8vw,3.6rem)]">Horário confirmado</h1>
      <p className="mt-3 text-lg text-fumo">
        Te esperamos na {tenant.name}. Chegue com 5 minutos de folga.
      </p>

      <div className="mt-8 overflow-hidden rounded-3xl bg-tinta text-creme">
        <p className="titulo bg-marca px-6 py-5 text-2xl text-marca-sobre sm:px-8 sm:text-3xl">
          {formatDateTime(appointment.startsAt)}
        </p>
        <dl className="space-y-3 px-6 py-6 text-lg sm:px-8">
          <Row label="Serviço" value={service?.name ?? "Não informado"} />
          <Row label="Profissional" value={professional?.name ?? "Não informado"} />
          <Row label="Cliente" value={appointment.customerName} />
          <Row label="Telefone" value={formatPhone(appointment.customerPhone)} />
          {appointment.notes ? <Row label="Observação" value={appointment.notes} /> : null}
          {tenant.address ? <Row label="Endereço" value={tenant.address} /> : null}
          <div className="border-t-2 border-dashed border-creme/30 pt-4">
            <Row label="Valor" value={formatBRL(appointment.priceCents)} />
            {appointment.discountCents > 0 ? (
              <p className="mt-2 text-right font-semibold text-marca-clara">
                {clubName(tenant)}: economia de {formatBRL(appointment.discountCents)}
              </p>
            ) : null}
          </div>
        </dl>
      </div>

      {appointment.discountCents === 0 ? (
        <div className="mt-6">
          <Aviso tom="info">
            Ainda não é do clube? Os planos têm serviços inclusos e carteirinha no celular.{" "}
            <Link href={`${base}/clube`} className="font-semibold text-tinta underline">
              Ver planos
            </Link>
          </Aviso>
        </div>
      ) : null}

      <div className="mt-8 flex flex-wrap gap-3">
        <BotaoLink href={base}>Voltar ao início</BotaoLink>
        <BotaoLink href={`${base}/agendar`} variante="contorno">
          Agendar outro
        </BotaoLink>
      </div>

      <p className="mt-6 text-fumo">
        {tenant.whatsapp
          ? `Precisa remarcar? Fale com a barbearia pelo WhatsApp ${formatPhone(tenant.whatsapp)}.`
          : "Precisa remarcar? Fale com a barbearia."}
      </p>
    </Faixa>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-5">
      <dt className="text-nevoa">{label}</dt>
      <dd className="text-right font-semibold">{value}</dd>
    </div>
  );
}
