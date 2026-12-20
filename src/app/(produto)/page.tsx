import Link from "next/link";

import { classeSite } from "@/app/fontes";
import { CenaAbertura } from "@/components/site/cena-abertura";
import { FolhaMenu } from "@/components/site/folha-menu";
import { MonteBeneficio } from "@/components/site/monte-beneficio";
import { Simulador } from "@/components/site/simulador";
import { TelasApp } from "@/components/site/telas-app";
import { BotaoLink, Faixa, Marca, Titulo, classeBotao } from "@/components/site/ui";
import { getPlatform, getRepository } from "@/lib/db";
import { formatBRL, onlyDigits } from "@/lib/format";
import { PAINEL_NO_AR, PLANOS_APP, PRECO_POR_USUARIO } from "@/lib/planos-app";
import { slugValido } from "@/lib/slugs";

import { LeadForm } from "./lead-form";

/** A vitrine lê as barbearias do banco: sem cache de build, sempre atual. */
export const dynamic = "force-dynamic";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Os dois primeiros itens do plano, em uma linha. */
const resumo = ([a, b]: string[]) =>
  [a, b && b.charAt(0).toLowerCase() + b.slice(1)].filter(Boolean).join(", ");

const MENU = [
  { href: "#app", nome: "O app" },
  { href: "#parceiro", nome: "Seja parceiro" },
  { href: "#barbearias", nome: "Para barbearias" },
  { href: "#planos", nome: "Planos" },
  { href: "#duvidas", nome: "Dúvidas" },
];

const CAMINHO = [
  {
    titulo: "A barbearia coloca você no clube",
    texto: "Basta seu nome e o telefone ou CPF. Você não cria senha.",
  },
  {
    titulo: "A carteirinha abre no celular",
    texto: "Com seu código de membro, seu plano e os benefícios que você pode usar.",
  },
  {
    titulo: "O parceiro confere e o benefício vale",
    texto: "Você mostra o código no balcão. Sem cupom de papel e sem print antigo.",
  },
];

const GANHOS = [
  {
    titulo: "Gente nova no seu balcão",
    texto: "Seu benefício entra no app que clientes e equipes das barbearias usam.",
  },
  {
    titulo: "A regra é sua",
    texto: "Você decide o desconto, a validade e quantas vezes cada pessoa pode usar.",
  },
  {
    titulo: "Cada uso confirmado por você",
    texto: "O cliente mostra um código, você valida no seu painel e o uso fica registrado.",
  },
];

const GESTAO = [
  { titulo: "Agenda online", texto: "O cliente marca sozinho e só vê horário livre.", painel: false },
  { titulo: "Equipe e horários", texto: "Serviços, escala e folga de cada barbeiro.", painel: false },
  { titulo: "Página própria", texto: "Serviços, equipe e planos em mjclub.com.br/nome.", painel: false },
  { titulo: "Vendas no balcão", texto: "Pomada, óleo e shampoo junto com o atendimento.", painel: true },
  { titulo: "Clientes", texto: "Nome, telefone e histórico sem caderno.", painel: true },
  { titulo: "Clube incluso", texto: "Benefícios para os clientes e para a equipe.", painel: false },
].filter((g) => PAINEL_NO_AR || !g.painel);

const DUVIDAS = [
  {
    p: "O app está na loja do celular?",
    r: "Não precisa. O MJClub abre direto no navegador do celular, pelo endereço da sua barbearia. Se quiser, salve na tela inicial.",
  },
  {
    p: "Sou cliente. Quem cobra de mim?",
    r: "A mensalidade do MJClub é da barbearia, por pessoa da equipe. Se a sua barbearia vende plano de assinatura, o preço e as regras são dela e ficam na página dela.",
  },
  {
    p: "Já dá para usar benefícios?",
    r: "Os primeiros parceiros estão sendo fechados. Assim que entrarem, aparecem no app e na página das barbearias.",
  },
  {
    p: "O clube é cobrado à parte da barbearia?",
    r: `Não. Ele já vem nos ${brl(PRECO_POR_USUARIO)} por usuário ativo.`,
  },
  {
    p: "O que é um usuário ativo?",
    r: "Quem da equipe tem login: dono, barbeiro ou recepção. Os clientes não entram na conta.",
  },
  {
    p: "Como fica o endereço da minha barbearia?",
    r: "Você escolhe um nome curto e a página fica em mjclub.com.br/nome-da-sua-barbearia.",
  },
];

/** Banco parado demora a falhar (o cliente tenta de novo): ninguém espera por isso. */
function comLimite<T>(tarefa: Promise<T>, ms: number): Promise<T> {
  let relogio: ReturnType<typeof setTimeout>;
  const limite = new Promise<never>((_, falhar) => {
    relogio = setTimeout(() => falhar(new Error(`sem resposta em ${ms} ms`)), ms);
  });
  return Promise.race([tarefa, limite]).finally(() => clearTimeout(relogio));
}

async function lerVitrine() {
  // Slug reservado daria 404 em `/[slug]`: não entra na vitrine.
  const barbearias = (await getPlatform().listTenants()).filter((t) => slugValido(t.slug));
  const vitrine = await Promise.all(
    barbearias.slice(0, 6).map(async (b) => ({ ...b, planos: await getRepository(b.id).listPlans() })),
  );
  return { barbearias, vitrine };
}

export default async function ProdutoPage() {
  // Banco fora do ar não derruba a página do produto: ela só perde a vitrine.
  const { barbearias, vitrine } = await comLimite(lerVitrine(), 2500).catch((erro) => {
    console.error("[site] vitrine indisponível:", erro);
    return { barbearias: [], vitrine: [] } as Awaited<ReturnType<typeof lerVitrine>>;
  });
  const exemplo = vitrine.find((b) => b.planos.length > 0) ?? null;
  const visita = barbearias[0] ?? null;
  const whatsapp = onlyDigits(process.env.MJCLUB_WHATSAPP_PARCEIROS ?? "");

  return (
    <div className={classeSite}>
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-tinta focus:px-5 focus:py-3 focus:text-creme"
      >
        Ir para o conteúdo
      </a>
      <Cabecalho />

      <main id="conteudo">
        {/* ------------------------------------------------------- abertura */}
        <section className="relative isolate overflow-hidden bg-ouro">
          <div aria-hidden className="raios absolute inset-0 -z-10 [--rx:50%] [--ry:46%] lg:[--rx:72%] lg:[--ry:50%]" />
          <div className="mx-auto grid w-full max-w-7xl px-5 pb-12 pt-7 sm:px-8 lg:min-h-[min(44rem,calc(100svh-8rem))] lg:grid-cols-[0.82fr_1fr] lg:grid-rows-[1fr_auto_auto_1fr] lg:gap-x-6 lg:py-4">
            <h1 className="titulo text-[clamp(2.45rem,10.6vw,3.6rem)] lg:row-start-2 lg:text-[clamp(3.4rem,5.1vw,4.9rem)]">
              O clube de benefícios da sua barbearia, no celular
            </h1>
            <div className="-mx-3 mt-3 h-[min(88vw,27rem)] lg:col-start-2 lg:row-span-4 lg:row-start-1 lg:mx-0 lg:-mr-10 lg:mt-0 lg:h-auto lg:min-h-[38rem]">
              <CenaAbertura />
            </div>
            <div className="mt-5 lg:row-start-3 lg:mt-6">
              <p className="max-w-lg text-lg leading-snug sm:text-xl">
                O app do MJClub junta carteirinha digital, horário marcado e vantagens em empresas
                parceiras. Abre no navegador, sem baixar nada.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <a href="#parceiro" className={classeBotao("tinta")}>
                  Quero ser parceiro
                </a>
                <a href="#app" className={classeBotao("contorno")}>
                  Ver o app por dentro
                </a>
              </div>
            </div>
          </div>
        </section>
        <div className="poste" aria-hidden />

        {/* ------------------------------------------------- como funciona */}
        <Faixa id="como-funciona">
          <Titulo>Do convite ao desconto, em três passos</Titulo>
          <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
            {CAMINHO.map((c, i) => (
              <li key={c.titulo} className="flex gap-5 md:block">
                <span
                  aria-hidden
                  className="titulo grid size-16 shrink-0 place-items-center rounded-full bg-tinta text-3xl text-ouro md:size-20 md:text-4xl"
                >
                  {i + 1}
                </span>
                <div>
                  <h3 className="titulo text-[1.65rem] leading-tight md:mt-6">{c.titulo}</h3>
                  <p className="mt-3 text-lg leading-snug text-fumo">{c.texto}</p>
                </div>
              </li>
            ))}
          </ol>
        </Faixa>

        {/* ---------------------------------------------------------- o app */}
        <Faixa id="app" className="no-escuro bg-tinta text-creme">
          <TelasApp>
            <Titulo>O clube é o app. Veja por dentro.</Titulo>
            <p className="mb-9 mt-5 max-w-xl text-lg leading-snug text-nevoa">
              Quem corta o cabelo em uma barbearia do clube leva tudo isto no celular.
            </p>
          </TelasApp>
        </Faixa>

        {/* -------------------------------------------------- seja parceiro */}
        <Faixa id="parceiro" className="bg-ouro">
          <Titulo>Sua empresa no celular de quem frequenta a barbearia</Titulo>
          <ul className="mt-10 grid gap-8 md:grid-cols-3">
            {GANHOS.map((g) => (
              <li key={g.titulo} className="border-t-4 border-tinta pt-5">
                <h3 className="titulo text-[1.65rem] leading-tight">{g.titulo}</h3>
                <p className="mt-3 text-lg leading-snug">{g.texto}</p>
              </li>
            ))}
          </ul>
          <div className="mt-16 sm:mt-20">
            <h3 className="titulo text-[clamp(1.9rem,5vw,2.8rem)]">Monte o seu benefício</h3>
            <p className="mb-8 mt-3 max-w-xl text-lg leading-snug">
              Escreva a sua ideia e mande para a gente. Combinadas as regras, o MJClub cadastra a
              empresa e o benefício entra no app.
            </p>
            <MonteBeneficio whatsapp={whatsapp.length >= 12 ? whatsapp : null} />
          </div>
        </Faixa>

        {/* ------------------------------------------------ para barbearias */}
        <Faixa id="barbearias">
          <div className="grid items-center gap-x-14 gap-y-12 lg:grid-cols-2">
            <div>
              <Titulo>O clube já vem com a gestão da barbearia</Titulo>
              <p className="mt-5 max-w-lg text-lg leading-snug text-fumo">
                Organize a casa e dê ao cliente um motivo a mais para voltar.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <a href="#cadastro" className={classeBotao("tinta")}>
                  Cadastrar minha barbearia
                </a>
                {visita ? (
                  <BotaoLink href={`/${visita.slug}`} variante="contorno">
                    Ver a página da {visita.name}
                  </BotaoLink>
                ) : null}
              </div>
            </div>
            {PAINEL_NO_AR ? (
              <figure className="min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element -- arquivo já no tamanho certo */}
                <img
                  src="/site/painel-agenda.webp"
                  alt="Painel da barbearia com a agenda do dia: horário, cliente, serviço e barbeiro"
                  width={820}
                  height={430}
                  loading="lazy"
                  className="painel-inclinado w-full rounded-2xl border-4 border-tinta"
                />
                <figcaption className="mt-8 text-center text-sm text-fumo">
                  Painel real, com dados de exemplo.
                </figcaption>
              </figure>
            ) : null}
          </div>
          <ul className="mt-16 grid gap-x-12 sm:grid-cols-2 lg:grid-cols-3">
            {GESTAO.map((g) => (
              <li key={g.titulo} className="border-t-2 border-areia py-6">
                <h3 className="text-xl font-bold">{g.titulo}</h3>
                <p className="mt-1.5 text-lg leading-snug text-fumo">{g.texto}</p>
              </li>
            ))}
          </ul>
        </Faixa>

        {/* --------------------------------------------------------- planos */}
        <Faixa id="planos" className="no-escuro bg-tinta text-creme">
          {PLANOS_APP.length > 0 ? (
            <div className="mb-20">
              <Titulo>Planos para usar o app</Titulo>
              <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {PLANOS_APP.map((p) => (
                  <li
                    key={p.nome}
                    className={`rounded-3xl p-7 ${p.destaque ? "bg-ouro text-tinta" : "bg-carvao"}`}
                  >
                    <h3 className="text-xl font-bold">{p.nome}</h3>
                    <p className="titulo mt-3 text-5xl">{formatBRL(p.precoCents)}</p>
                    <p className="mt-1">por {p.periodo}</p>
                    <ul className="mt-6 list-disc space-y-2 pl-5">
                      {p.itens.map((i) => (
                        <li key={i}>{i}</li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="grid items-center gap-x-14 gap-y-12 lg:grid-cols-2">
            <div>
              <Titulo>Um preço só: {brl(PRECO_POR_USUARIO)} por mês, por pessoa da equipe</Titulo>
              <p className="mt-6 max-w-lg text-lg leading-snug text-nevoa">
                Conta quem tem login: dono, barbeiro e recepção. Cliente não conta. Sistema, página
                da barbearia e clube de benefícios já estão no valor.
              </p>
              <a href="#cadastro" className={classeBotao("ouro", "mt-8")}>
                Cadastrar minha barbearia
              </a>
            </div>
            <Simulador precoPorUsuario={PRECO_POR_USUARIO} />
          </div>

          {exemplo ? (
            <div className="mt-20 border-t border-creme/20 pt-14">
              <h3 className="titulo max-w-2xl text-[clamp(1.9rem,5vw,2.8rem)]">
                Para o cliente, quem faz o plano é a barbearia
              </h3>
              <p className="mt-4 max-w-2xl text-lg leading-snug text-nevoa">
                Cada barbearia pode vender assinaturas na própria página. Estas são da{" "}
                {exemplo.name}, com preços e regras dela.
              </p>
              <ul className="mt-8 grid gap-x-14 lg:grid-cols-2">
                {exemplo.planos.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/${exemplo.slug}/clube?plano=${p.id}#assinar`}
                      className="group flex items-baseline justify-between gap-5 border-b border-creme/20 py-5 hover:text-ouro"
                    >
                      <span className="min-w-0">
                        <span className="block text-xl font-bold">{p.name}</span>
                        <span className="mt-1 block text-nevoa">{resumo(p.benefits)}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="titulo block text-2xl text-ouro">{formatBRL(p.priceCents)}</span>
                        <span className="text-sm text-nevoa">por mês</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </Faixa>

        {/* -------------------------------------------------------- dúvidas */}
        <Faixa id="duvidas" miolo="grid gap-10 lg:grid-cols-[0.7fr_1.3fr]">
          <Titulo>Perguntas de balcão</Titulo>
          <div className="border-t-2 border-tinta">
            {DUVIDAS.map((d) => (
              <details key={d.p} className="group border-b-2 border-areia">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-5 py-5 text-xl font-bold [&::-webkit-details-marker]:hidden">
                  {d.p}
                  <span aria-hidden className="titulo text-3xl leading-none group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="max-w-2xl pb-6 text-lg leading-snug text-fumo">{d.r}</p>
              </details>
            ))}
          </div>
        </Faixa>

        {/* ------------------------------------------------------- cadastro */}
        <section id="cadastro" className="scroll-mt-16 overflow-hidden bg-ouro">
          <div className="mx-auto grid w-full max-w-6xl gap-x-14 px-5 pt-16 sm:px-8 sm:pt-24 lg:grid-cols-[0.85fr_1.15fr]">
            <div className="flex flex-col">
              <Titulo>Puxe uma cadeira. Traga a sua barbearia.</Titulo>
              <p className="mt-5 max-w-md text-lg leading-snug">
                Deixe seus dados e a gente chama você no WhatsApp para colocar a barbearia no MJClub.
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element -- arquivo já no tamanho certo */}
              <img
                src="/site/mascote-520.webp"
                alt=""
                width={520}
                height={527}
                loading="lazy"
                className="mt-auto hidden w-[26rem] max-w-none translate-y-8 pt-8 lg:block"
              />
            </div>
            <div className="relative mt-9 pb-16 sm:pb-24 lg:mt-0">
              <LeadForm />
            </div>
          </div>
        </section>
      </main>

      <footer className="no-escuro relative bg-tinta text-creme">
        <div className="poste" aria-hidden />
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 py-12 sm:px-8 md:flex-row md:items-end md:justify-between">
          <div>
            <Marca />
            <p className="mt-3 text-nevoa">Gestão para barbearias com clube de benefícios.</p>
          </div>
          <nav aria-label="Rodapé" className="flex flex-wrap gap-x-6 gap-y-1">
            {MENU.map((m) => (
              <a key={m.href} href={m.href} className="py-2 hover:text-ouro">
                {m.nome}
              </a>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}

function Cabecalho() {
  return (
    <header className="sticky top-0 z-30 bg-ouro text-tinta">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link href="/" aria-label="MJClub, início">
          <Marca />
        </Link>
        <nav aria-label="Principal" className="hidden gap-7 font-medium lg:flex">
          {MENU.map((m) => (
            <a key={m.href} href={m.href} className="py-2 underline-offset-8 hover:underline">
              {m.nome}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Entrada única de cliente e equipe. Sem prefetch: é área com senha. */}
          <Link
            href="/entrar"
            prefetch={false}
            className="rounded-full px-3 py-2.5 font-semibold underline-offset-8 hover:underline sm:px-4"
          >
            Entrar
          </Link>
          <a
            href="#cadastro"
            className="hidden rounded-full bg-tinta px-5 py-2.5 font-semibold text-creme hover:bg-carvao lg:block"
          >
            Cadastrar barbearia
          </a>
          <MenuCelular />
        </div>
      </div>
    </header>
  );
}

/** Menu do celular sem JavaScript: popover nativo, fecha ao tocar fora. */
function MenuCelular() {
  return (
    <div className="lg:hidden">
      <button
        type="button"
        popoverTarget="menu-celular"
        className="rounded-full border-2 border-tinta px-5 py-2 font-semibold"
      >
        Menu
      </button>
      <FolhaMenu itens={[...MENU, { href: "#cadastro", nome: "Cadastrar barbearia" }]} />
    </div>
  );
}
