"use client";

import { useRef, useState } from "react";

const TELAS = [
  {
    id: "carteirinha",
    nome: "Carteirinha",
    titulo: "Seu lugar no clube, no bolso",
    texto: "Nome, código de membro, plano e validade. Abriu, mostrou, pronto.",
  },
  {
    id: "beneficios",
    nome: "Benefícios",
    titulo: "Tudo o que você pode usar agora",
    texto: "Cada benefício mostra a empresa, a regra e quantas vezes você ainda pode usar.",
  },
  {
    id: "codigo",
    nome: "Código",
    titulo: "Um código para cada uso",
    texto: "Você gera na hora e mostra no balcão. A empresa confere e o código não vale duas vezes.",
  },
  {
    id: "agendar",
    nome: "Agenda",
    titulo: "Horário marcado sem mandar mensagem",
    texto: "Escolha o serviço, o profissional e um horário que está livre de verdade.",
  },
] as const;

export function TelasApp({ children }: { children: React.ReactNode }) {
  const [atual, setAtual] = useState(0);
  const abas = useRef<(HTMLButtonElement | null)[]>([]);
  const tela = TELAS[atual];

  function irPara(i: number) {
    const n = (i + TELAS.length) % TELAS.length;
    setAtual(n);
    abas.current[n]?.focus();
  }

  return (
    <div className="grid items-center gap-x-16 gap-y-8 lg:grid-cols-[1.05fr_0.95fr]">
      <div>
      {children}
      <div
        role="tablist"
        aria-label="Telas do app"
        className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-1 lg:gap-0"
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowDown") irPara(atual + 1);
          else if (e.key === "ArrowLeft" || e.key === "ArrowUp") irPara(atual - 1);
          else return;
          e.preventDefault();
        }}
      >
        {TELAS.map((t, i) => {
          const ativa = i === atual;
          return (
            <button
              key={t.id}
              ref={(el) => {
                abas.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`aba-${t.id}`}
              aria-selected={ativa}
              aria-controls="painel-telas"
              tabIndex={ativa ? 0 : -1}
              onClick={() => setAtual(i)}
              className={`rounded-full px-4 py-3 text-center transition-colors lg:rounded-none lg:border-t lg:border-creme/20 lg:px-0 lg:py-6 lg:text-left ${
                ativa
                  ? "bg-ouro text-tinta lg:bg-transparent lg:text-ouro"
                  : "bg-carvao text-nevoa hover:text-creme lg:bg-transparent"
              }`}
            >
              <span className="text-base font-semibold lg:hidden">{t.nome}</span>
              <span className="titulo hidden text-3xl lg:block">{t.titulo}</span>
              <span
                className={`mt-2 hidden max-w-md text-lg leading-snug text-nevoa ${ativa ? "lg:block" : ""}`}
              >
                {t.texto}
              </span>
            </button>
          );
        })}
      </div>
      </div>

      <div id="painel-telas" role="tabpanel" aria-labelledby={`aba-${tela.id}`}>
        <div className="mb-8 min-h-32 lg:hidden">
          <p className="titulo text-3xl text-ouro">{tela.titulo}</p>
          <p className="mt-3 text-lg leading-snug text-nevoa">{tela.texto}</p>
        </div>
        <div className="palco relative isolate mx-auto w-[min(64vw,330px)]">
          <div
            aria-hidden
            className="absolute left-1/2 top-1/2 -z-10 aspect-square w-[min(88vw,540px)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-ouro"
          />
          <div className="fone-giro" data-lado={atual % 2 ? "par" : "impar"}>
            <div className="fone aspect-[390/812]">
              {/* eslint-disable-next-line @next/next/no-img-element -- arquivo já no tamanho certo */}
              <img
                src={`/site/tela-${tela.id}.webp`}
                alt={`Tela do app: ${tela.nome}. ${tela.texto}`}
                width={585}
                height={1218}
                loading="lazy"
                className="fone-tela"
              />
            </div>
          </div>
        </div>
        <p className="mt-12 text-center text-sm text-nevoa">Tela real do app, com dados de exemplo.</p>
      </div>
    </div>
  );
}
