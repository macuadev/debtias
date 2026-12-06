import Link from "next/link";
import { BankIcon } from "@/lib/bank-icons";
import { getStore } from "@/lib/store";
import { formatGs, monthLabel } from "@/lib/money";
import { connection } from "next/server";

export default async function HistorialPage({
  searchParams,
}: {
  searchParams: Promise<{ y?: string; m?: string }>;
}) {
  await connection();
  const sp = await searchParams;
  const months = await getStore().listMonths();
  const y = sp.y ? Number(sp.y) : months[0]?.year;
  const m = sp.m ? Number(sp.m) : months[0]?.month;
  const detail =
    y && m ? await getStore().getMonthDetail(y, m) : { month: null, items: [] };

  return (
    <div className="space-y-6">
      <section>
        <h1 className="font-[family-name:var(--font-display)] text-4xl">Historial</h1>
        <p className="mt-2 text-[var(--muted)]">Meses importados desde tu Excel y cierres posteriores.</p>
      </section>

      <div className="flex flex-wrap gap-2">
        {months.map((month) => {
          const active = month.year === y && month.month === m;
          return (
            <Link
              key={month.id}
              href={`/historial?y=${month.year}&m=${month.month}`}
              className={`rounded-full px-3 py-1.5 text-sm ${
                active ? "bg-[var(--accent)] text-white" : "bg-[var(--chip)] text-[var(--muted)]"
              }`}
            >
              {monthLabel(month.year, month.month)}
            </Link>
          );
        })}
      </div>

      {detail.month ? (
        <section className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-[var(--panel)] p-3 ring-1 ring-white/10">
              <p className="text-xs text-[var(--muted)]">Salario</p>
              <p className="text-lg">{formatGs(detail.month.salary)}</p>
            </div>
            <div className="rounded-xl bg-[var(--panel)] p-3 ring-1 ring-white/10">
              <p className="text-xs text-[var(--muted)]">Gasto</p>
              <p className="text-lg">{formatGs(detail.month.spent)}</p>
            </div>
            <div className="rounded-xl bg-[var(--panel)] p-3 ring-1 ring-white/10">
              <p className="text-xs text-[var(--muted)]">A pagar</p>
              <p className="text-lg">{formatGs(detail.month.still_to_pay)}</p>
            </div>
            <div className="rounded-xl bg-[var(--panel)] p-3 ring-1 ring-white/10">
              <p className="text-xs text-[var(--muted)]">Neto</p>
              <p className="text-lg">{formatGs(detail.month.net_total)}</p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl ring-1 ring-white/10">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-[var(--chip)] text-[var(--muted)]">
                <tr>
                  <th className="px-3 py-3">Deuda</th>
                  <th className="px-3 py-3">Cuota</th>
                  <th className="px-3 py-3">Pagado</th>
                  <th className="px-3 py-3">Pendiente</th>
                  <th className="px-3 py-3">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {detail.items.map((item) => (
                  <tr key={item.id} className="border-t border-white/5">
                    <td className="px-3 py-2">
                      <span className="inline-flex items-center gap-2">
                        <BankIcon name={item.name} />
                        {item.name}
                      </span>
                    </td>
                    <td className="px-3 py-2">{formatGs(item.monthly_amount)}</td>
                    <td className="px-3 py-2">{formatGs(item.paid_amount)}</td>
                    <td className="px-3 py-2">{formatGs(item.remaining_amount)}</td>
                    <td className="px-3 py-2">{formatGs(item.total_amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <p className="text-[var(--muted)]">Importá el Excel para ver historial.</p>
      )}
    </div>
  );
}
