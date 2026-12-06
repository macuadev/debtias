"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { formatAmount, maskAmountInput, parseAmount } from "@/lib/money";

export function SalaryForm({
  year,
  month,
  salary,
}: {
  year: number;
  month: number;
  salary: number;
}) {
  const router = useRouter();
  const [value, setValue] = useState(formatAmount(salary || 0));

  useEffect(() => {
    setValue(formatAmount(salary || 0));
  }, [salary]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/months/salary", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ year, month, salary: parseAmount(value) }),
    });
    router.refresh();
  }

  return (
    <form onSubmit={save} className="flex flex-wrap items-end gap-2">
      <label className="text-sm text-[var(--muted)]">
        Salario del mes
        <input
          inputMode="numeric"
          className="mt-1 block w-56 rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-[var(--ink)]"
          value={value}
          onChange={(e) => setValue(maskAmountInput(e.target.value))}
          placeholder="ej. 9.550.000"
        />
      </label>
      <button type="submit" className="rounded-lg bg-[var(--chip)] px-4 py-2 text-[var(--ink)]">
        Actualizar
      </button>
    </form>
  );
}
