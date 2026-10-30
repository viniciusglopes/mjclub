"use client";

import {
  createContext,
  useActionState,
  useContext,
  useEffect,
  useRef,
  useState,
  useTransition,
  type ComponentProps,
  type ReactNode,
} from "react";

import { Alert, Button, inputClass } from "@/components/ui";

export type ActionState = {
  ok: boolean;
  message?: string;
  fields?: Record<string, string>;
  /** Mostrada uma vez só; fica na tela até a pessoa fechar. */
  secret?: string;
  nonce?: number;
};

type ServerAction = (prev: ActionState, data: FormData) => Promise<ActionState>;

const FieldErrors = createContext<Record<string, string>>({});
const ModalControl = createContext<{ close: () => void } | null>(null);

/**
 * Formulário com um único botão de salvar. Erro aparece ao lado do campo e o que
 * foi digitado continua lá: `<form action>` do React limparia os campos ao terminar,
 * por isso o envio é feito à mão.
 */
export function ActionForm({
  action,
  submitLabel,
  children,
  secondary,
  keepOpen = false,
  className = "",
}: {
  action: ServerAction;
  submitLabel: string;
  children: ReactNode;
  secondary?: ReactNode;
  /** Mantém o modal aberto depois de salvar (ex.: senha provisória na tela). */
  keepOpen?: boolean;
  className?: string;
}) {
  const [state, run] = useActionState(action, { ok: false });
  const [pending, start] = useTransition();
  const modal = useContext(ModalControl);
  const handled = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (state.ok && !state.secret && !keepOpen && state.nonce !== handled.current) {
      handled.current = state.nonce;
      modal?.close();
    }
  }, [state, keepOpen, modal]);

  return (
    <form
      className={`space-y-4 ${className}`}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        start(() => run(data));
      }}
    >
      <FieldErrors.Provider value={state.fields ?? {}}>{children}</FieldErrors.Provider>

      {state.message ? <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert> : null}
      {state.secret ? (
        <div className="rounded-lg border border-gold/40 bg-gold/10 px-4 py-3 text-sm">
          <p className="text-muted">Senha provisória. Anote agora: ela não aparece de novo.</p>
          <p className="mt-1 select-all font-mono text-lg font-bold text-gold-soft">{state.secret}</p>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando…" : submitLabel}
        </Button>
        {secondary}
      </div>
    </form>
  );
}

export function FormField({
  name,
  label,
  hint,
  children,
  className = "",
}: {
  name: string;
  label: string;
  hint?: string;
  children?: ReactNode;
  className?: string;
}) {
  const errors = useContext(FieldErrors);
  const error = errors[name];
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-sm font-medium text-cream">{label}</span>
      {children}
      {error ? (
        <span role="alert" className="mt-1.5 block text-xs font-medium text-red-300">
          {error}
        </span>
      ) : hint ? (
        <span className="mt-1.5 block text-xs text-muted">{hint}</span>
      ) : null}
    </label>
  );
}

/** Campo de texto comum. Os atributos seguem direto para o `<input>`. */
export function TextField({
  name,
  label,
  hint,
  className,
  ...input
}: ComponentProps<"input"> & { name: string; label: string; hint?: string }) {
  return (
    <FormField name={name} label={label} hint={hint} className={className}>
      <input name={name} className={inputClass} {...input} />
    </FormField>
  );
}

export function Modal({
  trigger,
  triggerClassName = "",
  title,
  children,
}: {
  trigger: ReactNode;
  triggerClassName?: string;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // O conteúdo só existe com o modal aberto: cada abertura começa do valor salvo.
  const [open, setOpen] = useState(false);
  const close = () => {
    ref.current?.close();
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        className={triggerClassName}
        onClick={() => {
          setOpen(true);
          ref.current?.showModal();
        }}
      >
        {trigger}
      </button>
      <dialog
        ref={ref}
        onClose={() => setOpen(false)}
        className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-line bg-surface p-0 text-cream backdrop:bg-black/70"
      >
        {open ? (
          <div className="p-5 sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-4">
              <h2 className="text-lg font-bold tracking-tight">{title}</h2>
              <button
                type="button"
                aria-label="Fechar"
                onClick={close}
                className="-m-2 p-2 text-xl leading-none text-muted hover:text-cream"
              >
                ×
              </button>
            </div>
            <ModalControl.Provider value={{ close }}>{children}</ModalControl.Provider>
          </div>
        ) : null}
      </dialog>
    </>
  );
}

/** Botão de uma ação só (mudar status, desativar). Erro aparece embaixo dele. */
export function ActionButton({
  action,
  fields,
  label,
  tone = "outline",
}: {
  action: ServerAction;
  fields: Record<string, string>;
  label: string;
  tone?: "outline" | "primary";
}) {
  const [state, setState] = useState<ActionState>({ ok: false });
  const [pending, start] = useTransition();
  const modal = useContext(ModalControl);

  return (
    <span className="inline-flex flex-col gap-1">
      <Button
        type="button"
        variant={tone}
        disabled={pending}
        onClick={() => {
          const data = new FormData();
          Object.entries(fields).forEach(([k, v]) => data.set(k, v));
          // A ação pode sumir com este botão da tela (status mudou, venda cancelada).
          // Por isso o modal fecha aqui, e não num efeito que não rodaria mais.
          start(async () => {
            const result = await action({ ok: false }, data);
            setState(result);
            if (result.ok && !result.secret) modal?.close();
          });
        }}
      >
        {pending ? "Aguarde…" : label}
      </Button>
      {!state.ok && state.message ? (
        <span role="alert" className="text-xs font-medium text-red-300">
          {state.message}
        </span>
      ) : null}
      {state.secret ? (
        <span className="rounded-lg border border-gold/40 bg-gold/10 px-3 py-2 text-xs">
          Senha provisória (não aparece de novo):{" "}
          <span className="select-all font-mono text-sm font-bold text-gold-soft">{state.secret}</span>
        </span>
      ) : null}
    </span>
  );
}
