/**
 * Contas da tela de Custos. Puras, com valores em centavos e percentuais como número
 * (1.99 = 1,99%). Totais são somados inteiros; a divisão por atendimento fica no fim,
 * para a soma das partes não perder centavos.
 */

export const BANCADA = "Produtos de bancada";

export const CATEGORIAS = [
  "Aluguel",
  "Energia",
  "Água",
  "Internet e telefone",
  BANCADA,
  "Manutenção",
  "Marketing",
  "Impostos",
  "Salários",
  "Sistemas e assinaturas",
  "Limpeza",
  "Outros",
];

export const FORMAS = [
  { id: "pix", label: "Pix" },
  { id: "dinheiro", label: "Dinheiro" },
  { id: "debito", label: "Débito" },
  { id: "credito", label: "Crédito" },
] as const;

export type Forma = (typeof FORMAS)[number]["id"];

/** Como o atendimento foi pago; "plano" já entrou no caixa pela mensalidade. */
export const FORMAS_ATENDIMENTO = [...FORMAS, { id: "plano", label: "Plano do clube" }] as const;

export const formaLabel = (id: string | null) => FORMAS_ATENDIMENTO.find((f) => f.id === id)?.label ?? "Sem forma de pagamento";

export type Regras = {
  fees: Record<Forma, number>;
  commissionOnNet: boolean;
  workDays: number;
  /** Comissão de serviço por profissional. */
  commissions: Record<string, number>;
};

export const REGRAS_PADRAO: Regras = {
  fees: { dinheiro: 0, pix: 0, debito: 0, credito: 0 },
  commissionOnNet: true,
  workDays: 26,
  commissions: {},
};

/** Mesmo arredondamento do banco (`round` de numeric), sem erro de ponto flutuante. */
const pctDe = (cents: number, pct: number) => Math.round((cents * Math.round(pct * 100)) / 10_000);

export const comissaoDe = (regras: Regras, staffId: string, cents: number, feeCents: number) =>
  pctDe(regras.commissionOnNet ? cents - feeCents : cents, regras.commissions[staffId] ?? 0);

export type AtendimentoBruto = {
  serviceId: string;
  staffId: string;
  priceCents: number;
  /** Nulo = concluído antes de existir a forma de pagamento. */
  cost: { chargedCents: number; feeCents: number; commissionCents: number } | null;
};

export type Atendimento = {
  serviceId: string;
  chargedCents: number;
  feeCents: number;
  commissionCents: number;
  semForma: boolean;
};

export function normalizar(a: AtendimentoBruto, regras: Regras): Atendimento {
  return a.cost
    ? { serviceId: a.serviceId, ...a.cost, semForma: false }
    : {
        serviceId: a.serviceId,
        chargedCents: a.priceCents,
        feeCents: 0,
        commissionCents: comissaoDe(regras, a.staffId, a.priceCents, 0),
        semForma: true,
      };
}

export type Resumo = {
  atendimentos: number;
  semForma: number;
  receitaServicos: number;
  receitaMensalidades: number;
  bancada: number;
  /** Despesas fora a bancada, mais as contas fixas ainda não pagas do mês. */
  fixos: number;
  /** Por atendimento, em centavos (podem ser fracionados). Nulo sem atendimento. */
  porCliente: {
    ticket: number;
    taxa: number;
    comissao: number;
    bancada: number;
    despesas: number;
    custo: number;
    lucro: number;
    /** O que cada atendimento deixa para pagar as despesas. */
    contribuicao: number;
  } | null;
  /** Nulo quando o atendimento não deixa sobra: nenhuma quantidade fecharia a conta. */
  equilibrio: { mes: number; dia: number } | null;
};

const soma = <T,>(list: T[], f: (x: T) => number) => list.reduce((t, x) => t + f(x), 0);

export function resumir(input: {
  atendimentos: Atendimento[];
  mensalidades: { amountCents: number; feeCents: number; commissionCents: number }[];
  despesas: { category: string; amountCents: number }[];
  fixasPendentesCents: number;
  workDays: number;
}): Resumo {
  const { atendimentos, mensalidades, despesas } = input;
  const n = atendimentos.length;
  const receitaServicos = soma(atendimentos, (a) => a.chargedCents);
  const receitaMensalidades = soma(mensalidades, (m) => m.amountCents);
  const taxas = soma(atendimentos, (a) => a.feeCents) + soma(mensalidades, (m) => m.feeCents);
  const comissoes = soma(atendimentos, (a) => a.commissionCents) + soma(mensalidades, (m) => m.commissionCents);
  const bancada = soma(despesas, (d) => (d.category === BANCADA ? d.amountCents : 0));
  const fixos = soma(despesas, (d) => d.amountCents) - bancada + input.fixasPendentesCents;

  const receita = receitaServicos + receitaMensalidades;
  const custo = taxas + comissoes + bancada + fixos;
  const contribuicao = receita - taxas - comissoes - bancada;
  const mes = contribuicao > 0 ? Math.ceil((fixos * n) / contribuicao) : 0;

  return {
    atendimentos: n,
    semForma: atendimentos.filter((a) => a.semForma).length,
    receitaServicos,
    receitaMensalidades,
    bancada,
    fixos,
    porCliente: n
      ? {
          ticket: receita / n,
          taxa: taxas / n,
          comissao: comissoes / n,
          bancada: bancada / n,
          despesas: fixos / n,
          custo: custo / n,
          lucro: (receita - custo) / n,
          contribuicao: contribuicao / n,
        }
      : null,
    equilibrio: n && contribuicao > 0 ? { mes, dia: Math.ceil(mes / input.workDays) } : null,
  };
}

export type LinhaServico = {
  id: string;
  name: string;
  price: number;
  taxa: number;
  comissao: number;
  bancada: number;
  despesas: number;
  lucro: number;
  feitos: number;
};

/**
 * Lucro de cada serviço pelo preço da tabela, com a taxa média do que foi cobrado no
 * mês (sem cobrança no mês, a média de Pix, débito e crédito) e a comissão média da equipe.
 */
export function porServico(input: {
  servicos: { id: string; name: string; priceCents: number }[];
  atendimentos: Atendimento[];
  resumo: Resumo;
  regras: Regras;
  staffAtivos: string[];
}): { taxaMedia: number; comissaoMedia: number; linhas: LinhaServico[] } {
  const { servicos, atendimentos, resumo, regras, staffAtivos } = input;
  const cobrado = resumo.receitaServicos;
  const taxaMedia = cobrado
    ? soma(atendimentos, (a) => a.feeCents) / cobrado
    : (regras.fees.pix + regras.fees.debito + regras.fees.credito) / 300;
  const comissaoMedia = staffAtivos.length
    ? soma(staffAtivos, (id) => regras.commissions[id] ?? 0) / staffAtivos.length / 100
    : 0;

  return {
    taxaMedia,
    comissaoMedia,
    linhas: servicos.map((s) => {
      const price = s.priceCents;
      const taxa = price * taxaMedia;
      const comissao = (regras.commissionOnNet ? price - taxa : price) * comissaoMedia;
      const bancada = resumo.porCliente?.bancada ?? 0;
      const despesas = resumo.porCliente?.despesas ?? 0;
      return {
        id: s.id,
        name: s.name,
        price,
        taxa,
        comissao,
        bancada,
        despesas,
        lucro: price - taxa - comissao - bancada - despesas,
        feitos: atendimentos.filter((a) => a.serviceId === s.id).length,
      };
    }),
  };
}

/** Contas fixas sem pagamento no mês. Conta cadastrada depois não pesa no mês que já passou. */
export function fixasPendentes<T extends { id: string; active: boolean; createdMonth: string }>(
  fixas: T[],
  pagas: { recurringId: string | null }[],
  mes: string,
): T[] {
  const ok = new Set(pagas.map((p) => p.recurringId));
  return fixas.filter((f) => f.active && f.createdMonth <= mes && !ok.has(f.id));
}

// ------------------------------------------------------------------ meses e formatos

export const isMes = (v: unknown): v is string => typeof v === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(v);

export function mudarMes(mes: string, n: number): string {
  const [y, m] = mes.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

/** Início e fim do mês em Brasília. */
export const faixaDoMes = (mes: string) => ({
  fromISO: `${mes}-01T00:00:00-03:00`,
  toISO: `${mudarMes(mes, 1)}-01T00:00:00-03:00`,
});

export const diaNoMes = (mes: string, dia: number) => {
  const [y, m] = mes.split("-").map(Number);
  const ultimo = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${mes}-${String(Math.min(dia, ultimo)).padStart(2, "0")}`;
};

export function nomeDoMes(mes: string): string {
  const texto = new Date(`${mes}-15T12:00:00Z`).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
  return texto[0].toUpperCase() + texto.slice(1);
}

/** Diferente de `formatBRL`: zero é "R$ 0,00", não "Grátis". */
export const dinheiro = (cents: number) =>
  ((Math.round(cents) || 0) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const porcento = (fracao: number, casas = 0) =>
  (fracao * 100).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas }) + "%";

/** "1,99" ou "1.99%" vira 1.99. Nulo se não for percentual de 0 a 100. */
export function parsePercent(raw: string): number | null {
  const clean = raw.replace(/[%\s]/g, "").replace(",", ".");
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(clean)) return null;
  const n = Number(clean);
  return n <= 100 ? n : null;
}

export const percentToInput = (n: number) => String(n).replace(".", ",");
