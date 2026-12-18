"use client";

import { useEffect, useRef } from "react";

const MASCOTE = "/site/mascote-1000.webp";
const TELA = "/site/tela-carteirinha.webp";

/** GPU de verdade? Renderizador por software trava o celular da pessoa. */
function temGpu(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return false;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const nome = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return !/swiftshader|llvmpipe|software|basic render/i.test(nome);
  } catch {
    return false;
  }
}

/**
 * Mascote, celular e carteirinha. O servidor entrega a versão em CSS 3D; o
 * three.js só é baixado depois, se houver GPU e a pessoa não economizar dados.
 * `?3d` na URL força a cena (para conferência e prints).
 */
export function CenaAbertura() {
  const caixa = useRef<HTMLDivElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const forcar = new URLSearchParams(location.search).has("3d");
    const economiza = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (!forcar && (economiza || !temGpu())) return;

    let parar: (() => void) | undefined;
    let saiu = false;
    const carregar = async () => {
      const { iniciar } = await import("../cena/cena3d");
      if (saiu || !tela.current || !caixa.current) return;
      const letra = getComputedStyle(caixa.current).getPropertyValue("--fonte-titulo") || "Georgia, serif";
      parar = iniciar(tela.current, {
        mascote: MASCOTE,
        tela: TELA,
        letra,
        parado: matchMedia("(prefers-reduced-motion: reduce)").matches,
        aoPronto: () => caixa.current?.setAttribute("data-3d", "ligado"),
      });
    };
    const espera = window.setTimeout(() => void carregar().catch(() => {}), forcar ? 0 : 350);
    return () => {
      saiu = true;
      clearTimeout(espera);
      parar?.();
    };
  }, []);

  return (
    <div
      ref={caixa}
      className="cena h-full w-full"
      role="img"
      aria-label="O mascote do MJClub, um barbeiro de boina e bigode, ao lado de um celular com a carteirinha do clube"
    >
      <div className="cena-css" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element -- arquivo já no tamanho certo */}
        <img src={MASCOTE} alt="" width={1000} height={1014} fetchPriority="high" className="cena-mascote" />
        <div className="cena-fone fone">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={TELA} alt="" width={585} height={1218} className="fone-tela" />
        </div>
        <div className="cena-carteira">
          <Carteirinha />
        </div>
      </div>
      <canvas ref={tela} aria-hidden />
    </div>
  );
}

/** Cartão do clube em HTML, igual ao da cena 3D. */
export function Carteirinha() {
  return (
    <div className="relative aspect-[1.585] overflow-hidden rounded-[6%/9%] bg-tinta text-creme shadow-[0_0_0_2px_#d79a2b,0_16px_28px_rgb(20_12_0/0.4)] [container-type:inline-size]">
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(45deg, transparent 76%, #edb23e 76% 80%, #f3ead6 80% 84%, transparent 84% 88%, #edb23e 88% 92%, transparent 92%)",
        }}
      />
      <p className="titulo absolute left-[7%] top-[10%] text-[10cqw] text-ouro">MJClub</p>
      <p className="absolute left-[7%] top-[28%] text-[4cqw]">Clube de benefícios</p>
      <p className="titulo absolute bottom-[22%] left-[7%] text-[8cqw]">João Pereira</p>
      <p className="absolute bottom-[10%] left-[7%] text-[4.2cqw] font-semibold tracking-wider text-nevoa">
        MJ-7K42-9QX
      </p>
      <p className="absolute bottom-[10%] right-[7%] text-[3.6cqw] text-nevoa">exemplo</p>
    </div>
  );
}
