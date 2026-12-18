"use client";

import { useState } from "react";

import { Campo, classeCampo } from "./ui";

const RAMOS = [
  "Restaurante",
  "Academia",
  "Ótica",
  "Cafeteria",
  "Oficina ou estética automotiva",
  "Moda e calçados",
  "Saúde e bem-estar",
  "Outro",
];

const VAZIO = { empresa: "", ramo: "", destaque: "", beneficio: "", regra: "", cidade: "" };
type Dados = typeof VAZIO;

/**
 * A empresa escreve o benefício e vê o cupom como ele aparece no app. O envio
 * é pelo WhatsApp dela: a tabela de interessados é de barbearias e exige o
 * número de usuários do sistema, então um parceiro ali seria dado falso.
 *
 * `whatsapp` vem de `MJCLUB_WHATSAPP_PARCEIROS`. Sem ele, o WhatsApp abre com a
 * mensagem pronta para a pessoa escolher o contato.
 */
export function MonteBeneficio({ whatsapp }: { whatsapp: string | null }) {
  const [d, setD] = useState<Dados>(VAZIO);
  const [erro, setErro] = useState<{ campo: keyof Dados; texto: string } | null>(null);

  const campo = (nome: keyof Dados) => ({
    name: nome,
    value: d[nome],
    "aria-invalid": erro?.campo === nome || undefined,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setD((v) => ({ ...v, [nome]: e.target.value }));
      if (erro?.campo === nome) setErro(null);
    },
  });

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const faltas: [keyof Dados, string][] = [
      ["empresa", "Escreva o nome da empresa."],
      ["ramo", "Escolha o ramo."],
      ["beneficio", "Escreva o benefício."],
      ["cidade", "Escreva a cidade."],
    ];
    const falta = faltas.find(([c]) => d[c].trim() === "");
    if (falta) {
      setErro({ campo: falta[0], texto: falta[1] });
      (e.currentTarget.elements.namedItem(falta[0]) as HTMLElement | null)?.focus();
      return;
    }
    const linhas = [
      "Olá! Quero ser parceiro do MJClub.",
      `Empresa: ${d.empresa.trim()} (${d.ramo})`,
      `Cidade: ${d.cidade.trim()}`,
      `Benefício: ${d.beneficio.trim()}`,
      d.destaque.trim() && `Destaque: ${d.destaque.trim()}`,
      d.regra.trim() && `Regra: ${d.regra.trim()}`,
    ].filter(Boolean);
    const url = `https://wa.me/${whatsapp ?? ""}?text=${encodeURIComponent(linhas.join("\n"))}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  const msg = (nome: keyof Dados) => (erro?.campo === nome ? erro.texto : undefined);

  return (
    <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
      <form onSubmit={enviar} noValidate className="grid content-start gap-5 sm:grid-cols-2">
        <Campo rotulo="Nome da empresa" erro={msg("empresa")}>
          <input {...campo("empresa")} maxLength={50} autoComplete="organization" className={classeCampo} />
        </Campo>
        <Campo rotulo="Ramo" erro={msg("ramo")}>
          <select {...campo("ramo")} className={classeCampo}>
            <option value="">Escolha</option>
            {RAMOS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </Campo>
        <Campo rotulo="O que você oferece" erro={msg("beneficio")} className="sm:col-span-2">
          <input
            {...campo("beneficio")}
            maxLength={70}
            placeholder="Ex.: 10% de desconto no almoço"
            className={classeCampo}
          />
        </Campo>
        <Campo rotulo="Destaque (opcional)">
          <input {...campo("destaque")} maxLength={18} placeholder="Ex.: 10% OFF" className={classeCampo} />
        </Campo>
        <Campo rotulo="Cidade" erro={msg("cidade")}>
          <input {...campo("cidade")} maxLength={60} autoComplete="address-level2" className={classeCampo} />
        </Campo>
        <Campo rotulo="Regra (opcional)" className="sm:col-span-2">
          <input
            {...campo("regra")}
            maxLength={90}
            placeholder="Ex.: de segunda a quinta, um uso por visita"
            className={classeCampo}
          />
        </Campo>
        <div className="sm:col-span-2">
          <button
            type="submit"
            className="w-full rounded-full bg-tinta px-7 py-4 text-lg font-semibold text-creme transition-colors hover:bg-carvao sm:w-auto"
          >
            Enviar proposta pelo WhatsApp
          </button>
          <p className="mt-3 text-tinta/80">
            {whatsapp
              ? "Abre o seu WhatsApp com a mensagem pronta para o MJClub."
              : "Abre o seu WhatsApp com a mensagem pronta. Envie para quem apresentou o MJClub a você."}
          </p>
        </div>
      </form>

      <div aria-live="polite" className="palco self-center">
        <div className="[filter:drop-shadow(0_22px_24px_rgb(70_40_0/0.35))] lg:[transform:rotateY(-14deg)_rotateX(5deg)]">
          <div className="cupom rounded-2xl bg-tinta text-creme [--picote:64%]">
            <div className="flex min-h-56 flex-col justify-center px-8 pb-8 pt-9 sm:px-10">
              <p className="text-base text-nevoa">{d.empresa || "Sua empresa"}</p>
              <p className="titulo mt-2 break-words text-[clamp(1.9rem,7vw,2.7rem)] text-ouro">
                {d.beneficio || "Seu benefício aparece aqui"}
              </p>
              {d.destaque ? (
                <p className="mt-4 self-start rounded-full bg-ouro px-4 py-1.5 font-bold text-tinta">
                  {d.destaque}
                </p>
              ) : null}
            </div>
            <div className="mx-6 border-t-2 border-dashed border-creme/30" />
            <div className="min-h-32 px-8 py-6 sm:px-10">
              <p className="leading-snug">{d.regra || "A regra que você definir."}</p>
              <p className="mt-2 text-nevoa">{[d.ramo, d.cidade].filter(Boolean).join(", ") || "Ramo e cidade"}</p>
            </div>
          </div>
        </div>
        <p className="mt-6 text-center text-tinta/80">Prévia do seu cupom. Nada é publicado agora.</p>
      </div>
    </div>
  );
}
