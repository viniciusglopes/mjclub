import type { Metadata } from "next";

import { Aviso, BotaoLink, Campo, Faixa, Titulo, classeBotao, classeCampo } from "@/components/site/ui";
import { clienteLogado } from "@/lib/cliente-logado";
import { getRepository } from "@/lib/db";
import { formatBRL, formatPhone } from "@/lib/format";
import { clubName, requireTenant, resolveTenant } from "@/lib/tenant";

import { subscribeToPlan } from "./actions";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ plano?: string; erro?: string; assinado?: string }>;
};

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const tenant = await resolveTenant((await params).slug);
  if (!tenant) return {};
  return {
    title: "Clube de benefícios",
    description: `Planos do ${clubName(tenant)}: serviços inclusos, prioridade no agendamento e benefícios em parceiros.`,
  };
}

export default async function ClubePage({ params, searchParams }: Props) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const tenant = await requireTenant(slug);
  const base = `/${tenant.slug}`;
  const club = clubName(tenant);

  const repo = getRepository(tenant.id);
  const [plans, partners] = await Promise.all([
    repo.listPlans(),
    repo.listPartners(),
  ]);

  const selected = plans.find((p) => p.id === sp.plano) ?? null;

  const cliente = selected ? await clienteLogado(tenant) : null;

  return (
    <>
      <Faixa className="bg-marca text-marca-sobre" miolo="py-12! sm:py-16!">
        <h1 className="titulo text-[clamp(2.6rem,8.5vw,4.8rem)]">{club}</h1>
        <p className="mt-4 max-w-xl text-xl leading-snug">
          Escolha um plano, ative e mostre a carteirinha no celular.
        </p>
      </Faixa>
      <div className="poste" aria-hidden />

      <Faixa miolo="py-12! sm:py-16!">
        {sp.assinado ? (
          <div className="mb-8">
            <Aviso tom="ok">
              Assinatura ativa! Na {tenant.name}, a equipe encontra você pelo celular na hora de agendar.
            </Aviso>
          </div>
        ) : null}
        {sp.erro ? (
          <div className="mb-8">
            <Aviso tom="erro">{sp.erro}</Aviso>
          </div>
        ) : null}

        {plans.length === 0 ? (
          <p className="text-lg text-fumo">Esta barbearia ainda não publicou os planos do clube.</p>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => (
              <li
                key={plan.id}
                className={`flex flex-col rounded-3xl p-6 sm:p-7 ${
                  plan.highlight ? "no-escuro bg-tinta text-creme" : "border-2 border-areia bg-papel"
                }`}
              >
                {plan.highlight ? (
                  <p className="mb-3 self-start rounded-full bg-marca px-3 py-1 text-sm font-bold text-marca-sobre">
                    Mais escolhido
                  </p>
                ) : null}
                <h2 className="text-xl font-bold">{plan.name}</h2>
                <p className={`mt-1 leading-snug ${plan.highlight ? "text-nevoa" : "text-fumo"}`}>
                  {plan.description}
                </p>
                <p className="mt-5">
                  <span className={`titulo text-[2.6rem] ${plan.highlight ? "text-marca-clara" : ""}`}>
                    {formatBRL(plan.priceCents)}
                  </span>
                  <span className="ml-1.5">por mês</span>
                </p>
                <ul className="mb-7 mt-5 flex-1 space-y-2">
                  {plan.benefits.map((b) => (
                    <li key={b} className="flex gap-2.5 leading-snug">
                      <span
                        aria-hidden
                        className={`font-bold ${plan.highlight ? "text-marca-clara" : "text-marca-texto"}`}
                      >
                        ✓
                      </span>
                      {b}
                    </li>
                  ))}
                </ul>
                <BotaoLink
                  href={`${base}/clube?plano=${plan.id}#assinar`}
                  variante={plan.highlight ? "marca" : "contorno"}
                >
                  Assinar {plan.name}
                </BotaoLink>
              </li>
            ))}
          </ul>
        )}
      </Faixa>

      {selected ? (
        <Faixa
          id="assinar"
          className="bg-marca text-marca-sobre"
          miolo="grid gap-10 py-12! sm:py-16! lg:grid-cols-2"
        >
          <div>
            <Titulo>Assinar o {selected.name}</Titulo>
            <p className="mt-4 text-xl">{formatBRL(selected.priceCents)} por mês</p>
            <p className="mt-4 max-w-md text-lg leading-snug">
              Nenhuma cobrança é feita neste site. A carteirinha fica ativa na hora.
            </p>
          </div>
          <form action={subscribeToPlan} className="space-y-5">
            <input type="hidden" name="slug" value={tenant.slug} />
            <input type="hidden" name="planId" value={selected.id} />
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
            <Campo rotulo="Celular com DDD" dica="É por ele que reconhecemos você na hora de agendar.">
              <input
                name="phone"
                type="tel"
                required
                autoComplete="tel"
                defaultValue={cliente?.phone ? formatPhone(cliente.phone) : undefined}
                className={classeCampo}
                placeholder="(11) 90000-0000"
              />
            </Campo>
            <button type="submit" className={classeBotao("tinta", "w-full text-lg")}>
              Ativar minha carteirinha
            </button>
          </form>
        </Faixa>
      ) : null}

      <Faixa className="no-escuro bg-tinta text-creme" miolo="py-12! sm:py-16!">
        <Titulo>Onde a carteirinha vale</Titulo>
        {partners.length === 0 ? (
          <p className="mt-4 max-w-xl text-lg leading-snug text-nevoa">
            Os primeiros parceiros estão sendo fechados. Quando entrarem, aparecem aqui e no app.
          </p>
        ) : (
          <ul className="mt-8 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
            {partners.map((partner) => (
              <li key={partner.id} className="border-t border-creme/20 py-5">
                <p className="text-marca-clara">{partner.category}</p>
                <p className="text-xl font-bold">{partner.name}</p>
                <p className="mt-1 text-nevoa">{partner.description}</p>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-8">
          <BotaoLink href={`${base}/clube/parceiros`} variante="contorno">
            {partners.length > 0 ? "Ver todos os benefícios" : "Como funcionam os benefícios"}
          </BotaoLink>
        </div>
      </Faixa>
    </>
  );
}
