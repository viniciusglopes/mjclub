import Link from "next/link";
import type { ReactNode } from "react";

export function PageHead({ title, count, action }: { title: string; count?: string; action?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-baseline gap-3">
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {count ? <span className="text-sm text-muted">{count}</span> : null}
      </div>
      {action}
    </div>
  );
}

/** Filtro à vista: cada chip é um link, então o filtro vive no endereço. */
export function Chips({ items }: { items: { href: string; label: string; active: boolean }[] }) {
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
      {items.map((c) => (
        <Link
          key={c.href + c.label}
          href={c.href}
          className={`shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium ${
            c.active ? "border-gold bg-gold/15 text-gold-soft" : "border-line text-muted hover:text-cream"
          }`}
        >
          {c.label}
        </Link>
      ))}
    </div>
  );
}

export function SearchBox({
  action,
  q,
  placeholder,
  hidden,
}: {
  action: string;
  q: string;
  placeholder: string;
  hidden?: Record<string, string>;
}) {
  return (
    <form action={action} className="min-w-48 flex-1" role="search">
      {Object.entries(hidden ?? {}).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <input
        type="search"
        name="q"
        defaultValue={q}
        placeholder={placeholder}
        aria-label={placeholder}
        className="w-full rounded-lg border border-line bg-surface-2 px-3.5 py-2 text-sm text-cream placeholder:text-muted/60 focus:border-gold focus:outline-none"
      />
    </form>
  );
}

/** Lista de uma linha por item. */
export const rowList = "divide-y divide-line rounded-xl border border-line bg-surface";
export const rowButton =
  "flex w-full items-center gap-3 px-4 py-3 text-left text-sm hover:bg-surface-2 focus-visible:bg-surface-2";
export const addButton =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-gold px-4 py-2.5 text-sm font-semibold text-ink hover:bg-gold-soft";
export const dangerLink = "text-sm font-medium text-muted underline underline-offset-2 hover:text-cream";

export function WhatsappLink({ phone }: { phone: string }) {
  const digits = phone.replace(/\D/g, "");
  const full = digits.startsWith("55") ? digits : `55${digits}`;
  return (
    <a
      href={`https://wa.me/${full}`}
      target="_blank"
      rel="noreferrer"
      aria-label="Abrir conversa no WhatsApp"
      title="WhatsApp"
      className="inline-flex size-7 shrink-0 items-center justify-center rounded-full text-emerald-400 hover:bg-emerald-500/15"
    >
      <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden>
        <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.6-1.2.1-.2 0-.3 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.7.3-.2.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2 0-.1-.2-.2-.5-.3z" />
      </svg>
    </a>
  );
}
