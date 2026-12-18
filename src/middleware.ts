import { createServerClient } from "@supabase/ssr";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { PAINEL_NO_AR } from "@/lib/planos-app";

/**
 * Basic Auth nos painéis internos.
 *
 * A POC não tem autenticação de verdade: em `/entrar` qualquer um clica em
 * "sou da equipe" e abre a agenda com telefone dos clientes. Em `localhost`
 * isso era inofensivo; com o site publicado, não. Até entrar o login por OTP
 * (docs/ARCHITECTURE.md §7), estes caminhos ficam atrás de usuário e senha.
 *
 * Só cobre `/admin` e `/parceiro` (`/painel` tem login próprio). Landing, agendamento, clube e a área do
 * membro seguem abertos — é o produto.
 */
export const config = {
  matcher: ["/admin/:path*", "/parceiro/:path*", "/painel/:path*"],
};

/**
 * Compara comparando digests, não os textos.
 *
 * Um `===` sai no primeiro byte diferente, e esse tempo conta caracter a
 * caracter para quem estiver medindo. O SHA-256 também iguala o tamanho, então
 * nem o comprimento da senha vaza.
 */
async function matches(given: string, expected: string): Promise<boolean> {
  const digest = async (v: string) =>
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v)));

  const [a, b] = await Promise.all([digest(given), digest(expected)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

/**
 * Pedido de fundo do Next (prefetch de `<Link>` ou navegação RSC)?
 *
 * 15/09/2026: o rodapé do site da MJ tem links para `/parceiro` e `/admin`. Em
 * produção o `<Link>` pré-carrega o que aparece na tela; o 401 com
 * `WWW-Authenticate` desse fetch fazia o NAVEGADOR abrir a caixa de senha na
 * cara do cliente, só por ele abrir `/mjbarbearia`.
 */
function isBackgroundRequest(request: NextRequest): boolean {
  const h = request.headers;
  // ⚠ `RSC`, `Next-Router-Prefetch` e `?_rsc` NÃO chegam aqui: o Next os tira
  // do pedido antes do middleware (next/dist/server/web/adapter.js,
  // FLIGHT_HEADERS). Quem decide é o `Sec-Fetch-Mode`, que o próprio navegador
  // põe: só `navigate` é abrir a página de verdade. Sem o cabeçalho (curl,
  // navegador antigo) conta como navegação e pede a senha, como antes.
  const mode = h.get("sec-fetch-mode");
  return (
    (mode !== null && mode !== "navigate") ||
    h.get("purpose") === "prefetch" ||
    (h.get("sec-purpose") ?? "").includes("prefetch")
  );
}

/**
 * Para pedido de fundo: 401 SEM `WWW-Authenticate` (o navegador não pergunta
 * nada). Quando a pessoa clica de verdade, o Next cai para a navegação normal
 * da página, e aí a senha é pedida.
 */
function denyQuietly(): NextResponse {
  return new NextResponse("Acesso restrito.", { status: 401 });
}

function askForCredentials(): NextResponse {
  return new NextResponse("Acesso restrito.", {
    status: 401,
    headers: {
      // Só ASCII: cabeçalho HTTP é ByteString, e um caractere acima de 255
      // (um travessão, um acento) faz a resposta estourar com 500.
      "WWW-Authenticate": 'Basic realm="MJCLUB area interna", charset="UTF-8"',
    },
  });
}

/**
 * `/painel` não usa Basic Auth: é o login da equipe. Aqui só se renova o token
 * (Server Component não grava cookie) e se manda para a tela de entrada quem não
 * tem sessão. Quem confere de verdade é `requirePanel`, com `getUser`, e a RLS.
 */
async function panelSession(request: NextRequest): Promise<NextResponse> {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookieOptions: {
      httpOnly: true,
      sameSite: "lax",
      secure: request.headers.get("x-forwarded-proto") === "https",
      path: "/",
    },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data } = await supabase.auth.getSession();
  if (!data.session && request.nextUrl.pathname !== "/painel/entrar") {
    return NextResponse.redirect(new URL("/painel/entrar", request.url));
  }
  return response;
}

export async function middleware(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/painel")) {
    // Fase 2 ainda não publicada (migrations e Auth pendentes): some da internet.
    if (!PAINEL_NO_AR && process.env.NODE_ENV === "production") {
      return new NextResponse("Página não encontrada.", {
        status: 404,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }
    return panelSession(request);
  }

  const user = process.env.MJCLUB_ADMIN_USER;
  const password = process.env.MJCLUB_ADMIN_PASSWORD;

  // Sem credenciais configuradas: em produção fecha, porque a alternativa é
  // servir o painel da barbearia para a internet inteira. Em desenvolvimento
  // libera, para não atrapalhar quem está rodando local.
  if (!user || !password) {
    if (process.env.NODE_ENV === "production") {
      return isBackgroundRequest(request) ? denyQuietly() : askForCredentials();
    }
    return NextResponse.next();
  }

  const header = request.headers.get("authorization");
  if (!header?.startsWith("Basic ")) {
    return isBackgroundRequest(request) ? denyQuietly() : askForCredentials();
  }

  let decoded: string;
  try {
    decoded = atob(header.slice("Basic ".length));
  } catch {
    return askForCredentials();
  }

  // A senha pode conter ":", então só o primeiro separa usuário de senha.
  const separator = decoded.indexOf(":");
  if (separator < 0) return askForCredentials();

  const [okUser, okPassword] = await Promise.all([
    matches(decoded.slice(0, separator), user),
    matches(decoded.slice(separator + 1), password),
  ]);

  return okUser && okPassword ? NextResponse.next() : askForCredentials();
}
