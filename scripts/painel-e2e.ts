/**
 * Navega o painel de verdade (build de produção + stack local) e tira os prints.
 *   npm run stack:up ; next build ; bash scripts/stack-start-app.sh
 *   PRINTS_DIR=... npm run test:painel:e2e
 */
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import http from "node:http";

import { chromium, type Browser, type BrowserContext, type Page } from "playwright-core";

import { A, B, PASSWORD, USERS } from "./stack-seed-data";

const BASE = process.env.APP_URL ?? "http://127.0.0.1:3100";
const PRINTS = process.env.PRINTS_DIR ?? "";
const PANEL = `/painel/${A.slug}`;

if (!/^http:\/\/127\.0\.0\.1:/.test(process.env.SUPABASE_URL ?? "")) {
  throw new Error("Este teste só roda contra a stack local.");
}

let passed = 0;
const failures: string[] = [];

async function check(label: string, run: () => Promise<void>) {
  try {
    await run();
    passed++;
    console.log(`  ok  ${label}`);
  } catch (err) {
    failures.push(label);
    console.log(`FALHOU  ${label}\n        ${(err as Error).message.split("\n").slice(0, 3).join(" | ")}`);
  }
}

/** `fetch` do Node força `Sec-Fetch-Mode: cors`; aqui o cabeçalho é exatamente o pedido. */
function rawGet(path: string, headers: Record<string, string>): Promise<{ status: number; wwwAuth: string | undefined }> {
  return new Promise((resolve, reject) => {
    const req = http.request(`${BASE}${path}`, { method: "GET", headers }, (res) => {
      res.resume();
      resolve({ status: res.statusCode ?? 0, wwwAuth: res.headers["www-authenticate"] });
    });
    req.on("error", reject);
    req.end();
  });
}

const DESKTOP = { width: 1366, height: 860 };
const MOBILE = { width: 390, height: 844 };

async function shot(page: Page, name: string) {
  if (!PRINTS) return;
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.screenshot({ path: `${PRINTS}/${name}.png` });
}

/** A página não pode rolar de lado: é o que denuncia layout quebrado no celular. */
async function noSideScroll(page: Page) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(over <= 1, `rola ${over}px de lado em ${page.url()}`);
  assert.ok(!page.url().endsWith("/entrar"), "caiu na tela de entrada: não testou a página");
}

async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.goto(`${BASE}/painel/entrar`);
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await page.click('button[type="submit"]');
}

async function session(browser: Browser, email: string, viewport = DESKTOP): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await browser.newContext({ viewport, locale: "pt-BR" });
  const page = await ctx.newPage();
  await signIn(page, email);
  // /painel/entrar também casaria com um padrão genérico e o teste correria na frente do login.
  await page.waitForURL((u) => /^\/painel\/[a-z-]+$/.test(u.pathname) && !u.pathname.endsWith("/entrar"), { timeout: 20000 });
  return { ctx, page };
}

const dialog = (page: Page) => page.locator("dialog[open]");

async function main() {
  if (PRINTS) mkdirSync(PRINTS, { recursive: true });
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium-browser",
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });

  console.log("— acesso —");
  await check("sem sessão, /painel/<slug> manda para a entrada", async () => {
    const page = await browser.newPage();
    await page.goto(`${BASE}${PANEL}`);
    assert.ok(page.url().endsWith("/painel/entrar"), page.url());
    await page.close();
  });
  await check("senha errada: mensagem na tela e nenhum cookie de sessão", async () => {
    const ctx = await browser.newContext({ viewport: DESKTOP, locale: "pt-BR" });
    const page = await ctx.newPage();
    await signIn(page, USERS.donoA.email, "senha-errada");
    await page.getByText("E-mail ou senha incorretos.").waitFor({ timeout: 10000 });
    await shot(page, "01_login_erro_desktop");
    assert.equal((await ctx.cookies()).filter((c) => c.name.includes("auth-token")).length, 0);
    await ctx.close();
  });

  const owner = await session(browser, USERS.donoA.email);
  await check("cookie de sessão é httpOnly", async () => {
    const cookie = (await owner.ctx.cookies()).find((c) => c.name.includes("auth-token"));
    assert.ok(cookie?.httpOnly);
    assert.equal(cookie?.sameSite, "Lax");
  });

  console.log("— dono —");
  await check("agenda do dia com os 3 atendimentos e telefone completo", async () => {
    const { page } = owner;
    assert.ok(page.url().endsWith(PANEL));
    await page.getByText("João Pereira").first().waitFor();
    await page.getByText("3 no dia").waitFor();
    await page.getByText("(11) 98888-1234").first().waitFor();
    await shot(page, "02_agenda_dono_desktop");
  });
  await check("filtro por profissional fica no endereço", async () => {
    const { page } = owner;
    await page.getByRole("link", { name: "Rafa" }).first().click();
    await page.waitForURL(/profissional=/);
    await page.getByText("1 no dia").waitFor();
    await page.goto(`${BASE}${PANEL}`);
  });
  await check("detalhe abre em modal e o status muda", async () => {
    const { page } = owner;
    await page.getByRole("button", { name: /Carlos Lima/ }).click();
    await dialog(page).getByText("Marcar atendido: como o cliente pagou?").waitFor();
    await shot(page, "03_agenda_modal_desktop");
    await dialog(page).getByRole("button", { name: "Crédito", exact: true }).click();
    await page.locator("li", { hasText: "Carlos Lima" }).getByText("Atendido", { exact: true }).waitFor({ timeout: 10000 });
    await dialog(page).waitFor({ state: "detached", timeout: 5000 });
  });
  await check("atendido mostra como foi pago e o dono corrige", async () => {
    const { page } = owner;
    await page.getByRole("button", { name: /Carlos Lima/ }).click();
    await dialog(page).getByText("Pagamento: Crédito").waitFor();
    await dialog(page).getByRole("button", { name: "Pix", exact: true }).click();
    await dialog(page).waitFor({ state: "detached", timeout: 10000 });
    await page.getByRole("button", { name: /Carlos Lima/ }).click();
    await dialog(page).getByText("Pagamento: Pix").waitFor();
    await dialog(page).getByRole("button", { name: "Crédito", exact: true }).click();
    await dialog(page).waitFor({ state: "detached", timeout: 10000 });
  });
  await check("novo agendamento no balcão e horário ocupado com erro no campo", async () => {
    const { page } = owner;
    const open = async () => {
      await page.getByRole("button", { name: "Novo agendamento" }).click();
      const d = dialog(page);
      await d.locator('input[name="name"]').fill("Pedro Balcão");
      await d.locator('input[name="phone"]').fill("11955551111");
      await d.locator('select[name="service"]').selectOption({ label: /Corte masculino/ as unknown as string }).catch(async () => {
        await d.locator('select[name="service"]').selectOption({ index: 1 });
      });
      await d.locator('select[name="staff"]').selectOption(A.staff1);
      await d.locator('input[name="time"]').fill("15:00");
      await d.getByRole("button", { name: "Agendar" }).click();
    };
    await open();
    await page.locator("li", { hasText: "Pedro Balcão" }).first().waitFor({ timeout: 10000 });
    await open();
    await dialog(page).getByText("Esse horário já está ocupado.").waitFor({ timeout: 10000 });
    assert.equal(await dialog(page).locator('input[name="name"]').inputValue(), "Pedro Balcão", "o que foi digitado continua");
    await dialog(page).getByRole("button", { name: "Fechar" }).click();
  });
  await check("cadastro de produto", async () => {
    const { page } = owner;
    await page.goto(`${BASE}${PANEL}/produtos`);
    await page.getByRole("button", { name: "Novo produto" }).click();
    const d = dialog(page);
    await d.getByRole("button", { name: "Salvar" }).click();
    await d.getByText("Informe o nome.").waitFor({ timeout: 10000 });
    await d.locator('input[name="name"]').fill("Pente de madeira");
    await d.locator('input[name="price"]').fill("19,90");
    await d.locator('input[name="stock"]').fill("4");
    await d.getByRole("button", { name: "Salvar" }).click();
    await page.getByRole("button", { name: /Pente de madeira/ }).waitFor({ timeout: 10000 });
    await shot(page, "04_produtos_desktop");
  });
  await check("venda: soma, baixa estoque e aparece no dia", async () => {
    const { page } = owner;
    await page.goto(`${BASE}${PANEL}/vendas`);
    await page.getByRole("button", { name: "Nova venda" }).click();
    const d = dialog(page);
    await d.locator("select").first().selectOption({ index: 1 });
    await d.locator("select").first().selectOption({ index: 1 });
    await d.getByRole("button", { name: /Registrar venda/ }).waitFor();
    await shot(page, "05_venda_modal_desktop");
    await d.getByRole("button", { name: /Registrar venda/ }).click();
    await page.locator("ul li", { hasText: "2×" }).first().waitFor({ timeout: 10000 });
    await shot(page, "06_vendas_desktop");
  });
  await check("cliente no clube: nome + CPF, sem login; CPF inválido erra no campo", async () => {
    const { page } = owner;
    await page.goto(`${BASE}${PANEL}/clientes`);
    await page.getByRole("button", { name: "Novo cliente" }).click();
    const d = dialog(page);
    await d.locator('input[name="name"]').fill("Marcos Clube");
    await d.locator('input[name="cpf"]').fill("11111111111");
    await d.getByRole("button", { name: "Cadastrar cliente" }).click();
    await d.getByText("CPF inválido.").waitFor({ timeout: 10000 });
    await d.locator('input[name="cpf"]').fill("111.444.777-35");
    await d.locator('select[name="plan"]').selectOption({ index: 1 });
    await shot(page, "07_cliente_modal_desktop");
    await d.getByRole("button", { name: "Cadastrar cliente" }).click();
    await page.getByRole("button", { name: /Marcos Clube/ }).waitFor({ timeout: 10000 });
    await page.getByRole("link", { name: "No clube" }).click();
    await page.waitForURL(/filtro=clube/);
    await page.getByRole("button", { name: /Marcos Clube/ }).waitFor();
    await shot(page, "08_clientes_dono_desktop");
    await page.goto(`${BASE}${PANEL}/clientes?q=Marcos`);
    await page.getByRole("button", { name: /Marcos Clube/ }).click();
    assert.equal(await dialog(page).locator('input[name="cpf"]').inputValue(), "111.444.777-35", "dono vê CPF completo");
  });
  await check("dados da barbearia: cor escura recusada; nome salvo aparece no site", async () => {
    const { page } = owner;
    await page.goto(`${BASE}${PANEL}/barbearia`);
    await page.locator('input[name="color"]').fill("#101010");
    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await page.getByText(/Cor escura demais/).waitFor({ timeout: 10000 });
    await page.locator('input[name="color"]').fill("#d9a441");
    await page.locator('input[name="whatsapp"]').fill("(11) 91234-5678");
    await page.locator('input[name="address"]').fill("Rua das Navalhas, 100");
    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await page.getByText("Dados salvos.").waitFor({ timeout: 10000 });
  });
  await check("foto: arquivo inválido recusado; PNG real sobe e aparece no site", async () => {
    const { page } = owner;
    await page.locator('input[name="photo"]').setInputFiles({ name: "x.png", mimeType: "image/png", buffer: Buffer.from("isto não é imagem") });
    await page.getByRole("button", { name: "Enviar foto" }).click();
    await page.getByText("Use JPG, PNG ou WebP.").waitFor({ timeout: 10000 });
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNkYPhfz0AEYBxVSF+FAAhKDveksOjmAAAAAElFTkSuQmCC",
      "base64",
    );
    await page.locator('input[name="photo"]').setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: png });
    await page.getByRole("button", { name: "Enviar foto" }).click();
    await page.getByText("Foto adicionada.").waitFor({ timeout: 15000 });
    await page.locator('img[alt="Foto da barbearia"]').first().waitFor({ timeout: 10000 });
    await shot(page, "09_barbearia_desktop");
    const pub = await owner.ctx.newPage();
    await pub.goto(`${BASE}/${A.slug}`);
    await pub.getByText("Rua das Navalhas, 100").first().waitFor();
    const ok = await pub.locator('img[alt^="Foto da"]').first().evaluate((el: HTMLImageElement) => el.decode().then(() => el.naturalWidth > 0));
    assert.ok(ok, "foto não carregou no site");
    await pub.close();
  });
  await check("horários: um Salvar, valor persiste; fim antes do início erra", async () => {
    const { page } = owner;
    await page.goto(`${BASE}${PANEL}/horarios?profissional=${A.staff1}`);
    await page.locator('input[name="on_1"]').check();
    await page.locator('input[name="start_1"]').fill("18:00");
    await page.locator('input[name="end_1"]').fill("10:00");
    await page.getByRole("button", { name: "Salvar horários" }).click();
    await page.getByText("O fim precisa ser depois do início.").waitFor({ timeout: 10000 });
    await page.locator('input[name="start_1"]').fill("10:00");
    await page.locator('input[name="end_1"]').fill("16:00");
    await page.getByRole("button", { name: "Salvar horários" }).click();
    await page.getByText("Horários salvos.").waitFor({ timeout: 10000 });
    await page.reload();
    assert.equal(await page.locator('input[name="end_1"]').inputValue(), "16:00");
    await shot(page, "10_horarios_desktop");
  });
  await check("serviços: edita o preço e reflete na lista", async () => {
    const { page } = owner;
    await page.goto(`${BASE}${PANEL}/servicos`);
    await page.getByRole("button", { name: /Corte masculino/ }).click();
    const d = dialog(page);
    await d.locator('input[name="price"]').fill("47,00");
    await d.getByRole("button", { name: "Salvar" }).click();
    await page.locator("li", { hasText: "Corte masculino" }).getByText("47,00").waitFor({ timeout: 10000 });
    await shot(page, "11_servicos_desktop");
  });

  // Conta feita à mão: 1 atendimento de R$ 45,00 no crédito (5%) com comissão de 50% sobre o líquido.
  await check("custos: ajustes salvam e recalculam o mês atual", async () => {
    const { page } = owner;
    await page.goto(`${BASE}${PANEL}/custos`);
    await page.getByText("Mês em andamento.").waitFor();
    await page.getByRole("link", { name: "Ajustes" }).click();
    await page.waitForURL(/parte=ajustes/);
    await page.locator('input[name="credito"]').fill("150");
    await page.getByRole("button", { name: "Salvar ajustes" }).click();
    await page.getByText("De 0 a 100").waitFor({ timeout: 10000 });
    await page.locator('input[name="credito"]').fill("5");
    await page.locator('input[name="pix"]').fill("1");
    await page.locator(`input[name="pct_${A.staff2}"]`).fill("50");
    await page.getByRole("button", { name: "Salvar ajustes" }).click();
    await page.getByText("O mês atual foi recalculado.").waitFor({ timeout: 10000 });
    await page.reload();
    assert.equal(await page.locator('input[name="credito"]').inputValue(), "5");
    await shot(page, "40_custos_ajustes_desktop");
    await page.goto(`${BASE}${PANEL}/custos`);
    // taxa 2,25 + comissão 21,38 (42,75 × 50%) = custo 23,63; lucro 21,37
    await page.locator("main").getByText("R$ 23,63").first().waitFor();
    await page.locator("main").getByText("R$ 21,37").first().waitFor();
  });
  await check("custos: despesa e conta fixa entram na conta", async () => {
    const { page } = owner;
    await page.goto(`${BASE}${PANEL}/custos?parte=despesas`);
    await page.getByRole("button", { name: "Nova conta fixa" }).click();
    let d = dialog(page);
    await d.locator('input[name="name"]').fill("Internet da loja");
    await d.locator('select[name="category"]').selectOption("Internet e telefone");
    await d.locator('input[name="amount"]').fill("10,00");
    await d.locator('input[name="day"]').fill("10");
    await d.getByRole("button", { name: "Salvar" }).click();
    await page.getByRole("button", { name: /Internet da loja.*vence/ }).waitFor({ timeout: 10000 });
    await page.getByRole("button", { name: "Nova despesa" }).click();
    d = dialog(page);
    await d.getByRole("button", { name: "Salvar" }).click();
    await d.getByText("Informe o valor.").waitFor({ timeout: 10000 });
    await shot(page, "41_custos_despesa_modal_desktop");
    await d.locator('input[name="description"]').fill("Lâminas");
    await d.locator('select[name="category"]').selectOption("Produtos de bancada");
    await d.locator('input[name="amount"]').fill("3,00");
    await d.locator('select[name="payment"]').selectOption("pix");
    await d.getByRole("button", { name: "Salvar" }).click();
    await page.getByRole("button", { name: /Lâminas/ }).waitFor({ timeout: 10000 });
    // 23,63 + 3,00 + 10,00 ainda não pagos = 36,63; equilíbrio = teto(10 / 18,37) = 1
    await page.goto(`${BASE}${PANEL}/custos`);
    await page.locator("main").getByText("R$ 36,63").first().waitFor();
    await page.getByText("1 no mês").waitFor();
    await page.goto(`${BASE}${PANEL}/custos?parte=despesas`);
    await page.getByRole("button", { name: /Internet da loja.*vence/ }).click();
    d = dialog(page);
    await d.locator('select[name="payment"]').selectOption("pix");
    await d.getByRole("button", { name: "Registrar pagamento" }).click();
    await page.getByText("Nenhuma conta fixa pendente neste mês.").waitFor({ timeout: 10000 });
    await shot(page, "42_custos_despesas_desktop");
    // Paga deixa de ser pendente e vira despesa: o custo não muda.
    await page.goto(`${BASE}${PANEL}/custos`);
    await page.locator("main").getByText("R$ 36,63").first().waitFor();
  });
  await check("custos: mensalidade recebida entra no ticket", async () => {
    const { page } = owner;
    await page.goto(`${BASE}${PANEL}/custos?parte=mensalidades`);
    await page.getByRole("button", { name: /João Pereira/ }).click();
    const d = dialog(page);
    await d.locator('input[name="amount"]').fill("100,00");
    await d.locator('select[name="payment"]').selectOption("pix");
    await d.locator('select[name="staff"]').selectOption(A.staff2);
    await shot(page, "43_custos_mensalidade_modal_desktop");
    await d.getByRole("button", { name: "Registrar recebimento" }).click();
    await page.locator("li", { hasText: "João Pereira" }).getByText("R$ 100,00").waitFor({ timeout: 10000 });
    await shot(page, "44_custos_mensalidades_desktop");
    // ticket 145,00; custo 36,63 + 1,00 + 49,50 = 87,13
    await page.goto(`${BASE}${PANEL}/custos`);
    await page.locator("main").getByText("R$ 145,00").first().waitFor();
    await page.locator("main").getByText("R$ 87,13").first().waitFor();
    await shot(page, "45_custos_cliente_desktop");
    if (PRINTS) await page.screenshot({ path: `${PRINTS}/46_custos_cliente_inteiro_desktop.png`, fullPage: true });
  });
  await check("custos: mês anterior sem atendimento não quebra nem divide por zero", async () => {
    const { page } = owner;
    await page.getByRole("link", { name: "Mês anterior" }).click();
    await page.getByText("Nenhum atendimento concluído neste mês").waitFor();
    assert.ok(!/NaN|Infinity/.test(await page.locator("main").innerText()));
    await shot(page, "47_custos_mes_vazio_desktop");
  });

  let tempPassword = "";
  await check("dono cria acesso de barbeiro; senha provisória aparece uma vez", async () => {
    const { page } = owner;
    await page.goto(`${BASE}${PANEL}/equipe`);
    await shot(page, "12_equipe_desktop");
    await page.getByRole("button", { name: "Novo acesso" }).click();
    const d = dialog(page);
    await d.locator('input[name="name"]').fill("Novo Barbeiro");
    await d.locator('input[name="email"]').fill("novo@mj.local");
    await d.getByRole("button", { name: "Criar acesso" }).click();
    await d.getByText(/precisa estar ligado/).waitFor({ timeout: 10000 });
    await d.locator('select[name="staff"]').selectOption("b0000000-0000-4000-8000-000000000003");
    await d.getByRole("button", { name: "Criar acesso" }).click();
    await d.getByText("Senha provisória.").waitFor({ timeout: 15000 });
    tempPassword = (await d.locator(".select-all").innerText()).trim();
    assert.ok(tempPassword.length >= 12);
  });
  await check("primeiro acesso obriga a trocar a senha; agenda dele fica correta", async () => {
    const ctx = await browser.newContext({ viewport: MOBILE, locale: "pt-BR" });
    const page = await ctx.newPage();
    await signIn(page, "novo@mj.local", tempPassword);
    await page.waitForURL(/trocar-senha/);
    await page.goto(`${BASE}${PANEL}`);
    assert.ok(page.url().endsWith("/painel/trocar-senha"), "painel não abre antes de trocar");
    await shot(page, "13_trocar_senha_celular");
    await page.fill('input[name="password"]', tempPassword);
    await page.fill('input[name="confirm"]', tempPassword);
    await page.click('button[type="submit"]');
    await page.getByText("diferente da provisória").waitFor({ timeout: 10000 });
    await page.fill('input[name="password"]', "senha-nova-456");
    await page.fill('input[name="confirm"]', "senha-nova-456");
    await page.click('button[type="submit"]');
    await page.waitForURL(new RegExp(`${PANEL}$`), { timeout: 15000 });
    await page.getByText("Nenhum agendamento").waitFor();
    await ctx.close();
  });

  console.log("— barbeiro —");
  const barber = await session(browser, USERS.barbeiroA.email);
  await check("vê só a própria agenda, telefone mascarado, sem colega", async () => {
    const { page } = barber;
    await page.getByText("João Pereira").first().waitFor();
    await page.getByText("(**) *****-1234").first().waitFor();
    const html = await page.content();
    assert.ok(!html.includes(A.phone), "telefone completo no HTML");
    assert.ok(!html.includes("Carlos Lima"), "atendimento do colega no HTML");
    await shot(page, "14_agenda_barbeiro_desktop");
  });
  await check("menu do barbeiro não tem Custos, Produtos, Serviços, Equipe nem Barbearia", async () => {
    const { page } = barber;
    for (const name of ["Custos", "Produtos", "Serviços", "Equipe", "Barbearia"]) {
      assert.equal(await page.getByRole("link", { name, exact: true }).count(), 0, name);
    }
  });
  await check("endereço digitado na mão volta para a agenda", async () => {
    const { page } = barber;
    for (const path of ["custos", "servicos", "equipe", "barbearia", "produtos"]) {
      await page.goto(`${BASE}${PANEL}/${path}`);
      assert.ok(page.url().endsWith(PANEL), `${path}: ${page.url()}`);
    }
  });
  await check("clientes mascarados no HTML inteiro", async () => {
    const { page } = barber;
    await page.goto(`${BASE}${PANEL}/clientes`);
    await page.getByText("João Pereira").waitFor();
    await page.getByText("(**) *****-1234").or(page.getByText("*******1234")).first().waitFor();
    const html = await page.content();
    assert.ok(!html.includes(A.cpf) && !html.includes(A.phone) && !html.includes("529.982.247-25"));
    assert.equal(await page.getByRole("button", { name: "Novo cliente" }).count(), 0);
    await shot(page, "15_clientes_barbeiro_desktop");
  });
  await check("venda sai em nome dele", async () => {
    const { page } = barber;
    await page.goto(`${BASE}${PANEL}/vendas`);
    await page.getByRole("button", { name: "Nova venda" }).click();
    const d = dialog(page);
    assert.equal(await d.locator('select[name="staff"]').count(), 0, "barbeiro não escolhe vendedor");
    await d.locator("select").first().selectOption({ index: 1 });
    await d.getByRole("button", { name: /Registrar venda/ }).click();
    await page.getByText("1 no dia").waitFor({ timeout: 10000 });
  });
  await check("horários: só leitura", async () => {
    const { page } = barber;
    await page.goto(`${BASE}${PANEL}/horarios`);
    await page.getByText(/às/).first().waitFor();
    assert.equal(await page.getByRole("button", { name: "Salvar horários" }).count(), 0);
  });

  console.log("— entre barbearias —");
  await check("dono de A recebe 404 no painel de B", async () => {
    const res = await owner.page.goto(`${BASE}/painel/${B.slug}`);
    assert.equal(res?.status(), 404);
  });
  const ownerB = await session(browser, USERS.donoB.email);
  await check("dono de B cai no painel de B e não vê nada de A", async () => {
    const { page } = ownerB;
    assert.ok(page.url().endsWith(`/painel/${B.slug}`), page.url());
    await page.getByText("Nenhum agendamento").waitFor();
    await page.goto(`${BASE}/painel/${B.slug}/clientes`);
    await page.getByText("Cliente da Navalha").waitFor();
    assert.ok(!(await page.content()).includes("João Pereira"));
    const res = await page.goto(`${BASE}${PANEL}`);
    assert.equal(res?.status(), 404);
    await page.goto(`${BASE}/painel/${B.slug}`);
    await shot(page, "16_agenda_outra_barbearia_desktop");
  });
  await check("gerente vê CPF mascarado e salvar não apaga o CPF", async () => {
    const m = await session(browser, USERS.gerenteA.email);
    const { page } = m;
    await page.goto(`${BASE}${PANEL}/clientes?q=Pereira`);
    await page.getByRole("button", { name: /João Pereira/ }).click();
    const d = dialog(page);
    assert.equal(await d.locator('input[name="cpf"]').inputValue(), "***.***.**7-25");
    assert.equal(await page.getByRole("heading", { name: "Acessos ao sistema" }).count(), 0);
    await d.locator('input[name="notes"]').fill("Prefere manhã");
    await d.getByRole("button", { name: "Salvar" }).click();
    await page.locator("dialog[open]").waitFor({ state: "detached", timeout: 10000 }).catch(() => {});
    await m.ctx.close();
    await owner.page.goto(`${BASE}${PANEL}/clientes?q=Pereira`);
    await owner.page.getByRole("button", { name: /João Pereira/ }).click();
    assert.equal(await dialog(owner.page).locator('input[name="cpf"]').inputValue(), "529.982.247-25");
    assert.equal(await dialog(owner.page).locator('input[name="notes"]').inputValue(), "Prefere manhã");
  });
  await check("gerente não acessa Acessos pela ação do dono (sem botão Novo acesso)", async () => {
    const m = await session(browser, USERS.gerenteA.email);
    await m.page.goto(`${BASE}${PANEL}/equipe`);
    assert.equal(await m.page.getByRole("button", { name: "Novo acesso" }).count(), 0);
    await m.ctx.close();
  });

  console.log("— celular —");
  const phoneOwner = await session(browser, USERS.donoA.email, MOBILE);
  for (const [path, name] of [
    ["", "20_agenda_celular"],
    ["/vendas", "21_vendas_celular"],
    ["/clientes", "22_clientes_celular"],
    ["/produtos", "23_produtos_celular"],
    ["/servicos", "24_servicos_celular"],
    ["/equipe", "25_equipe_celular"],
    ["/horarios", "26_horarios_celular"],
    ["/barbearia", "27_barbearia_celular"],
    ["/custos", "50_custos_cliente_celular"],
    ["/custos?parte=despesas", "51_custos_despesas_celular"],
    ["/custos?parte=mensalidades", "52_custos_mensalidades_celular"],
    ["/custos?parte=ajustes", "53_custos_ajustes_celular"],
  ] as const) {
    await check(`${path || "/agenda"} cabe no celular`, async () => {
      await phoneOwner.page.goto(`${BASE}${PANEL}${path}`);
      await noSideScroll(phoneOwner.page);
      await shot(phoneOwner.page, name);
    });
  }
  await check("horários não vazam do cartão no celular", async () => {
    await phoneOwner.page.goto(`${BASE}${PANEL}/horarios`);
    const card = await phoneOwner.page.locator("main ul").first().boundingBox();
    const input = await phoneOwner.page.locator('input[name="end_1"]').boundingBox();
    assert.ok(card && input && input.x + input.width <= card.x + card.width, "campo passa da borda");
    await shot(phoneOwner.page, "26_horarios_celular");
  });
  await check("modal de venda cabe no celular", async () => {
    await phoneOwner.page.goto(`${BASE}${PANEL}/vendas`);
    await phoneOwner.page.getByRole("button", { name: "Nova venda" }).click();
    await dialog(phoneOwner.page).locator("select").first().selectOption({ index: 1 });
    await noSideScroll(phoneOwner.page);
    await shot(phoneOwner.page, "28_venda_modal_celular");
  });
  await check("forma de pagamento na agenda cabe no celular", async () => {
    await phoneOwner.page.goto(`${BASE}${PANEL}`);
    await phoneOwner.page.getByRole("button", { name: /Bruno Martins/ }).click();
    await dialog(phoneOwner.page).getByRole("button", { name: "Plano do clube" }).waitFor();
    await noSideScroll(phoneOwner.page);
    await shot(phoneOwner.page, "54_agenda_pagamento_celular");
  });
  const phoneBarber = await session(browser, USERS.barbeiroA.email, MOBILE);
  await check("agenda do barbeiro no celular", async () => {
    await noSideScroll(phoneBarber.page);
    await shot(phoneBarber.page, "29_agenda_barbeiro_celular");
  });
  await check("menu recolhido é lembrado depois de recarregar", async () => {
    const { page } = owner;
    await page.goto(`${BASE}${PANEL}`);
    await page.getByRole("button", { name: "Recolher menu" }).click();
    await page.reload();
    await page.getByRole("button", { name: "Abrir menu" }).waitFor({ timeout: 5000 });
    await page.getByRole("button", { name: "Abrir menu" }).click();
  });
  await check("sair encerra a sessão", async () => {
    const { page } = owner;
    await page.getByRole("button", { name: "Sair" }).first().click();
    await page.waitForURL(/\/painel\/entrar/);
    await page.goto(`${BASE}${PANEL}`);
    assert.ok(page.url().endsWith("/painel/entrar"));
  });

  console.log("— o que já existia —");
  await check("site da barbearia não dispara pedido a /admin nem /parceiro (sem popup de senha)", async () => {
    const ctx = await browser.newContext({ viewport: DESKTOP });
    const page = await ctx.newPage();
    const hits: string[] = [];
    page.on("request", (r) => {
      const path = new URL(r.url()).pathname;
      if (/^\/(admin|parceiro)/.test(path)) hits.push(path);
    });
    let popup = false;
    page.on("dialog", () => {
      popup = true;
    });
    await page.goto(`${BASE}/${A.slug}`);
    await page.waitForLoadState("networkidle");
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(800);
    assert.deepEqual(hits, []);
    assert.equal(popup, false);
    await page.getByRole("navigation", { name: "Rodapé" }).getByRole("link", { name: "Entrar" }).waitFor();
    await shot(page, "30_site_barbearia_desktop");
    await ctx.close();
  });
  await check("/admin e /parceiro seguem com Basic Auth", async () => {
    const user = process.env.MJCLUB_ADMIN_USER!;
    const pass = process.env.MJCLUB_ADMIN_PASSWORD!;
    const auth = `Basic ${Buffer.from(`${user}:${pass}`).toString("base64")}`;
    for (const path of ["/admin", "/parceiro"]) {
      const navigate = await rawGet(path, { "Sec-Fetch-Mode": "navigate" });
      assert.equal(navigate.status, 401, path);
      assert.ok(navigate.wwwAuth, `${path} sem pedir senha`);
      const curl = await rawGet(path, {});
      assert.ok(curl.wwwAuth, `${path} sem cabeçalho também pede senha`);
      const quiet = await rawGet(path, { "Sec-Fetch-Mode": "cors" });
      assert.equal(quiet.status, 401, path);
      assert.equal(quiet.wwwAuth, undefined, `${path} abriria popup em pedido de fundo`);
      const ok = await rawGet(path, { Authorization: auth, "Sec-Fetch-Mode": "navigate" });
      assert.notEqual(ok.status, 401, `${path} recusou a senha certa`);
    }
  });
  await check("painel não pede Basic Auth", async () => {
    const res = await fetch(`${BASE}/painel/entrar`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("www-authenticate"), null);
  });
  await check("páginas públicas e redirects", async () => {
    for (const [path, status] of [["/", 200], [`/${A.slug}`, 200], [`/${A.slug}/agendar`, 200], [`/${A.slug}/clube`, 200], ["/agendar", 308], ["/api/health", 200]] as const) {
      const res = await fetch(`${BASE}${path}`, { redirect: "manual" });
      assert.equal(res.status, status, path);
    }
  });
  await check("nenhuma resposta do painel carrega a service role", async () => {
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const body = await (await fetch(`${BASE}/painel/entrar`)).text();
    assert.ok(!body.includes(key) && !body.includes(process.env.SUPABASE_ANON_KEY!));
  });

  await browser.close();
  console.log(`\n${passed} ok, ${failures.length} falha(s)`);
  if (failures.length) {
    failures.forEach((f) => console.log(`  - ${f}`));
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
