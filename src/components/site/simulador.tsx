"use client";

import { useState } from "react";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const PAPEIS = [
  { id: "donos", nome: "Donos", min: 1 },
  { id: "barbeiros", nome: "Barbeiros", min: 0 },
  { id: "recepcao", nome: "Recepção", min: 0 },
] as const;

type Papel = (typeof PAPEIS)[number]["id"];

/** Quanto fica por mês, pela equipe que vai ter login. */
export function Simulador({ precoPorUsuario }: { precoPorUsuario: number }) {
  const [equipe, setEquipe] = useState<Record<Papel, number>>({ donos: 1, barbeiros: 2, recepcao: 1 });
  const pessoas = equipe.donos + equipe.barbeiros + equipe.recepcao;

  const mudar = (id: Papel, min: number, passo: number) =>
    setEquipe((e) => ({ ...e, [id]: Math.min(50, Math.max(min, e[id] + passo)) }));

  return (
    <div className="rounded-3xl bg-creme p-6 text-tinta sm:p-9">
      <h3 className="titulo text-3xl">Quanto fica na sua barbearia</h3>
      <ul className="mt-6">
        {PAPEIS.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-4 border-b border-areia py-3">
            <span className="text-lg font-medium">{p.nome}</span>
            <span className="flex items-center gap-1">
              <Passo
                rotulo={`Tirar um de ${p.nome.toLowerCase()}`}
                disabled={equipe[p.id] <= p.min}
                onClick={() => mudar(p.id, p.min, -1)}
              >
                −
              </Passo>
              <span className="w-10 text-center text-xl font-bold tabular-nums">{equipe[p.id]}</span>
              <Passo rotulo={`Somar um em ${p.nome.toLowerCase()}`} onClick={() => mudar(p.id, p.min, 1)}>
                +
              </Passo>
            </span>
          </li>
        ))}
      </ul>
      <div aria-live="polite" className="mt-7">
        <p className="titulo text-[clamp(2.9rem,11vw,4.6rem)] tabular-nums">{brl(pessoas * precoPorUsuario)}</p>
        <p className="mt-2 text-lg text-fumo">
          por mês, com {pessoas} {pessoas === 1 ? "pessoa" : "pessoas"} na equipe usando o sistema
        </p>
      </div>
    </div>
  );
}

function Passo({
  rotulo,
  children,
  ...props
}: { rotulo: string; children: string } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-label={rotulo}
      className="grid size-11 place-items-center rounded-full border-2 border-tinta text-2xl font-semibold leading-none transition-colors hover:bg-tinta hover:text-creme disabled:border-areia disabled:text-areia disabled:hover:bg-transparent"
      {...props}
    >
      {children}
    </button>
  );
}
