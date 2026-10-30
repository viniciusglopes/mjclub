import Link from "next/link";
import { redirect } from "next/navigation";

import { ROLE_LABEL } from "@/lib/painel/rules";
import { currentUser, myTenants } from "@/lib/painel/session";

import { signOutPanel } from "./actions";

// Depende de cookie e de variável lida em tempo de execução: nunca pré-renderizar
// no build, onde a chave do Supabase não existe.
export const dynamic = "force-dynamic";

/** Um login, uma barbearia: entra direto. Mais de uma: escolhe. */
export default async function PainelIndex() {
  const user = await currentUser();
  if (!user) redirect("/painel/entrar");
  if (user.user_metadata?.must_change_password) redirect("/painel/trocar-senha");

  const tenants = await myTenants();
  if (tenants.length === 1) redirect(`/painel/${tenants[0].slug}`);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10">
      <h1 className="mb-4 text-2xl font-bold tracking-tight">
        {tenants.length ? "Escolha a barbearia" : "Sem barbearia ligada a este login"}
      </h1>
      {tenants.length === 0 ? (
        <p className="mb-4 text-sm text-muted">Peça ao dono da barbearia para liberar o seu acesso.</p>
      ) : (
        <ul className="mb-4 divide-y divide-line rounded-xl border border-line bg-surface">
          {tenants.map((t) => (
            <li key={t.slug}>
              <Link href={`/painel/${t.slug}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface-2">
                <span className="truncate font-semibold">{t.name}</span>
                <span className="shrink-0 text-xs text-muted">{ROLE_LABEL[t.role]}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <form action={signOutPanel}>
        <button type="submit" className="text-sm text-muted underline underline-offset-2 hover:text-cream">
          Sair
        </button>
      </form>
    </main>
  );
}
