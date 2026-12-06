import { AddDebtForm } from "@/components/AddDebtForm";
import { DebtsTable } from "@/components/DebtsTable";
import { SalaryForm } from "@/components/SalaryForm";
import { getStore } from "@/lib/store";
import { formatGs, monthLabel } from "@/lib/money";
import { connection } from "next/server";

export default async function DeudasPage() {
  await connection();
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const store = getStore();
  const { month: m, items } = await store.getMonthDetail(year, month);
  const sorted = [...items].sort((a, b) => {
    const da = a.due_date || "9999";
    const db = b.due_date || "9999";
    return da.localeCompare(db);
  });

  return (
    <div className="space-y-6">
      <section>
        <p className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">Mes actual</p>
        <h1 className="font-[family-name:var(--font-display)] text-4xl">{monthLabel(year, month)}</h1>
        <p className="mt-2 text-[var(--muted)]">
          Registrá cuánto tenés que pagar y cuánto ya pagaste. Pendiente:{" "}
          <span className="text-[var(--warn)]">{formatGs(m?.still_to_pay ?? 0)}</span>
        </p>
      </section>

      <SalaryForm year={year} month={month} salary={m?.salary ?? 0} />
      <DebtsTable items={sorted} />
      <AddDebtForm year={year} month={month} />
    </div>
  );
}
