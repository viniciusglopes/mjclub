import Link from "next/link";

import { Selo } from "@/components/site/topo-barbearia";
import { BotaoLink, Faixa, Titulo } from "@/components/site/ui";
import { getPlatform, getRepository } from "@/lib/db";
import { formatBRL, formatPhone, onlyDigits } from "@/lib/format";
import { priceFor } from "@/lib/pricing";
import { clubName, isLegacyTenant, requireTenant } from "@/lib/tenant";

export default async function BarbeariaHomePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tenant = await requireTenant(slug);
  const base = `/${tenant.slug}`;

  const repo = getRepository(tenant.id);
  const [services, staff, plans, partners, photos] = await Promise.all([
    repo.listServices(),
    repo.listStaff(),
    repo.listPlans(),
    repo.listPartners(),
    getPlatform().listTenantPhotos(tenant.id),
  ]);

  // O plano em destaque é a régua da vitrine: mostramos "de/por" com ele.
  const featured = plans.find((p) => p.highlight) ?? plans[0] ?? null;
  const whatsapp = tenant.whatsapp ? onlyDigits(tenant.whatsapp) : "";
  // O mascote veste o colete da MJ Barbearia: só aparece na página dela.
  const mascote = isLegacyTenant(tenant);

  return (
    <>
      <section className="relative isolate overflow-hidden bg-marca text-marca-sobre">
        <div aria-hidden className="raios absolute inset-0 -z-10 [--rx:50%] [--ry:80%] md:[--rx:76%] md:[--ry:56%]" />
        <div className="mx-auto grid w-full max-w-6xl gap-x-8 px-5 pt-12 sm:px-8 md:min-h-[33rem] md:grid-cols-[1.1fr_0.9fr] md:pt-0">
          <div className="self-center md:py-14">
            <h1 className="titulo text-[clamp(3.2rem,11vw,6rem)]">{tenant.name}</h1>
            {tenant.tagline ? (
              <p className="mt-5 max-w-md text-xl leading-snug">{tenant.tagline}</p>
            ) : null}
            <div className="mt-8 flex flex-wrap gap-3">
              <BotaoLink href={`${base}/agendar`}>Agendar horário</BotaoLink>
              {plans.length > 0 ? (
                <BotaoLink href={`${base}/clube`} variante="contorno">
                  Conhecer o clube
                </BotaoLink>
              ) : null}
            </div>
            {whatsapp || tenant.address ? (
              <p className="mt-7 flex flex-wrap gap-x-5 gap-y-2">
                {whatsapp ? (
                  <a
                    href={`https://wa.me/55${whatsapp}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold underline underline-offset-4"
                  >
                    WhatsApp {formatPhone(whatsapp)}
                  </a>
                ) : null}
                {tenant.address ? <span>{tenant.address}</span> : null}
              </p>
            ) : null}
          </div>
          {mascote ? (
            // eslint-disable-next-line @next/next/no-img-element -- arquivo já no tamanho certo
            <img
              src="/site/mascote-1000.webp"
              alt="Mascote da MJ Barbearia: barbeiro de boina e bigode com navalha e tesoura"
              width={1000}
              height={1014}
              fetchPriority="high"
              className="-mb-3 mt-8 w-[min(84vw,24rem)] justify-self-center md:mt-0 md:w-full md:max-w-[29rem] md:self-end"
            />
          ) : (
            <Selo tenant={tenant} className="my-12 size-56 self-center justify-self-center bg-tinta! text-7xl text-marca-clara! md:size-80 md:text-9xl" />
          )}
        </div>
      </section>
      <div className="poste" aria-hidden />

      {photos.length ? (
        <section aria-label="Fotos da barbearia" className="bg-tinta">
          <div className="mx-auto flex max-w-6xl gap-3 overflow-x-auto px-5 py-8 sm:px-8">
            {photos.map((url) => (
              // eslint-disable-next-line @next/next/no-img-element -- bucket varia por ambiente
              <img
                key={url}
                src={url}
                alt={`Foto da ${tenant.name}`}
                loading="lazy"
                className="h-60 w-80 shrink-0 rounded-2xl object-cover"
              />
            ))}
          </div>
        </section>
      ) : null}

      {/* -------------------------------------------------- tabela de preços */}
      <Faixa miolo="grid gap-10 lg:grid-cols-[0.6fr_1.4fr]">
        <div>
          <Titulo>Tabela da casa</Titulo>
          <p className="mt-4 max-w-sm text-lg leading-snug text-fumo">
            Toque em um serviço para escolher o profissional e o horário.
          </p>
        </div>
        {services.length === 0 ? (
          <p className="self-center text-lg text-fumo">
            Os serviços desta barbearia ainda estão sendo cadastrados.
          </p>
        ) : (
          <ul className="no-escuro rounded-3xl border-4 border-marca bg-tinta px-5 py-3 text-creme outline-4 outline-tinta sm:px-9 sm:py-5">
            {services.map((s) => {
              const { fullCents, finalCents } = priceFor(s, featured);
              return (
                <li key={s.id} className="border-b border-creme/15 last:border-0">
                  <Link href={`${base}/agendar?servico=${s.id}`} className="group block py-4">
                    <span className="flex items-baseline gap-3">
                      <span className="titulo text-xl group-hover:text-marca-clara sm:text-2xl">{s.name}</span>
                      <span aria-hidden className="min-w-4 flex-1 border-b-2 border-dotted border-creme/30" />
                      <span className="titulo shrink-0 text-xl text-marca-clara sm:text-2xl">
                        {formatBRL(fullCents)}
                      </span>
                    </span>
                    <span className="mt-1 flex flex-wrap justify-between gap-x-5 text-nevoa">
                      <span>
                        {s.description ? `${s.description} ` : ""}
                        <span className="whitespace-nowrap">{s.durationMin} min</span>
                      </span>
                      {finalCents < fullCents ? (
                        <span className="text-marca-clara">
                          {formatBRL(finalCents)} no {featured?.name}
                        </span>
                      ) : null}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Faixa>

      {staff.length > 0 ? (
        <Faixa miolo="pt-0! sm:pt-0!">
          <Titulo>Quem atende</Titulo>
          <ul className="mt-9 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {staff.map((p) => (
              <li key={p.id} className="flex items-start gap-5">
                <span
                  aria-hidden
                  className="titulo grid size-18 shrink-0 place-items-center rounded-full bg-marca text-3xl text-marca-sobre"
                >
                  {(p.nickname ?? p.name).charAt(0)}
                </span>
                <div className="min-w-0">
                  <h3 className="text-xl font-bold">{p.name}</h3>
                  {p.bio ? <p className="mt-1 text-lg leading-snug text-fumo">{p.bio}</p> : null}
                </div>
              </li>
            ))}
          </ul>
        </Faixa>
      ) : null}

      {/* ------------------------------------------------------------ clube */}
      <Faixa className="no-escuro bg-tinta text-creme">
        <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <Titulo>{clubName(tenant)}</Titulo>
            <p className="mt-5 max-w-md text-lg leading-snug text-nevoa">
              {plans.length > 0
                ? `Planos a partir de ${formatBRL(Math.min(...plans.map((p) => p.priceCents)))} por mês, com serviços inclusos e carteirinha no celular.`
                : "A carteirinha do clube abre no celular, sem baixar nada."}
            </p>
            <p className="mt-4 max-w-md text-lg leading-snug text-nevoa">
              {partners.length > 0
                ? `E mais: benefícios em ${partners.length} ${partners.length === 1 ? "empresa parceira" : "empresas parceiras"}.`
                : "Os benefícios em empresas parceiras estão chegando."}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {plans.length > 0 ? (
                <BotaoLink href={`${base}/clube`} variante="marca">
                  Ver os planos
                </BotaoLink>
              ) : null}
              <BotaoLink href={`${base}/clube/parceiros`} variante="contorno">
                Ver benefícios
              </BotaoLink>
            </div>
          </div>
          {plans.length > 0 ? (
            <ul className="border-t border-creme/20">
              {plans.map((plan) => (
                <li key={plan.id}>
                  <Link
                    href={`${base}/clube?plano=${plan.id}#assinar`}
                    className="flex items-baseline justify-between gap-5 border-b border-creme/20 py-5 hover:text-marca-clara"
                  >
                    <span className="min-w-0">
                      <span className="mr-3 text-xl font-bold">{plan.name}</span>
                      {plan.highlight ? (
                        <span className="inline-block rounded-full bg-marca px-3 py-0.5 text-sm font-bold text-marca-sobre">
                          Mais escolhido
                        </span>
                      ) : null}
                      <span className="mt-1 block text-nevoa">{plan.description}</span>
                    </span>
                    <span className="titulo shrink-0 text-2xl text-marca-clara">{formatBRL(plan.priceCents)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </Faixa>
    </>
  );
}
