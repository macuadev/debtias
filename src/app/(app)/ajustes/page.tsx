import { PrefsForm } from "@/components/PrefsForm";
import { PushEnable } from "@/components/PushEnable";
import { getStore, storageMode } from "@/lib/store";
import { connection } from "next/server";

export default async function AjustesPage() {
  await connection();
  const prefs = await getStore().getPrefs();
  const mode = storageMode();

  return (
    <div className="space-y-6">
      <section>
        <h1 className="font-[family-name:var(--font-display)] text-4xl">Ajustes</h1>
        <p className="mt-2 text-[var(--muted)]">
          Notificaciones, PWA y estado del almacenamiento ({mode}).
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-[family-name:var(--font-display)] text-xl">Preferencias</h2>
        <PrefsForm prefs={prefs} />
      </section>

      <section className="space-y-3">
        <h2 className="font-[family-name:var(--font-display)] text-xl">Push / PWA</h2>
        <p className="text-sm text-[var(--muted)]">
          En el celular: abrí el sitio en Chrome/Safari → Instalar app / Agregar a inicio.
          Después activá push acá.
        </p>
        <PushEnable />
      </section>

      <section className="rounded-2xl bg-[var(--panel)] p-4 text-sm text-[var(--muted)] ring-1 ring-white/10">
        <p className="font-medium text-[var(--ink)]">Modo local</p>
        <p className="mt-1">
          Login por defecto: <code>mauri@local</code> / <code>deudas123</code>.
          Cambiá con <code>LOCAL_AUTH_EMAIL</code> y <code>LOCAL_AUTH_PASSWORD</code>.
        </p>
        <p className="mt-2">
          Para publicar: configurá Supabase + Resend + Vercel (ver README) y corré el schema SQL.
        </p>
      </section>
    </div>
  );
}
