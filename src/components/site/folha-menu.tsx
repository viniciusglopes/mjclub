"use client";

/** Lista do menu no celular. Tocar em um item fecha a folha e rola até a seção. */
export function FolhaMenu({ itens }: { itens: { href: string; nome: string }[] }) {
  return (
    <div
      id="menu-celular"
      popover="auto"
      className="no-escuro inset-x-0 bottom-auto top-16 m-0 w-full bg-tinta px-5 py-4 text-creme shadow-2xl"
    >
      <nav aria-label="Menu">
        {itens.map((m) => (
          <a
            key={m.href}
            href={m.href}
            onClick={() => document.getElementById("menu-celular")?.hidePopover()}
            className="titulo block border-b border-creme/15 py-4 text-2xl last:border-0"
          >
            {m.nome}
          </a>
        ))}
      </nav>
    </div>
  );
}
