/** Regras puras do painel (máscaras, validações, papéis). `npm run test:painel:rules` */
import assert from "node:assert/strict";

import {
  canManage,
  contrastRatio,
  corLegivel,
  cpfForRole,
  cpfValido,
  dayRange,
  maskCpf,
  maskPhone,
  parseBRLToCents,
  phoneForRole,
  seesFullCpf,
  seesFullPhone,
  shiftDate,
  telefoneValido,
} from "@/lib/painel/rules";
import { RESERVED_SLUGS } from "@/lib/slugs";

const id = (v: string) => v;

assert.equal(maskPhone("11988881234"), "(**) *****-1234");
assert.equal(maskCpf("52998224725"), "***.***.**7-25");
assert.equal(maskPhone(null), "");
assert.equal(maskCpf(null), "");

assert.equal(phoneForRole("owner", "11988881234", id), "11988881234");
assert.equal(phoneForRole("manager", "11988881234", id), "11988881234");
assert.equal(phoneForRole("barber", "11988881234", id), "(**) *****-1234");
assert.equal(cpfForRole("owner", "52998224725"), "529.982.247-25");
assert.equal(cpfForRole("manager", "52998224725"), "***.***.**7-25");
assert.equal(cpfForRole("barber", "52998224725"), "***.***.**7-25");
assert.ok(seesFullCpf("owner") && !seesFullCpf("manager") && !seesFullCpf("barber"));
assert.ok(seesFullPhone("manager") && !seesFullPhone("barber"));
assert.ok(canManage("manager") && !canManage("barber"));

assert.ok(cpfValido("52998224725"));
assert.ok(!cpfValido("52998224724"));
assert.ok(!cpfValido("11111111111"));
assert.ok(!cpfValido("123"));
assert.ok(telefoneValido("11988881234"));
assert.ok(!telefoneValido("9888"));

assert.equal(parseBRLToCents("35,90"), 3590);
assert.equal(parseBRLToCents("R$ 1.234,50"), 123450);
assert.equal(parseBRLToCents("35"), 3500);
assert.equal(parseBRLToCents("0"), 0);
assert.equal(parseBRLToCents("abc"), null);
assert.equal(parseBRLToCents(""), null);

assert.ok(corLegivel("#c8a24a"));
assert.ok(!corLegivel("#101010"), "cor escura some no fundo escuro");
assert.ok(!corLegivel("red; background:url(x)"), "só hexadecimal passa");
assert.ok(contrastRatio("#ffffff", "#000000") > 20);

assert.deepEqual(dayRange("2026-10-30"), {
  fromISO: "2026-10-30T00:00:00-03:00",
  toISO: "2026-10-31T00:00:00-03:00",
});
assert.equal(dayRange("2026-12-31").toISO, "2027-01-01T00:00:00-03:00");
assert.equal(shiftDate("2026-11-01", -1), "2026-10-31");

for (const slug of ["painel", "trocar-senha", "entrar"]) assert.ok(RESERVED_SLUGS.has(slug), slug);

console.log("ok  regras do painel");
