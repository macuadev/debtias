"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { Month, MonthItem } from "@/lib/types";
import { BankIcon } from "@/lib/bank-icons";
import { formatAmount, formatDate, formatGs, maskAmountInput, monthLabel, parseAmount } from "@/lib/money";
import {
  projectNextMonth,
  type HistorySpend,
  type ProjectionPlan,
} from "@/lib/projection";
import { StatCard } from "@/components/StatCard";

function kindLabel(kind: string) {
  if (kind === "card") return "tarjeta";
  if (kind === "subscription") return "suscripción";
  if (kind === "loan") return "préstamo";
  return kind;
}

function LoanPlanFields({
  extraInstallments,
  customAmount,
  baseMonthlyAmount,
  cuotaAfterPlan,
  onExtra,
  onCustom,
}: {
  extraInstallments: number;
  customAmount: number | null;
  baseMonthlyAmount: number;
  cuotaAfterPlan: number | null;
  onExtra: (value: number) => void;
  onCustom: (value: number | null) => void;
}) {
  return (
    <div className="space-y-2">
      <label className="block text-xs text-[var(--muted)]">
        Cuotas extra a pagar
        <input
          type="number"
          min={0}
          max={36}
          className="mt-1 block w-24 rounded-md border border-white/10 bg-black/20 px-2 py-1 text-[var(--ink)]"
          value={extraInstallments}
          onChange={(e) => onExtra(Math.max(0, Number(e.target.value) || 0))}
        />
      </label>
      <label className="block text-xs text-[var(--muted)]">
        O monto fijo
        <input
          inputMode="numeric"
          className="mt-1 block w-32 rounded-md border border-white/10 bg-black/20 px-2 py-1 text-[var(--ink)]"
          value={customAmount ? formatAmount(customAmount) : ""}
          placeholder={formatAmount(baseMonthlyAmount)}
          onChange={(e) => {
            const raw = maskAmountInput(e.target.value);
            onCustom(raw ? parseAmount(raw) : null);
          }}
        />
      </label>
      {cuotaAfterPlan != null ? (
        <p className="text-xs text-[var(--muted)]">Cuota posterior: {formatGs(cuotaAfterPlan)}</p>
      ) : null}
    </div>
  );
}

export function ProjectionPlanner({
  currentMonth,
  currentItems,
  nextMonth,
  initialPlan,
  history,
}: {
  currentMonth: Month | null;
  currentItems: MonthItem[];
  nextMonth: Month | null;
  initialPlan: ProjectionPlan;
  history: HistorySpend[];
}) {
  const router = useRouter();
  const [plan, setPlan] = useState<ProjectionPlan>(initialPlan);
  const [salaryInput, setSalaryInput] = useState(
    formatAmount(initialPlan.incomeSalary ?? nextMonth?.salary ?? currentMonth?.salary ?? 0),
  );
  const [extraInput, setExtraInput] = useState(formatAmount(initialPlan.incomeExtra || 0));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [horizon, setHorizon] = useState(4);
  const [savingsInput, setSavingsInput] = useState(formatAmount(initialPlan.savingsMonthly || 0));
  const [spendingInput, setSpendingInput] = useState(
    initialPlan.spendingMonthly == null ? "" : formatAmount(initialPlan.spendingMonthly),
  );

  const projection = useMemo(
    () =>
      projectNextMonth({
        currentMonth,
        currentItems,
        nextMonth,
        plan: {
          ...plan,
          incomeSalary: parseAmount(salaryInput),
          incomeExtra: parseAmount(extraInput),
          savingsMonthly: parseAmount(savingsInput),
          spendingMonthly: spendingInput ? parseAmount(spendingInput) : null,
        },
        history,
        horizon,
      }),
    [currentMonth, currentItems, nextMonth, plan, salaryInput, extraInput, savingsInput, spendingInput, history, horizon],
  );

  function loanPlan(key: string) {
    return plan.loans[key] ?? { extraInstallments: 0, customAmount: null };
  }

  function updateLoan(key: string, patch: Partial<{ extraInstallments: number; customAmount: number | null }>) {
    setPlan((prev) => ({
      ...prev,
      loans: {
        ...prev.loans,
        [key]: { ...(prev.loans[key] ?? { extraInstallments: 0, customAmount: null }), ...patch },
      },
    }));
  }

  async function save() {
    setSaving(true);
    setMessage("");
    const payload: ProjectionPlan = {
      ...plan,
      incomeSalary: parseAmount(salaryInput),
      incomeExtra: parseAmount(extraInput),
      savingsMonthly: parseAmount(savingsInput),
      spendingMonthly: spendingInput ? parseAmount(spendingInput) : null,
    };
    const res = await fetch("/api/projection", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setSaving(false);
    if (!res.ok) {
      const data = await res.json();
      setMessage(data.error || "No se pudo guardar la proyección");
      return;
    }
    setPlan(payload);
    setMessage("Proyección guardada");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="A destinar el próximo mes"
          value={formatGs(projection.toAllocate)}
          hint="Suma de cuotas y suscripciones proyectadas"
          tone="accent"
        />
        <StatCard
          label="Ingresos a cobrar"
          value={formatGs(projection.incomeTotal)}
          hint="Salario y otros ingresos del mes siguiente"
        />
        <StatCard
          label="Deuda proyectada"
          value={formatGs(projection.debtsTotal)}
          hint="Saldo que sigue vivo al empezar el mes"
          tone="warn"
        />
        <StatCard
          label="Queda después de pagar"
          value={formatGs(projection.leftover)}
          hint="Ingresos menos lo que hay que destinar"
          tone={projection.leftover >= 0 ? "ok" : "warn"}
        />
      </section>

      <section className="grid gap-3 rounded-2xl bg-[var(--panel)] p-4 ring-1 ring-white/10 sm:grid-cols-2">
        <label className="text-sm text-[var(--muted)]">
          Salario del mes siguiente
          <input
            inputMode="numeric"
            className="mt-1 block w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-[var(--ink)]"
            value={salaryInput}
            onChange={(e) => setSalaryInput(maskAmountInput(e.target.value))}
          />
          {currentMonth?.month === 12 ? (
            <span className="mt-1 block text-xs">
              Si diciembre incluía aguinaldo, ajustá acá el ingreso real de enero.
            </span>
          ) : null}
        </label>
        <label className="text-sm text-[var(--muted)]">
          Otros ingresos
          <input
            inputMode="numeric"
            className="mt-1 block w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-[var(--ink)]"
            value={extraInput}
            onChange={(e) => setExtraInput(maskAmountInput(e.target.value))}
          />
        </label>
        <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 font-medium text-white disabled:opacity-50"
          >
            {saving ? "Guardando…" : "Guardar proyección"}
          </button>
          {message ? <p className="text-sm text-[var(--ok)]">{message}</p> : null}
        </div>
      </section>

      {projection.items.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">
          No hay deudas para proyectar. Cargá el mes actual para ver el mes siguiente.
        </p>
      ) : (
        <>
          <section className="space-y-3 md:hidden">
            {projection.items.map((item) => {
              const configurable = item.kind === "loan" || item.kind === "other";
              const currentLoan = loanPlan(item.debtKey);
              return (
                <article key={item.sourceId} className="space-y-3 rounded-2xl bg-[var(--panel)]/80 p-4 ring-1 ring-white/10">
                  <div className="flex items-start gap-2.5">
                    <BankIcon name={item.name} />
                    <div>
                      <p className="font-medium">{item.name}</p>
                      <p className="text-xs capitalize text-[var(--muted)]">{kindLabel(item.kind)}</p>
                      <p className="mt-1 text-xs text-[var(--muted)]">{item.note}</p>
                    </div>
                  </div>
                  <dl className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <dt className="text-xs text-[var(--muted)]">A pagar</dt>
                      <dd className="font-medium">{formatGs(item.monthlyAmount)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[var(--muted)]">Saldo</dt>
                      <dd>{formatGs(item.totalAmount)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[var(--muted)]">Vence</dt>
                      <dd>{formatDate(item.dueDate)}</dd>
                    </div>
                  </dl>
                  {configurable ? (
                    <LoanPlanFields
                      extraInstallments={currentLoan.extraInstallments}
                      customAmount={currentLoan.customAmount}
                      baseMonthlyAmount={item.baseMonthlyAmount}
                      cuotaAfterPlan={item.cuotaAfterPlan}
                      onExtra={(value) => updateLoan(item.debtKey, { extraInstallments: value })}
                      onCustom={(value) => updateLoan(item.debtKey, { customAmount: value })}
                    />
                  ) : (
                    <p className="text-xs text-[var(--muted)]">Se repite igual</p>
                  )}
                </article>
              );
            })}
          </section>

          <section className="hidden overflow-x-auto rounded-2xl ring-1 ring-white/10 md:block">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-[var(--chip)] text-[var(--muted)]">
                <tr>
                  <th className="px-3 py-3 font-medium">Deuda</th>
                  <th className="px-3 py-3 font-medium">Tipo</th>
                  <th className="px-3 py-3 font-medium">A pagar</th>
                  <th className="px-3 py-3 font-medium">Saldo</th>
                  <th className="px-3 py-3 font-medium">Vence</th>
                  <th className="px-3 py-3 font-medium">Plan</th>
                </tr>
              </thead>
              <tbody>
                {projection.items.map((item) => {
                  const configurable = item.kind === "loan" || item.kind === "other";
                  const currentLoan = loanPlan(item.debtKey);
                  return (
                    <tr key={item.sourceId} className="border-t border-white/5 bg-[var(--panel)]/60 align-top">
                      <td className="px-3 py-3">
                        <span className="inline-flex items-center gap-2.5 font-medium">
                          <BankIcon name={item.name} />
                          <span>
                            {item.name}
                            <span className="mt-1 block text-xs font-normal text-[var(--muted)]">{item.note}</span>
                          </span>
                        </span>
                      </td>
                      <td className="px-3 py-3 capitalize text-[var(--muted)]">{kindLabel(item.kind)}</td>
                      <td className="px-3 py-3 font-medium text-[var(--ink)]">{formatGs(item.monthlyAmount)}</td>
                      <td className="px-3 py-3">{formatGs(item.totalAmount)}</td>
                      <td className="px-3 py-3 text-[var(--muted)]">{formatDate(item.dueDate)}</td>
                      <td className="px-3 py-3">
                        {configurable ? (
                          <LoanPlanFields
                            extraInstallments={currentLoan.extraInstallments}
                            customAmount={currentLoan.customAmount}
                            baseMonthlyAmount={item.baseMonthlyAmount}
                            cuotaAfterPlan={item.cuotaAfterPlan}
                            onExtra={(value) => updateLoan(item.debtKey, { extraInstallments: value })}
                            onCustom={(value) => updateLoan(item.debtKey, { customAmount: value })}
                          />
                        ) : (
                          <span className="text-xs text-[var(--muted)]">Se repite igual</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          <section className="space-y-3 rounded-2xl bg-[var(--panel)]/80 p-4 ring-1 ring-white/10">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-[family-name:var(--font-display)] text-xl">Outlook de varios meses</h2>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  Cuotas fijas mes a mes y tarjetas sin cuota fija por promedio de gasto reciente.
                  Total del período: {formatGs(projection.outlook.horizonTotal)}.
                </p>
              </div>
              <label className="text-sm text-[var(--muted)]">
                Meses
                <select
                  className="mt-1 block rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-[var(--ink)]"
                  value={horizon}
                  onChange={(e) => setHorizon(Number(e.target.value))}
                >
                  <option value={3}>3 meses</option>
                  <option value={4}>4 meses</option>
                </select>
              </label>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="text-[var(--muted)]">
                  <tr>
                    <th className="px-2 py-2 font-medium">Deuda</th>
                    {projection.outlook.months.map((entry) => (
                      <th key={`${entry.year}-${entry.month}`} className="px-2 py-2 font-medium">
                        {monthLabel(entry.year, entry.month)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {projection.items.map((item) => (
                    <tr key={item.debtKey} className="border-t border-white/5">
                      <td className="px-2 py-2">
                        <span className="font-medium">{item.name}</span>
                        <span className="mt-0.5 block text-xs text-[var(--muted)]">
                          {projection.outlook.months[0]?.items.find((row) => row.debtKey === item.debtKey)?.mode === "average"
                            ? "Promedio"
                            : "Cuota fija"}
                        </span>
                      </td>
                      {projection.outlook.months.map((entry) => {
                        const cell = entry.items.find((row) => row.debtKey === item.debtKey);
                        return (
                          <td key={`${item.debtKey}-${entry.year}-${entry.month}`} className="px-2 py-2">
                            {cell ? formatGs(cell.amount) : "—"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  <tr className="border-t border-white/10 font-medium">
                    <td className="px-2 py-2">Total del mes</td>
                    {projection.outlook.months.map((entry) => (
                      <td key={`total-${entry.year}-${entry.month}`} className="px-2 py-2">
                        {formatGs(entry.total)}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-3 rounded-2xl bg-[var(--panel)]/80 p-4 ring-1 ring-white/10">
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-xl">Si pagás todo a tiempo</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Sobra de cada mes después de pagar las deudas. De ese sobrante podés separar ahorro y
                un presupuesto de gastos: transporte, combustible, comida, salidas, ropa.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm text-[var(--muted)]">
                Ahorro mensual
                <input
                  inputMode="numeric"
                  className="mt-1 block w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-[var(--ink)]"
                  value={savingsInput}
                  onChange={(e) => setSavingsInput(maskAmountInput(e.target.value))}
                  placeholder="ej. 300.000"
                />
              </label>
              <label className="text-sm text-[var(--muted)]">
                Presupuesto de gastos
                <input
                  inputMode="numeric"
                  className="mt-1 block w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-[var(--ink)]"
                  value={spendingInput}
                  onChange={(e) => setSpendingInput(maskAmountInput(e.target.value))}
                  placeholder="Vacío = sobra menos ahorro"
                />
              </label>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="text-[var(--muted)]">
                  <tr>
                    <th className="px-2 py-2 font-medium">Mes</th>
                    <th className="px-2 py-2 font-medium">Ingresos</th>
                    <th className="px-2 py-2 font-medium">Deudas</th>
                    <th className="px-2 py-2 font-medium">Sobra</th>
                    <th className="px-2 py-2 font-medium">Ahorro</th>
                    <th className="px-2 py-2 font-medium">Gastos</th>
                    <th className="px-2 py-2 font-medium">Sin asignar</th>
                  </tr>
                </thead>
                <tbody>
                  {projection.cashPlan.map((row) => (
                    <tr key={`${row.year}-${row.month}`} className="border-t border-white/5">
                      <td className="px-2 py-2">{monthLabel(row.year, row.month)}</td>
                      <td className="px-2 py-2">{formatGs(row.income)}</td>
                      <td className="px-2 py-2">{formatGs(row.debts)}</td>
                      <td className={`px-2 py-2 ${row.leftover >= 0 ? "text-[var(--ok)]" : "text-[var(--warn)]"}`}>
                        {formatGs(row.leftover)}
                      </td>
                      <td className="px-2 py-2">{formatGs(row.savings)}</td>
                      <td className="px-2 py-2">{formatGs(row.spending)}</td>
                      <td className={`px-2 py-2 ${row.shortfall ? "text-[var(--warn)]" : ""}`}>
                        {formatGs(row.unallocated)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
