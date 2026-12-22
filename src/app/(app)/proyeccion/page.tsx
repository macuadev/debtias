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
  const ready = data.projection.canShowNextMonth;

  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <p className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">Proyección</p>
        <h1 className="font-[family-name:var(--font-display)] text-4xl">
          {ready ? nextLabel : currentLabel}
        </h1>
        <p className="max-w-3xl text-[var(--muted)]">
          {ready
            ? "Vista del mes siguiente como si ya hubiera empezado: deudas a pagar, ingresos y lo que queda después de cubrir todo."
            : `El mes siguiente aparece recién cuando ${currentLabel} queda en saldo cero.`}
        </p>
      </section>

      {data.projection.decemberContext ? (
        <section className="rounded-2xl bg-[var(--panel)] p-4 ring-1 ring-white/10">
          <h2 className="font-[family-name:var(--font-display)] text-xl">Cierre de diciembre</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Diciembre junta aguinaldo y sueldo, y suele haber más gasto. Enero se puede planificar
            cuando diciembre quedó completamente pagado, con saldo cero.
          </p>
        </section>
      ) : null}

      <section className="rounded-2xl bg-[var(--panel)]/80 p-4 ring-1 ring-white/10">
        {ready ? (
          <p className="text-sm text-[var(--ok)]">
            {currentLabel} está cerrado y en saldo cero. La proyección muestra {nextLabel} como mes en
            curso.
          </p>
        ) : (
          <p className="text-sm text-[var(--warn)]">
            {currentLabel} todavía tiene saldo {formatGs(data.projection.currentMonthBalance)}.
            El mes siguiente no se muestra hasta que ese saldo quede en cero.{" "}
            <Link href="/deudas" className="underline">
              Ir a deudas
            </Link>
          </p>
        )}
      </section>

      {ready ? (
        <ProjectionPlanner
          currentMonth={data.currentMonth}
          currentItems={data.currentItems}
          nextMonth={data.nextMonth}
          initialPlan={data.plan}
          history={data.history}
        />
      ) : null}
    </div>
  );
}
