import Link from "next/link";
import type { Metadata } from "next";

import { Card, PageTitle } from "@/components/ui";
import { getRepository, legacyTenantId } from "@/lib/db";

import { EntrarForm } from "./form";

export const metadata: Metadata = { title: "Entrar" };

export default async function EntrarPage() {
  const tenant = await getRepository(legacyTenantId()).getTenant();

  return (
    <div className="mx-auto max-w-md">
      <PageTitle title="Entrar" subtitle="Seus horários, seu histórico e seu clube em um lugar só." />

      <Card>
        <EntrarForm />
        <ul className="mt-6 space-y-1 border-t border-line pt-4 text-sm text-muted">
          <li>
            <strong className="text-cream">Cliente:</strong> use o celular ou o CPF.
          </li>
          <li>
            <strong className="text-cream">Equipe da barbearia:</strong> use o e-mail e a senha.
          </li>
        </ul>
      </Card>

      <p className="mt-6 text-center text-sm text-muted">
        Primeira vez aqui?{" "}
        <Link href={`/${tenant.slug}/agendar`} className="font-semibold text-gold hover:underline">
          Agende um horário
        </Link>
      </p>
    </div>
  );
}
