import { ProjectionPlanner } from "@/components/ProjectionPlanner";
import { getStore } from "@/lib/store";
import { formatGs, monthLabel } from "@/lib/money";
import { connection } from "next/server";
import Link from "next/link";

export default async function ProyeccionPage() {
  await connection();
  const data = await getStore().getProjection();
  const currentLabel = monthLabel(data.projection.currentYear, data.projection.currentMonth);
  const nextLabel = monthLabel(data.projection.targetYear, data.projection.targetMonth);

  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <p className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">Proyección</p>
        <h1 className="font-[family-name:var(--font-display)] text-4xl">{nextLabel}</h1>
        <p className="max-w-3xl text-[var(--muted)]">
          Vista del mes siguiente como si ya hubiera empezado: deudas a pagar, ingresos y lo que queda
          después de cubrir todo.
        </p>
      </section>

      {data.projection.decemberContext ? (
        <section className="rounded-2xl bg-[var(--panel)] p-4 ring-1 ring-white/10">
          <h2 className="font-[family-name:var(--font-display)] text-xl">Cierre de diciembre</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Diciembre junta aguinaldo y sueldo, y suele haber más gasto. La idea es llegar a fin de mes
            con todas las deudas pagadas y, desde ahí, planificar enero con calma: cuánto vas a cobrar,
            cuánto hay que destinar y cuánto te queda.
          </p>
        </section>
      ) : null}

      <section className="rounded-2xl bg-[var(--panel)]/80 p-4 ring-1 ring-white/10">
        {data.projection.currentMonthPaid ? (
          <p className="text-sm text-[var(--ok)]">
            {currentLabel} está cerrado: ya pagaste todas las deudas del mes. La proyección muestra{" "}
            {nextLabel} como mes en curso.
          </p>
        ) : (
          <p className="text-sm text-[var(--warn)]">
            Todavía falta pagar {formatGs(data.projection.currentStillToPay)} en {currentLabel}. La
            proyección asume el mes siguiente con los pagos que ya registraste.{" "}
            <Link href="/deudas" className="underline">
              Ir a deudas
            </Link>
          </p>
        )}
      </section>

      <ProjectionPlanner
        currentMonth={data.currentMonth}
        currentItems={data.currentItems}
        nextMonth={data.nextMonth}
        initialPlan={data.plan}
      />
    </div>
  );
}
