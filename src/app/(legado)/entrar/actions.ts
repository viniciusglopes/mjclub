"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import type { ActionState } from "@/app/painel/_ui/form";
import { getRepository, legacyTenantId } from "@/lib/db";
import { onlyDigits } from "@/lib/format";
import { cpfValido } from "@/lib/painel/rules";
import { createSessionClient, panelEnv } from "@/lib/painel/session";
import { setSession } from "@/lib/session";
import type { ClientIdentity } from "@/lib/types";

/** Tentativas por IP: sem isto dá para varrer números até achar um cliente. */
const LIMITE = 10;
const JANELA_MS = 10 * 60_000;
const tentativas = new Map<string, number[]>();

async function passouDoLimite(): Promise<boolean> {
  // O Traefik acrescenta o IP real no FIM da lista; o começo quem manda é o visitante.
  const ip = (await headers()).get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "local";
  const agora = Date.now();
  if (tentativas.size > 5000) tentativas.clear();
  const recentes = (tentativas.get(ip) ?? []).filter((t) => agora - t < JANELA_MS);
  recentes.push(agora);
  tentativas.set(ip, recentes);
  return recentes.length > LIMITE;
}

/** `pede`: a tela mostra o campo de confirmação com esta pergunta. */
export type EntrarState = ActionState & { pede?: string };

const erro = (message: string): ActionState => ({ ok: false, message });

/** Um Entrar só: e-mail abre o painel da equipe; celular ou CPF abre a conta do cliente. */
export async function entrar(_: ActionState, data: FormData): Promise<EntrarState> {
  const id = String(data.get("identificacao") ?? "").trim();
  if (!id) return { ok: false, fields: { identificacao: "Informe seu celular, CPF ou e-mail." } };
  if (await passouDoLimite()) return erro("Muitas tentativas. Espere alguns minutos e tente de novo.");

  return id.includes("@") ? entrarEquipe(id, String(data.get("password") ?? "")) : entrarCliente(id, onlyDigits(String(data.get("confirmacao") ?? "")));
}

async function entrarEquipe(id: string, password: string): Promise<ActionState> {
  const email = id.toLowerCase();
  if (!z.string().email().safeParse(email).success) {
    return { ok: false, fields: { identificacao: "Informe um e-mail válido." } };
  }
  if (!password) return { ok: false, fields: { password: "Informe a senha." } };
  if (!panelEnv()) return erro("O acesso da equipe não está ativo neste ambiente.");

  const { error } = await (await createSessionClient()).auth.signInWithPassword({ email, password });
  // Mesma resposta para e-mail inexistente e senha errada.
  if (error) return erro("E-mail ou senha incorretos.");
  redirect("/painel");
}

async function entrarCliente(id: string, confirmacao: string): Promise<EntrarState> {
  let digits = onlyDigits(id);
  if (/^55\d{10,11}$/.test(digits)) digits = digits.slice(2);
  const podeSerCelular = /^[1-9]\d{9,10}$/.test(digits);
  const podeSerCpf = cpfValido(digits);
  if (!podeSerCelular && !podeSerCpf) {
    return { ok: false, fields: { identificacao: "Confira o número: celular com DDD ou CPF completo." } };
  }

  // Celular e CPF têm 11 dígitos: procura como celular e depois como CPF.
  const repo = getRepository(legacyTenantId());
  let cliente: ClientIdentity | null = null;
  let porCelular = false;
  if (podeSerCelular) {
    cliente = await repo.findClient({ phone: digits });
    porCelular = cliente !== null;
  }
  if (!cliente && podeSerCpf) cliente = await repo.findClient({ cpf: digits });
  if (!cliente) {
    return erro("Não achamos esse número aqui. Use o celular do seu agendamento ou fale com a barbearia.");
  }

  // Saber o celular de alguém não pode abrir a conta dele: quem entra por um dado
  // confirma os 4 últimos números do outro.
  const outro = porCelular ? cliente.cpf : cliente.phone;
  if (!outro) {
    return erro("Seu cadastro está incompleto. Peça à barbearia para completar com celular e CPF.");
  }
  const pede = `4 últimos números do seu ${porCelular ? "CPF" : "celular"}`;
  if (!confirmacao) return { ok: false, pede };
  if (confirmacao !== outro.slice(-4)) {
    return { ok: false, pede, fields: { confirmacao: "Não confere com o cadastro." } };
  }

  // O CPF serve só para conferir: não vai para o cookie.
  const { fullName, phone, profileId, customerId } = cliente;
  await setSession({ kind: "client", fullName, phone, profileId, customerId });
  redirect("/minha-conta");
}
