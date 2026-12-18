"use client";

import { useActionState } from "react";

import { Aviso, Campo, classeBotao, classeCampo } from "@/components/site/ui";

import { registrarInteresse, type LeadState } from "./actions";

const initialState: LeadState = { status: "idle", mensagem: "", envio: 0 };

export function LeadForm() {
  const [state, action, pending] = useActionState(registrarInteresse, initialState);

  if (state.status === "ok") {
    return (
      <div className="rounded-3xl bg-tinta p-8 text-creme">
        <p className="titulo text-3xl text-ouro">Cadastro recebido</p>
        <p className="mt-3 text-lg" role="status">
          {state.mensagem}
        </p>
      </div>
    );
  }

  const v = state.valores;

  return (
    // `key` muda a cada envio: com erro, o formulário volta com o que foi digitado.
    <form key={state.envio} action={action} className="grid gap-5 sm:grid-cols-2" noValidate>
      <div className="sm:col-span-2">
        <Campo rotulo="Nome da barbearia">
          <input
            name="nomeBarbearia"
            required
            maxLength={80}
            autoComplete="organization"
            defaultValue={v?.nomeBarbearia}
            className={classeCampo}
            placeholder="Ex.: Barbearia do Zé"
          />
        </Campo>
      </div>

      <Campo rotulo="Seu nome">
        <input
          name="responsavel"
          required
          maxLength={80}
          autoComplete="name"
          defaultValue={v?.responsavel}
          className={classeCampo}
          placeholder="Nome do responsável"
        />
      </Campo>

      <Campo rotulo="WhatsApp com DDD">
        <input
          name="whatsapp"
          required
          inputMode="tel"
          autoComplete="tel"
          defaultValue={v?.whatsapp}
          className={classeCampo}
          placeholder="(11) 98888-0000"
        />
      </Campo>

      <Campo rotulo="Cidade">
        <input
          name="cidade"
          required
          maxLength={80}
          autoComplete="address-level2"
          defaultValue={v?.cidade}
          className={classeCampo}
          placeholder="Ex.: São Paulo, SP"
        />
      </Campo>

      <Campo rotulo="Quantas pessoas vão usar o sistema?" dica="Dono, barbeiros e recepção.">
        <input
          name="usuarios"
          type="number"
          required
          min={1}
          max={200}
          inputMode="numeric"
          defaultValue={v?.usuarios ?? "2"}
          className={classeCampo}
        />
      </Campo>

      {/* Honeypot: fora da tela e fora do Tab. Pessoas não veem; robôs preenchem. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Não preencha este campo
          <input name="site" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>

      {state.status === "erro" ? (
        <div className="sm:col-span-2">
          <Aviso tom="erro">{state.mensagem}</Aviso>
        </div>
      ) : null}

      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className={classeBotao("tinta", "w-full text-lg sm:w-auto")}>
          {pending ? "Enviando…" : "Cadastrar minha barbearia"}
        </button>
        <p className="mt-3">
          Sem compromisso e sem cobrança agora. Usamos seus dados só para falar sobre o MJClub.
        </p>
      </div>
    </form>
  );
}
