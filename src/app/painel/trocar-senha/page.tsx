import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { currentUser } from "@/lib/painel/session";

import { changePassword } from "../actions";
import { ActionForm, TextField } from "../_ui/form";

// Depende de cookie e de variável lida em tempo de execução: nunca pré-renderizar
// no build, onde a chave do Supabase não existe.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Trocar senha", robots: { index: false } };

export default async function TrocarSenhaPage() {
  const user = await currentUser();
  if (!user) redirect("/painel/entrar");
  const required = Boolean(user.user_metadata?.must_change_password);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-4 py-10">
      <h1 className="mb-2 text-2xl font-bold tracking-tight">{required ? "Crie sua senha" : "Trocar senha"}</h1>
      {required ? <p className="mb-6 text-sm text-muted">A senha que você recebeu vale só para este primeiro acesso.</p> : null}

      <ActionForm action={changePassword} submitLabel="Salvar senha" className="mt-4">
        <TextField name="password" label="Nova senha" type="password" autoComplete="new-password" hint="Ao menos 8 caracteres." />
        <TextField name="confirm" label="Repita a senha" type="password" autoComplete="new-password" />
      </ActionForm>
    </main>
  );
}
