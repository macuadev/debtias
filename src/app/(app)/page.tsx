import { StatCard } from "@/components/StatCard";
import { SpendChart } from "@/components/SpendChart";
import { getStore } from "@/lib/store";
import { BankIcon } from "@/lib/bank-icons";
import { daysUntilDue, formatDate, formatDaysLeft, formatGs, monthLabel } from "@/lib/money";
import Link from "next/link";
import { connection } from "next/server";

export default async function DashboardPage() {
  await connection();
  const summary = await getStore().getDashboard();
  const label = summary.month
    ? monthLabel(summary.month.year, summary.month.month)
    : "Mes actual";

  return (
    <div className="space-y-8">
      <section className="space-y-2">
        <p className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">Resumen</p>
        <h1 className="font-[family-name:var(--font-display)] text-4xl text-[var(--ink)] sm:text-5xl">
          Debtia
        </h1>
        <p className="max-w-2xl text-[var(--muted)]">
          Vista de {label}: cuánto debés en tarjetas, cuánto falta pagar este mes y cuánto gastaste.
        </p>
      </section>

      {summary.toPay <= 0 && summary.items.length > 0 ? (
        <section className="rounded-2xl bg-[var(--panel)]/80 p-4 ring-1 ring-white/10">
          <p className="text-sm text-[var(--ok)]">
            Ya pagaste las deudas de {label}. Podés planificar el mes siguiente.
          </p>
          <Link href="/proyeccion" className="mt-2 inline-block text-sm text-[var(--ok)] underline">
            Ver proyección del próximo mes
          </Link>
        </section>
      ) : (
        <section className="rounded-2xl bg-[var(--panel)]/80 p-4 ring-1 ring-white/10">
          <p className="text-sm text-[var(--muted)]">
            El mes siguiente se proyecta cuando el mes actual queda en saldo cero.
          </p>
          <Link href="/proyeccion" className="mt-2 inline-block text-sm text-[var(--ok)] underline">
            Ver si ya se puede proyectar
          </Link>
        </section>
      )}

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Deuda en tarjetas" value={formatGs(summary.cardsDebt)} tone="warn" />
        <StatCard label="A pagar este mes" value={formatGs(summary.toPay)} tone="accent" />
        <StatCard label="Ya pagado" value={formatGs(summary.paid)} tone="ok" />
        <StatCard label="Gasto del mes" value={formatGs(summary.spent)} />
        <StatCard label="Salario" value={formatGs(summary.salary)} />
        <StatCard
          label="Neto después de deudas"
          value={formatGs(summary.net)}
          tone={summary.net >= 0 ? "ok" : "warn"}
        />
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-2xl bg-[var(--panel)]/80 p-4 ring-1 ring-white/10">
          <h2 className="mb-3 font-[family-name:var(--font-display)] text-xl">Gasto mensual</h2>
          <SpendChart data={summary.history} />
        </div>
        <div className="rounded-2xl bg-[var(--panel)]/80 p-4 ring-1 ring-white/10">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-[family-name:var(--font-display)] text-xl">Próximos vencimientos</h2>
            <Link href="/deudas" className="text-sm text-[var(--ok)] hover:underline">
              Ver todas
            </Link>
          </div>
          <ul className="space-y-3">
            {summary.upcoming.length === 0 ? (
              <li className="text-sm text-[var(--muted)]">No hay vencimientos pendientes.</li>
            ) : (
              summary.upcoming.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-3 border-b border-white/5 pb-2">
                  <div className="flex items-start gap-2.5">
                    <BankIcon name={item.name} />
                    <div>
                      <p className={`font-medium ${Number(item.remaining_amount) > 0 ? "text-red-200" : ""}`}>
                        {item.name}
                      </p>
                      <p className={`text-xs ${Number(item.remaining_amount) > 0 ? "text-red-400" : "text-[var(--muted)]"}`}>
                        Vence {formatDate(item.due_date)} · {formatDaysLeft(daysUntilDue(item.due_date))}
                      </p>
                    </div>
                  </div>
                  <p className="text-red-400">{formatGs(item.remaining_amount)}</p>
                </li>
              ))
            )}
          </ul>
        </div>
      </section>
    </div>
  );
}
