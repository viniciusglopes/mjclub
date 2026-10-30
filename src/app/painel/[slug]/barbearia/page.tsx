/* eslint-disable @next/next/no-img-element -- fotos vêm do bucket do Supabase de cada ambiente */
import { redirect } from "next/navigation";

import { inputClass } from "@/components/ui";
import { canManage } from "@/lib/painel/rules";
import { requirePanel } from "@/lib/painel/session";

import { removePhoto, saveTenant, uploadPhoto } from "../../actions";
import { PageHead } from "../../_ui/bits";
import { ActionButton, ActionForm, FormField, TextField } from "../../_ui/form";

export default async function BarbeariaPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { repo, role, tenant } = await requirePanel(slug);
  if (!canManage(role)) redirect(`/painel/${tenant.slug}`);

  const photos = await repo.listPhotos();

  return (
    <>
      <PageHead title="Barbearia" count={`/${tenant.slug}`} />

      <div className="grid gap-8 lg:grid-cols-2">
        <ActionForm action={saveTenant} submitLabel="Salvar">
          <input type="hidden" name="slug" value={tenant.slug} />
          <TextField name="name" label="Nome" defaultValue={tenant.name} />
          <TextField name="tagline" label="Frase de apresentação" defaultValue={tenant.tagline ?? ""} />
          <TextField name="whatsapp" label="WhatsApp" inputMode="tel" placeholder="(11) 99999-0000" defaultValue={tenant.whatsapp ?? ""} />
          <TextField name="address" label="Endereço" defaultValue={tenant.address ?? ""} />
          <FormField name="color" label="Cor da barbearia" hint="Aparece nos botões e destaques do site.">
            <input type="color" name="color" defaultValue={tenant.brandPrimary} className={`${inputClass} h-11 cursor-pointer p-1`} />
          </FormField>
        </ActionForm>

        <section>
          <h2 className="mb-3 text-sm font-medium">Fotos ({photos.length}/12)</h2>
          {photos.length ? (
            <ul className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {photos.map((p) => (
                <li key={p.id} className="space-y-1.5">
                  <img src={p.url} alt="Foto da barbearia" className="aspect-square w-full rounded-lg border border-line object-cover" />
                  <ActionButton action={removePhoto} fields={{ slug: tenant.slug, id: p.id }} label="Tirar do site" />
                </li>
              ))}
            </ul>
          ) : null}
          <ActionForm action={uploadPhoto} submitLabel="Enviar foto" keepOpen>
            <input type="hidden" name="slug" value={tenant.slug} />
            <FormField name="photo" label="Nova foto" hint="JPG, PNG ou WebP, até 3 MB.">
              <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" className={`${inputClass} cursor-pointer`} />
            </FormField>
          </ActionForm>
        </section>
      </div>
    </>
  );
}
