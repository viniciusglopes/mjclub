import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Alert } from "@/components/ui";
import { currentUser, panelEnv } from "@/lib/painel/session";

import { signIn } from "../actions";
import { ActionForm, TextField } from "../_ui/form";

// Depende de cookie e de variável lida em tempo de execução: nunca pré-renderizar
// no build, onde a chave do Supabase não existe.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Entrar na barbearia", robots: { index: false } };

export default async function EntrarPage() {
  if (await currentUser()) redirect("/painel");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-4 py-10">
      <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-gold">MJCLUB</p>
      <h1 className="mb-6 text-2xl font-bold tracking-tight">Entrar na barbearia</h1>

      {panelEnv() ? (
        <ActionForm action={signIn} submitLabel="Entrar">
          <TextField name="email" label="E-mail" type="email" autoComplete="username" inputMode="email" autoFocus />
          <TextField name="password" label="Senha" type="password" autoComplete="current-password" />
        </ActionForm>
      ) : (
        <Alert tone="info">O acesso da equipe ainda não está ativo neste ambiente.</Alert>
      )}

      <p className="mt-6 text-sm text-muted">
        Esqueceu a senha? Peça uma nova ao dono da barbearia. É o dono quem cria os acessos da equipe.
      </p>
    </main>
  );
}
