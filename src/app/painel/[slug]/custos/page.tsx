import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { Alert, Badge, Card, EmptyState, inputClass } from "@/components/ui";
import { todayInSP } from "@/lib/availability";
import { formatDateLabel, formatTime } from "@/lib/format";
import {
  CATEGORIAS,
  diaNoMes,
  dinheiro,
  faixaDoMes,
  fixasPendentes,
  formaLabel,
  FORMAS,
  isMes,
  mudarMes,
  nomeDoMes,
  normalizar,
  percentToInput,
  porcento,
  porServico,
  resumir,
  type Regras,
  type Resumo,
} from "@/lib/painel/custos";
import type { CompletedRow, CustomerRow, ExpenseRow, MembershipPaymentRow, RecurringRow, StaffRow } from "@/lib/painel/repo";
import { canManage, centsToInput } from "@/lib/painel/rules";
import { requirePanel } from "@/lib/painel/session";

import {
  cancelExpense,
  cancelMembershipPayment,
  payRecurring,
  receiveMembership,
  saveExpense,
  saveFinanceRules,
  saveRecurring,
} from "../../actions";
import { addButton, Chips, PageHead, rowButton, rowList } from "../../_ui/bits";
import { ActionButton, ActionForm, FormField, Modal, TextField } from "../../_ui/form";

const PARTES = [
  { id: "cliente", label: "Custo por cliente" },
  { id: "despesas", label: "Despesas" },
  { id: "mensalidades", label: "Mensalidades" },
  { id: "ajustes", label: "Ajustes" },
] as const;

const dataCurta = (iso: string) => iso.slice(0, 10).split("-").reverse().slice(0, 2).join("/");
const diaDe = (startsAt: string) => new Date(startsAt).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
const apelido = (s: StaffRow) => s.nickname ?? s.name;

export default async function CustosPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ mes?: string; parte?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const { repo, role, tenant } = await requirePanel(slug);
  if (!canManage(role)) redirect(`/painel/${tenant.slug}`);

  const base = `/painel/${tenant.slug}/custos`;
  const hoje = todayInSP();
  const mesAtual = hoje.slice(0, 7);
  const mes = isMes(sp.mes) && sp.mes < mesAtual ? sp.mes : mesAtual;
  const parte = PARTES.find((p) => p.id === sp.parte)?.id ?? "cliente";
  const href = (m: string, p: string) => {
    const q = new URLSearchParams();
    if (m !== mesAtual) q.set("mes", m);
    if (p !== "cliente") q.set("parte", p);
    const s = q.toString();
    return s ? `${base}?${s}` : base;
  };
  /** Data já preenchida nos formulários: hoje, ou o último dia do mês que está na tela. */
  const dataPadrao = mes === mesAtual ? hoje : diaNoMes(mes, 31);

  return (
    <>
      <PageHead title="Custos" />

      {parte === "ajustes" ? null : (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Link href={href(mudarMes(mes, -1), parte)} aria-label="Mês anterior" className="rounded-lg border border-line px-3 py-1.5 text-sm hover:border-gold">
            ‹
          </Link>
          <span className="min-w-36 text-center text-sm font-semibold">{nomeDoMes(mes)}</span>
          {mes < mesAtual ? (
            <>
              <Link href={href(mudarMes(mes, 1), parte)} aria-label="Próximo mês" className="rounded-lg border border-line px-3 py-1.5 text-sm hover:border-gold">
                ›
              </Link>
              <Link href={href(mesAtual, parte)} className="px-2 text-sm text-gold-soft underline underline-offset-2">
                Mês atual
              </Link>
            </>
          ) : null}
        </div>
      )}

      <div className="mb-5">
        <Chips items={PARTES.map((p) => ({ href: href(mes, p.id), label: p.label, active: p.id === parte }))} />
      </div>

      {parte === "cliente" ? await custoPorCliente() : null}
      {parte === "despesas" ? await despesas() : null}
      {parte === "mensalidades" ? await mensalidades() : null}
      {parte === "ajustes" ? await ajustes() : null}
    </>
  );

  async function custoPorCliente() {
    const [brutos, regras, gastos, fixas, pagas, servicos, equipe] = await Promise.all([
      repo.listCompleted(faixaDoMes(mes)),
      repo.getFinanceRules(),
      repo.listExpenses(mes),
      repo.listRecurring(),
      repo.listMembershipPayments(mes),
      repo.listServices(),
      repo.listStaff(true),
    ]);
    const atendimentos = brutos.map((a) => normalizar(a, regras));
    const pendentes = fixasPendentes(fixas, gastos, mes);
    const pendentesCents = pendentes.reduce((t, f) => t + f.amountCents, 0);
    const resumo = resumir({
      atendimentos,
      mensalidades: pagas,
      despesas: gastos,
      fixasPendentesCents: pendentesCents,
      workDays: regras.workDays,
    });
    const feitos = new Set(atendimentos.map((a) => a.serviceId));
    const tabela = porServico({
      servicos: servicos.filter((s) => s.active || feitos.has(s.id)),
      atendimentos,
      resumo,
      regras,
      staffAtivos: equipe.map((s) => s.id),
    });
    return (
      <CustoPorCliente
        resumo={resumo}
        tabela={tabela}
        emAndamento={mes === mesAtual}
        pendentesCents={pendentesCents}
        semForma={brutos.filter((a) => !a.cost)}
        agenda={`/painel/${tenant.slug}`}
        workDays={regras.workDays}
      />
    );
  }

  async function despesas() {
    const [gastos, fixas] = await Promise.all([repo.listExpenses(mes), repo.listRecurring()]);
    return <Despesas slug={tenant.slug} mes={mes} data={dataPadrao} gastos={gastos} fixas={fixas} pendentes={fixasPendentes(fixas, gastos, mes)} />;
  }

  async function mensalidades() {
    const [pagas, clube, planos, equipe] = await Promise.all([
      repo.listMembershipPayments(mes),
      repo.listCustomers({ club: true }),
      repo.listPlans(),
      repo.listStaff(),
    ]);
    const jaPagou = new Set(pagas.map((p) => p.membershipId));
    return (
      <Mensalidades
        slug={tenant.slug}
        mes={mes}
        data={dataPadrao}
        pagas={pagas}
        faltam={clube.filter((c) => !jaPagou.has(c.membership!.id) && diaDe(c.membership!.startedAt).slice(0, 7) <= mes)}
        precos={Object.fromEntries(planos.map((p) => [p.id, p.priceCents]))}
        equipe={equipe}
      />
    );
  }

  async function ajustes() {
    const [regras, equipe] = await Promise.all([repo.getFinanceRules(), repo.listStaff(true)]);
    return <Ajustes slug={tenant.slug} regras={regras} equipe={equipe} />;
  }
}

// ------------------------------------------------------------------ custo por cliente

function Numero({ label, value, hint, bad = false }: { label: string; value: string; hint?: string; bad?: boolean }) {
  return (
    <Card className="p-4!">
      <p className="text-xs text-muted">{label}</p>
      <p className={`mt-1 text-xl font-bold tracking-tight ${bad ? "text-red-300" : ""}`}>{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </Card>
  );
}

function CustoPorCliente({
  resumo,
  tabela,
  emAndamento,
  pendentesCents,
  semForma,
  agenda,
  workDays,
}: {
  resumo: Resumo;
  tabela: ReturnType<typeof porServico>;
  emAndamento: boolean;
  pendentesCents: number;
  semForma: CompletedRow[];
  agenda: string;
  workDays: number;
}) {
  const c = resumo.porCliente;
  if (!c) {
    return (
      <EmptyState>
        Nenhum atendimento concluído neste mês, então ainda não dá para calcular o custo por cliente.
        {resumo.fixos + resumo.bancada > 0 ? ` As despesas do mês somam ${dinheiro(resumo.fixos + resumo.bancada)}.` : ""}
      </EmptyState>
    );
  }

  const partes = [
    { label: "Taxa do cartão e Pix", value: c.taxa, color: "bg-sky-400" },
    { label: "Comissão do barbeiro", value: c.comissao, color: "bg-violet-400" },
    { label: "Produtos de bancada", value: c.bancada, color: "bg-orange-400" },
    { label: "Despesas divididas", value: c.despesas, color: "bg-rose-400" },
  ];
  const total = Math.max(c.ticket, c.custo) || 1;

  return (
    <div className="space-y-6">
      {emAndamento ? (
        <Alert tone="info">
          Mês em andamento. As despesas do mês inteiro já entram na conta, então o custo por cliente cai conforme entram
          mais atendimentos.
        </Alert>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Numero label="Ticket médio" value={dinheiro(c.ticket)} hint={`${resumo.atendimentos} ${resumo.atendimentos === 1 ? "atendimento" : "atendimentos"}`} />
        <Numero label="Custo por cliente" value={dinheiro(c.custo)} hint="Taxa, comissão, bancada e despesas" />
        <Numero
          label={c.lucro < 0 ? "Prejuízo por cliente" : "Lucro por cliente"}
          value={dinheiro(Math.abs(c.lucro))}
          bad={c.lucro < 0}
          hint={c.ticket > 0 ? `${porcento(c.lucro / c.ticket)} do ticket` : undefined}
        />
        {resumo.equilibrio ? (
          <Numero
            label="Ponto de equilíbrio"
            value={`${resumo.equilibrio.mes} no mês`}
            hint={`${resumo.equilibrio.dia} por dia, em ${workDays} ${workDays === 1 ? "dia" : "dias"} de trabalho`}
          />
        ) : (
          <Numero label="Ponto de equilíbrio" value="Não dá para calcular" bad hint="Cada atendimento custa mais do que rende" />
        )}
      </div>

      <Card>
        <h2 className="mb-3 font-bold">Para onde vai cada {dinheiro(c.ticket)}</h2>
        <div className="mb-4 flex h-4 gap-0.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
          {[...partes, { label: "Lucro", value: Math.max(c.lucro, 0), color: "bg-emerald-400" }].map((p) =>
            p.value > 0 ? <span key={p.label} className={p.color} style={{ width: `${(p.value / total) * 100}%` }} /> : null,
          )}
        </div>
        <dl className="divide-y divide-line text-sm">
          {partes.map((p) => (
            <Linha key={p.label} color={p.color} label={p.label} value={dinheiro(p.value)} share={c.ticket > 0 ? porcento(p.value / c.ticket) : ""} />
          ))}
          <Linha
            color={c.lucro < 0 ? "bg-red-400" : "bg-emerald-400"}
            label={c.lucro < 0 ? "Prejuízo" : "Lucro"}
            value={dinheiro(Math.abs(c.lucro))}
            share={c.ticket > 0 ? porcento(c.lucro / c.ticket) : ""}
            strong
          />
        </dl>
        <p className="mt-4 text-xs text-muted">
          Entrou no mês: {dinheiro(resumo.receitaServicos)} em atendimentos e {dinheiro(resumo.receitaMensalidades)} em
          mensalidades. Despesas a dividir: {dinheiro(resumo.fixos)}
          {pendentesCents > 0 ? `, sendo ${dinheiro(pendentesCents)} de contas fixas ainda não pagas` : ""}. Depois de
          taxa, comissão e bancada, cada atendimento deixa {dinheiro(c.contribuicao)} para pagar as despesas. Venda de
          produto não entra nesta conta.
        </p>
      </Card>

      {semForma.length ? (
        <Card>
          <h2 className="font-bold">Sem forma de pagamento ({semForma.length})</h2>
          <p className="mb-3 mt-1 text-sm text-muted">
            Entraram pelo preço do agendamento, sem taxa e com a comissão de hoje. Abra o dia na agenda para informar como
            o cliente pagou.
          </p>
          <ul className="max-h-64 divide-y divide-line overflow-y-auto text-sm">
            {semForma.map((a) => (
              <li key={a.id}>
                <Link href={`${agenda}?data=${diaDe(a.startsAt)}`} className="flex items-center gap-3 py-2 hover:text-gold-soft">
                  <span className="w-24 shrink-0 text-muted">
                    {dataCurta(diaDe(a.startsAt))} {formatTime(a.startsAt)}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{a.customerName}</span>
                  <span className="shrink-0 font-semibold">{dinheiro(a.priceCents)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <section>
        <h2 className="font-bold">Lucro por serviço</h2>
        <p className="mb-3 mt-1 text-sm text-muted">
          Pelo preço da tabela, com taxa média de {porcento(tabela.taxaMedia, 2)} e comissão média de{" "}
          {porcento(tabela.comissaoMedia, 2)}.
        </p>
        <div className="overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full min-w-[44rem] text-right text-sm">
            <thead className="text-xs text-muted">
              <tr className="border-b border-line [&>th]:px-3 [&>th]:py-3 [&>th]:font-medium">
                <th className="text-left">Serviço</th>
                <th>Preço</th>
                <th>Taxa</th>
                <th>Comissão</th>
                <th>Bancada</th>
                <th>Despesas</th>
                <th>Lucro</th>
                <th>Feitos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {tabela.linhas.map((l) => (
                <tr key={l.id} className="[&>td]:whitespace-nowrap [&>td]:px-3 [&>td]:py-3">
                  <td className="max-w-48 truncate text-left font-medium" title={l.name}>{l.name}</td>
                  <td>{dinheiro(l.price)}</td>
                  <td className="text-muted">{dinheiro(l.taxa)}</td>
                  <td className="text-muted">{dinheiro(l.comissao)}</td>
                  <td className="text-muted">{dinheiro(l.bancada)}</td>
                  <td className="text-muted">{dinheiro(l.despesas)}</td>
                  <td className={`font-semibold ${l.lucro < 0 ? "text-red-300" : "text-emerald-300"}`}>{dinheiro(l.lucro)}</td>
                  <td>{l.feitos}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Linha({ color, label, value, share, strong = false }: { color: string; label: string; value: string; share: string; strong?: boolean }) {
  return (
    <div className={`flex items-center gap-3 py-2 ${strong ? "font-bold" : ""}`}>
      <span className={`size-2.5 shrink-0 rounded-full ${color}`} aria-hidden />
      <dt className="min-w-0 flex-1">{label}</dt>
      <dd className="flex shrink-0 gap-3">
        <span className="w-12 text-right font-normal text-muted">{share}</span>
        <span className="w-24 text-right">{value}</span>
      </dd>
    </div>
  );
}

// ------------------------------------------------------------------ campos comuns

function Escolha({ name, label, options, value, empty = "Escolha", hint }: {
  name: string;
  label: string;
  options: { id: string; label: string }[];
  value?: string;
  empty?: string;
  hint?: string;
}) {
  return (
    <FormField name={name} label={label} hint={hint}>
      <select name={name} className={inputClass} defaultValue={value ?? ""}>
        <option value="">{empty}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </FormField>
  );
}

const CampoForma = () => <Escolha name="payment" label="Forma de pagamento" options={[...FORMAS]} />;
const CampoCategoria = ({ value }: { value?: string }) => (
  <Escolha name="category" label="Categoria" options={CATEGORIAS.map((c) => ({ id: c, label: c }))} value={value} />
);

function ValorEData({ amount, data }: { amount?: number; data: string }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <TextField name="amount" label="Valor" inputMode="decimal" placeholder="150,00" defaultValue={centsToInput(amount)} />
      <TextField name="date" label="Data" type="date" defaultValue={data} />
    </div>
  );
}

function Secao({ title, total, action, children }: { title: string; total?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-bold">
          {title} {total ? <span className="ml-2 text-sm font-normal text-muted">{total}</span> : null}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const somar = (rows: { amountCents: number }[]) => dinheiro(rows.reduce((t, r) => t + r.amountCents, 0));

// ------------------------------------------------------------------ despesas

function ContaFixaForm({ slug, conta }: { slug: string; conta?: RecurringRow }) {
  return (
    <ActionForm action={saveRecurring} submitLabel="Salvar">
      <input type="hidden" name="slug" value={slug} />
      {conta ? <input type="hidden" name="id" value={conta.id} /> : null}
      <TextField name="name" label="Nome" placeholder="Aluguel da loja" defaultValue={conta?.name} />
      <CampoCategoria value={conta?.category} />
      <div className="grid grid-cols-2 gap-3">
        <TextField name="amount" label="Valor por mês" inputMode="decimal" placeholder="150,00" defaultValue={centsToInput(conta?.amountCents)} />
        <TextField name="day" label="Dia do vencimento" inputMode="numeric" defaultValue={conta?.dueDay} />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="active" defaultChecked={conta?.active ?? true} className="size-4 accent-gold" />
        Conta ativa
      </label>
    </ActionForm>
  );
}

function Despesas({ slug, mes, data, gastos, fixas, pendentes }: {
  slug: string;
  mes: string;
  data: string;
  gastos: ExpenseRow[];
  fixas: RecurringRow[];
  pendentes: RecurringRow[];
}) {
  return (
    <div className="space-y-8">
      <Secao title="Contas fixas a pagar" total={pendentes.length ? somar(pendentes) : undefined}>
        {pendentes.length === 0 ? (
          <EmptyState>Nenhuma conta fixa pendente neste mês.</EmptyState>
        ) : (
          <ul className={rowList}>
            {pendentes.map((f) => (
              <li key={f.id}>
                <Modal
                  triggerClassName={rowButton}
                  title={`Pagar ${f.name}`}
                  trigger={
                    <>
                      <span className="min-w-0 flex-1 truncate font-medium">{f.name}</span>
                      <span className="shrink-0 text-xs text-muted">vence {dataCurta(diaNoMes(mes, f.dueDay))}</span>
                      <span className="w-24 shrink-0 text-right font-semibold">{dinheiro(f.amountCents)}</span>
                      <Badge>Pagar</Badge>
                    </>
                  }
                >
                  <ActionForm action={payRecurring} submitLabel="Registrar pagamento">
                    <input type="hidden" name="slug" value={slug} />
                    <input type="hidden" name="id" value={f.id} />
                    <input type="hidden" name="mes" value={mes} />
                    <ValorEData amount={f.amountCents} data={data} />
                    <CampoForma />
                  </ActionForm>
                </Modal>
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <Secao
        title="Despesas do mês"
        total={gastos.length ? somar(gastos) : undefined}
        action={
          <Modal trigger="Nova despesa" triggerClassName={addButton} title="Nova despesa">
            <ActionForm action={saveExpense} submitLabel="Salvar">
              <input type="hidden" name="slug" value={slug} />
              <TextField name="description" label="Descrição" />
              <CampoCategoria />
              <ValorEData data={data} />
              <CampoForma />
            </ActionForm>
          </Modal>
        }
      >
        {gastos.length === 0 ? (
          <EmptyState>Nenhuma despesa registrada neste mês.</EmptyState>
        ) : (
          <ul className={rowList}>
            {gastos.map((g) => (
              <li key={g.id}>
                <Modal
                  triggerClassName={rowButton}
                  title={g.description}
                  trigger={
                    <>
                      <span className="w-12 shrink-0 text-muted">{dataCurta(g.spentOn)}</span>
                      <span className="min-w-0 flex-1 truncate font-medium">{g.description}</span>
                      <span className="hidden shrink-0 text-xs text-muted sm:inline">{g.category}</span>
                      <span className="w-24 shrink-0 text-right font-semibold">{dinheiro(g.amountCents)}</span>
                    </>
                  }
                >
                  <p className="mb-5 text-sm text-muted">
                    {g.category} · {formaLabel(g.paymentMethod)} · {formatDateLabel(g.spentOn)} · {dinheiro(g.amountCents)}
                  </p>
                  <ActionButton action={cancelExpense} fields={{ slug, id: g.id }} label="Cancelar despesa" />
                </Modal>
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <Secao
        title="Contas fixas cadastradas"
        action={
          <Modal trigger="Nova conta fixa" triggerClassName={addButton} title="Nova conta fixa">
            <ContaFixaForm slug={slug} />
          </Modal>
        }
      >
        {fixas.length === 0 ? (
          <EmptyState>Cadastre aluguel, internet e outras contas que se repetem todo mês.</EmptyState>
        ) : (
          <ul className={rowList}>
            {fixas.map((f) => (
              <li key={f.id}>
                <Modal
                  triggerClassName={rowButton}
                  title={f.name}
                  trigger={
                    <>
                      <span className="min-w-0 flex-1 truncate font-medium">{f.name}</span>
                      <span className="shrink-0 text-xs text-muted">dia {f.dueDay}</span>
                      <span className="w-24 shrink-0 text-right font-semibold">{dinheiro(f.amountCents)}</span>
                      {f.active ? null : <Badge tone="muted">Inativa</Badge>}
                    </>
                  }
                >
                  <ContaFixaForm slug={slug} conta={f} />
                </Modal>
              </li>
            ))}
          </ul>
        )}
      </Secao>
    </div>
  );
}

// ------------------------------------------------------------------ mensalidades

function Mensalidades({ slug, mes, data, pagas, faltam, precos, equipe }: {
  slug: string;
  mes: string;
  data: string;
  pagas: MembershipPaymentRow[];
  faltam: CustomerRow[];
  precos: Record<string, number>;
  equipe: StaffRow[];
}) {
  const nomes = Object.fromEntries(equipe.map((s) => [s.id, apelido(s)]));
  return (
    <div className="space-y-8">
      <Secao title="A receber" total={faltam.length ? `${faltam.length}` : undefined}>
        {faltam.length === 0 ? (
          <EmptyState>Nenhuma mensalidade a receber neste mês.</EmptyState>
        ) : (
          <ul className={rowList}>
            {faltam.map((c) => (
              <li key={c.id}>
                <Modal
                  triggerClassName={rowButton}
                  title={`Mensalidade de ${c.fullName}`}
                  trigger={
                    <>
                      <span className="min-w-0 flex-1 truncate font-medium">{c.fullName}</span>
                      <span className="hidden shrink-0 text-xs text-muted sm:inline">{c.membership!.planName}</span>
                      <span className="w-24 shrink-0 text-right font-semibold">
                        {precos[c.membership!.planId] === undefined ? "" : dinheiro(precos[c.membership!.planId])}
                      </span>
                      <Badge>Receber</Badge>
                    </>
                  }
                >
                  <ActionForm action={receiveMembership} submitLabel="Registrar recebimento">
                    <input type="hidden" name="slug" value={slug} />
                    <input type="hidden" name="id" value={c.membership!.id} />
                    <input type="hidden" name="mes" value={mes} />
                    <ValorEData amount={precos[c.membership!.planId]} data={data} />
                    <CampoForma />
                    <Escolha
                      name="staff"
                      label="Barbeiro que recebe a comissão (opcional)"
                      empty="Ninguém"
                      options={equipe.filter((s) => s.active).map((s) => ({ id: s.id, label: apelido(s) }))}
                      hint="As visitas pagas com o plano não geram outra comissão."
                    />
                  </ActionForm>
                </Modal>
              </li>
            ))}
          </ul>
        )}
      </Secao>

      <Secao title="Recebidas" total={pagas.length ? somar(pagas) : undefined}>
        {pagas.length === 0 ? (
          <EmptyState>Nenhuma mensalidade recebida neste mês.</EmptyState>
        ) : (
          <ul className={rowList}>
            {pagas.map((p) => (
              <li key={p.id}>
                <Modal
                  triggerClassName={rowButton}
                  title={p.customerName}
                  trigger={
                    <>
                      <span className="w-12 shrink-0 text-muted">{dataCurta(p.paidOn)}</span>
                      <span className="min-w-0 flex-1 truncate font-medium">{p.customerName}</span>
                      <span className="shrink-0 text-xs text-muted">{formaLabel(p.paymentMethod)}</span>
                      <span className="w-24 shrink-0 text-right font-semibold">{dinheiro(p.amountCents)}</span>
                    </>
                  }
                >
                  <p className="mb-5 text-sm text-muted">
                    Taxa {dinheiro(p.feeCents)} · Comissão {dinheiro(p.commissionCents)}
                    {p.staffId ? ` para ${nomes[p.staffId] ?? "profissional"}` : ""}
                  </p>
                  <ActionButton action={cancelMembershipPayment} fields={{ slug, id: p.id }} label="Cancelar recebimento" />
                </Modal>
              </li>
            ))}
          </ul>
        )}
      </Secao>
      <p className="text-xs text-muted">Aqui aparecem os clientes colocados no clube pelo painel, em Clientes.</p>
    </div>
  );
}

// ------------------------------------------------------------------ ajustes

function Ajustes({ slug, regras, equipe }: { slug: string; regras: Regras; equipe: StaffRow[] }) {
  return (
    <Card className="max-w-2xl">
      <ActionForm action={saveFinanceRules} submitLabel="Salvar ajustes">
        <input type="hidden" name="slug" value={slug} />
        <Alert tone="info">
          Ao salvar, só o mês atual é recalculado. Os meses anteriores ficam com a taxa e a comissão da época.
        </Alert>
        <h2 className="font-bold">Taxa por forma de pagamento (%)</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {FORMAS.map((f) => (
            <TextField key={f.id} name={f.id} label={f.label} inputMode="decimal" defaultValue={percentToInput(regras.fees[f.id])} />
          ))}
        </div>
        <h2 className="pt-2 font-bold">Comissão de serviço (%)</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {equipe.map((s) => (
            <TextField key={s.id} name={`pct_${s.id}`} label={apelido(s)} inputMode="decimal" defaultValue={percentToInput(regras.commissions[s.id] ?? 0)} />
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="onNet" defaultChecked={regras.commissionOnNet} className="size-4 accent-gold" />
          Descontar a taxa antes de calcular a comissão
        </label>
        <TextField
          name="workDays"
          label="Dias de trabalho por mês"
          inputMode="numeric"
          className="max-w-48"
          hint="Usado no ponto de equilíbrio por dia"
          defaultValue={regras.workDays}
        />
      </ActionForm>
    </Card>
  );
}
