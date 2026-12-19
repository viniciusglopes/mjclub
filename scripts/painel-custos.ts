/** Contas da tela de Custos, conferidas com um mês calculado à mão. */
import assert from "node:assert/strict";

import {
  BANCADA,
  comissaoDe,
  diaNoMes,
  dinheiro,
  faixaDoMes,
  fixasPendentes,
  isMes,
  mudarMes,
  nomeDoMes,
  normalizar,
  parsePercent,
  percentToInput,
  porcento,
  porServico,
  REGRAS_PADRAO,
  resumir,
  type AtendimentoBruto,
  type Regras,
} from "@/lib/painel/custos";

const perto = (a: number, b: number, msg?: string) => assert.ok(Math.abs(a - b) < 0.001, `${msg ?? ""} ${a} ≠ ${b}`);

const regras: Regras = {
  fees: { dinheiro: 0, pix: 1, debito: 2, credito: 5 },
  commissionOnNet: true,
  workDays: 26,
  commissions: { ana: 50, beto: 40 },
};

// Mês feito à mão:
//   R$ 50 crédito, Ana:  taxa 2,50; comissão (50 − 2,50) × 50% = 23,75
//   R$ 40 Pix, Beto:     taxa 0,40; comissão 39,60 × 40% = 15,84
//   plano do clube, Ana: nada
//   R$ 50 sem forma, Ana: taxa 0; comissão 25,00
//   mensalidade R$ 100 Pix, Ana: taxa 1,00; comissão 49,50
//   bancada 80,00; aluguel 200,00; conta fixa pendente 120,00
const brutos: AtendimentoBruto[] = [
  { serviceId: "corte", staffId: "ana", priceCents: 5000, cost: { chargedCents: 5000, feeCents: 250, commissionCents: 2375 } },
  { serviceId: "barba", staffId: "beto", priceCents: 4000, cost: { chargedCents: 4000, feeCents: 40, commissionCents: 1584 } },
  { serviceId: "corte", staffId: "ana", priceCents: 5000, cost: { chargedCents: 0, feeCents: 0, commissionCents: 0 } },
  { serviceId: "corte", staffId: "ana", priceCents: 5000, cost: null },
];
const atendimentos = brutos.map((a) => normalizar(a, regras));
const base = {
  atendimentos,
  mensalidades: [{ amountCents: 10000, feeCents: 100, commissionCents: 4950 }],
  despesas: [
    { category: BANCADA, amountCents: 8000 },
    { category: "Aluguel", amountCents: 20000 },
  ],
  fixasPendentesCents: 12000,
  workDays: 26,
};
const r = resumir(base);
assert.equal(r.atendimentos, 4);
assert.equal(r.semForma, 1);
assert.equal(r.receitaServicos, 14000);
assert.equal(r.fixos, 32000);
const c = r.porCliente!;
perto(c.ticket, 6000, "ticket");
perto(c.taxa, 97.5, "taxa");
perto(c.comissao, 2852.25, "comissão");
perto(c.bancada, 2000, "bancada");
perto(c.despesas, 8000, "despesas");
perto(c.custo, 12949.75, "custo");
perto(c.lucro, -6949.75, "lucro");
perto(c.contribuicao, 1050.25, "contribuição");
// 320,00 ÷ 10,5025 = 30,47, sobe para 31; 31 ÷ 26 = 1,19, sobe para 2
assert.deepEqual(r.equilibrio, { mes: 31, dia: 2 });

const s = porServico({
  servicos: [{ id: "corte", name: "Corte", priceCents: 5000 }],
  atendimentos,
  resumo: r,
  regras,
  staffAtivos: ["ana", "beto"],
});
perto(s.taxaMedia, 290 / 14000, "taxa média");
perto(s.comissaoMedia, 0.45, "comissão média");
perto(s.linhas[0].taxa, 103.5714);
perto(s.linhas[0].comissao, 2203.3929);
perto(s.linhas[0].lucro, -7306.9643);
assert.equal(s.linhas[0].feitos, 3);

// Sem atendimento: nada de dividir por zero; taxa média cai para a média das três taxas.
const vazio = resumir({ ...base, atendimentos: [], mensalidades: [] });
assert.equal(vazio.porCliente, null);
assert.equal(vazio.equilibrio, null);
const sv = porServico({ servicos: [{ id: "x", name: "X", priceCents: 1000 }], atendimentos: [], resumo: vazio, regras, staffAtivos: [] });
perto(sv.taxaMedia, 8 / 300);
perto(sv.linhas[0].lucro, 1000 - 1000 * (8 / 300));

// Atendimento que não deixa sobra: não existe ponto de equilíbrio, e não é zero.
assert.equal(resumir({ ...base, despesas: [{ category: BANCADA, amountCents: 99999 }] }).equilibrio, null);
// Sem despesa a pagar, o equilíbrio é zero de verdade.
assert.deepEqual(resumir({ ...base, despesas: [], fixasPendentesCents: 0 }).equilibrio, { mes: 0, dia: 0 });

// Comissão sobre o bruto ou sobre o líquido, no mesmo arredondamento do banco.
assert.equal(comissaoDe(regras, "ana", 4500, 225), 2138);
assert.equal(comissaoDe({ ...regras, commissionOnNet: false }, "ana", 4500, 225), 2250);
assert.equal(comissaoDe(regras, "sem-regra", 4500, 225), 0);
assert.equal(normalizar(brutos[3], REGRAS_PADRAO).commissionCents, 0);

// Contas fixas pendentes.
const fixa = (id: string, active = true, createdMonth = "2026-11") => ({ id, active, createdMonth });
assert.deepEqual(
  fixasPendentes([fixa("a"), fixa("b"), fixa("c", false), fixa("d", true, "2026-12")], [{ recurringId: "a" }, { recurringId: null }], "2026-11").map((f) => f.id),
  ["b"],
);

// Meses, formatos e entradas.
assert.equal(mudarMes("2026-12", 1), "2027-01");
assert.equal(mudarMes("2026-01", -1), "2025-12");
assert.deepEqual(faixaDoMes("2026-12"), { fromISO: "2026-12-01T00:00:00-03:00", toISO: "2027-01-01T00:00:00-03:00" });
assert.equal(diaNoMes("2026-02", 31), "2026-02-28");
assert.equal(nomeDoMes("2026-12"), "Dezembro de 2026");
assert.ok(isMes("2026-12") && !isMes("2026-13") && !isMes(undefined));
assert.equal(dinheiro(0).replace(/\s/g, " "), "R$ 0,00");
assert.equal(dinheiro(-0.2).replace(/\s/g, " "), "R$ 0,00");
assert.equal(porcento(0.0199, 2), "1,99%");
assert.equal(parsePercent("1,99"), 1.99);
assert.equal(parsePercent("4.98%"), 4.98);
for (const ruim of ["", "-1", "101", "1,999", "abc"]) assert.equal(parsePercent(ruim), null, ruim);
assert.equal(percentToInput(1.99), "1,99");

console.log("ok  contas de custos");
