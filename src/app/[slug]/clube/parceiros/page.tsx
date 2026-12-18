import type { Metadata } from "next";

import { BotaoLink, Faixa, Titulo } from "@/components/site/ui";
import { getRepository } from "@/lib/db";
import { formatPhone } from "@/lib/format";
import { clubName, isLegacyTenant, requireTenant, resolveTenant } from "@/lib/tenant";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tenant = await resolveTenant((await params).slug);
  if (!tenant) return {};
  return {
    title: "Rede de parceiros",
    description: `Benefícios do ${clubName(tenant)} em empresas parceiras do MJCLUB.`,
  };
}

export default async function ParceirosPage({ params }: Props) {
  const tenant = await requireTenant((await params).slug);
  const repo = getRepository(tenant.id);
  const [partners, offers] = await Promise.all([repo.listPartners(), repo.listOffers()]);

  return (
    <>
      <Faixa className="bg-marca text-marca-sobre" miolo="py-12! sm:py-16!">
        <h1 className="titulo max-w-3xl text-[clamp(2.6rem,8.5vw,4.8rem)]">Benefícios fora da cadeira</h1>
        <p className="mt-4 max-w-xl text-xl leading-snug">
          Quem é do {clubName(tenant)} mostra o código do app no balcão do parceiro e usa o benefício.
        </p>
      </Faixa>
      <div className="poste" aria-hidden />

      <Faixa miolo="py-12! sm:py-16!">
        {partners.length === 0 ? (
          <div className="grid items-center gap-10 md:grid-cols-[1.2fr_0.8fr]">
            <div>
              <Titulo>Os primeiros parceiros estão chegando</Titulo>
              <p className="mt-5 max-w-lg text-lg leading-snug text-fumo">
                Quando uma empresa entrar no clube, o benefício aparece aqui com a regra e o limite de
                uso. Enquanto isso, garanta o seu plano.
              </p>
              <BotaoLink href={`/${tenant.slug}/clube`} className="mt-7">
                Ver os planos
              </BotaoLink>
            </div>
            {isLegacyTenant(tenant) ? (
              // eslint-disable-next-line @next/next/no-img-element -- o colete é da MJ: só na página dela
              <img
              src="/site/mascote-520.webp"
              alt=""
              width={520}
              height={527}
              className="hidden w-full max-w-sm justify-self-center md:block"
            />
            ) : null}
          </div>
        ) : (
          <ul className="grid gap-6 lg:grid-cols-2">
            {partners.map((partner) => (
              <li key={partner.id} className="no-escuro rounded-3xl bg-tinta p-6 text-creme sm:p-8">
                <p className="text-marca-clara">{partner.category}</p>
                <h2 className="titulo mt-1 text-3xl">{partner.name}</h2>
                <p className="mt-2 text-nevoa">{partner.description}</p>
                {partner.address || partner.phone ? (
                  <p className="mt-2 text-nevoa">
                    {[partner.address, partner.phone && formatPhone(partner.phone)].filter(Boolean).join(", ")}
                  </p>
                ) : null}
                <ul className="mt-5">
                  {offers
                    .filter((o) => o.partnerId === partner.id)
                    .map((offer) => (
                      <li key={offer.id} className="border-t-2 border-dashed border-creme/30 pt-4">
                        <p className="inline-block rounded-full bg-marca px-3 py-1 font-bold text-marca-sobre">
                          {offer.discountLabel}
                        </p>
                        <p className="mt-2 text-xl font-bold">{offer.title}</p>
                        <p className="mt-1 leading-snug text-nevoa">{offer.description}</p>
                        {offer.rules ? <p className="mt-2 text-sm text-nevoa">{offer.rules}</p> : null}
                      </li>
                    ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </Faixa>

      <Faixa className="no-escuro bg-tinta text-creme" miolo="py-12! sm:py-16!">
        <Titulo>Tem um negócio? Ofereça um benefício.</Titulo>
        <p className="mt-4 max-w-xl text-lg leading-snug text-nevoa">
          Sua empresa aparece para os clientes das barbearias do MJClub e você valida cada uso no
          seu painel.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <BotaoLink href="/#parceiro" variante="marca">
            Quero ser parceiro
          </BotaoLink>
          {isLegacyTenant(tenant) ? (
            <BotaoLink href="/parceiro" prefetch={false} variante="contorno">
              Já sou parceiro
            </BotaoLink>
          ) : null}
        </div>
      </Faixa>
    </>
  );
}
