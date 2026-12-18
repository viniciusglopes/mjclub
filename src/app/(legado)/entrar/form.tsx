"use client";

import { useState } from "react";

import { ActionForm, TextField, type ActionState } from "@/app/painel/_ui/form";

import { entrar } from "./actions";

/** A senha só aparece para quem digita e-mail: cliente entra com celular ou CPF. */
export function EntrarForm() {
  const [equipe, setEquipe] = useState(false);
  const [pede, setPede] = useState<string>();

  async function enviar(prev: ActionState, data: FormData): Promise<ActionState> {
    const r = await entrar(prev, data);
    setPede(r?.pede);
    return r;
  }

  return (
    <div
      onInput={(e) => {
        const campo = e.target as HTMLInputElement;
        if (campo.name !== "identificacao") return;
        setEquipe(/[a-z@]/i.test(campo.value));
        setPede(undefined);
      }}
    >
      <ActionForm action={enviar} submitLabel={pede ? "Confirmar e entrar" : "Entrar"}>
        <TextField
          name="identificacao"
          label="Celular, CPF ou e-mail"
          autoComplete="username"
          autoCapitalize="none"
          placeholder="(31) 99999-0000"
          autoFocus
        />
        {equipe ? (
          <TextField name="password" label="Senha" type="password" autoComplete="current-password" />
        ) : null}
        {pede && !equipe ? (
          <TextField name="confirmacao" label={pede} inputMode="numeric" maxLength={4} autoComplete="off" autoFocus />
        ) : null}
      </ActionForm>
    </div>
  );
}
