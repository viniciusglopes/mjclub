import { classeSite } from "@/app/fontes";
import { BotaoLink } from "@/components/site/ui";

export default function NotFound() {
  return (
    <main className={`${classeSite} grid min-h-dvh place-items-center bg-ouro! px-5 py-12 text-center`}>
      <div>
        {/* eslint-disable-next-line @next/next/no-img-element -- arquivo já no tamanho certo */}
        <img src="/site/mascote-520.webp" alt="" width={520} height={527} loading="lazy" className="mx-auto w-64" />
        <h1 className="titulo mt-6 text-[clamp(2.4rem,8vw,4rem)]">Essa cadeira está vazia</h1>
        <p className="mx-auto mt-4 max-w-md text-lg leading-snug">
          O endereço não existe ou a barbearia não está mais ativa no MJClub.
        </p>
        <BotaoLink href="/" className="mt-7">
          Ir para o início
        </BotaoLink>
      </div>
    </main>
  );
}
