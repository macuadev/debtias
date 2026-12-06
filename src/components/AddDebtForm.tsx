"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { maskAmountInput, parseAmount } from "@/lib/money";

export function AddDebtForm({ year, month }: { year: number; month: number }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [monthly, setMonthly] = useState("");
  const [total, setTotal] = useState("");
  const [due, setDue] = useState("");
  const [sub, setSub] = useState(false);
  const [msg, setMsg] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const monthlyAmount = parseAmount(monthly);
    const totalAmount = parseAmount(total || monthly);
    if (!monthlyAmount) {
      setMsg("Ingresá un monto válido");
      return;
    }
    const res = await fetch("/api/month-items", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        year,
        month,
        name,
        monthly_amount: monthlyAmount,
        total_amount: totalAmount || monthlyAmount,
        due_date: due || null,
        is_subscription: sub,
      }),
    });
    if (!res.ok) {
      const data = await res.json();
      setMsg(data.error || "Error");
      return;
    }
    setName("");
    setMonthly("");
    setTotal("");
    setDue("");
    setSub(false);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 rounded-2xl bg-[var(--panel)] p-4 ring-1 ring-white/10 sm:grid-cols-2">
      <h3 className="sm:col-span-2 font-[family-name:var(--font-display)] text-lg">Agregar deuda / pago</h3>
      <input
        required
        className="rounded-lg border border-white/10 bg-black/20 px-3 py-2"
        placeholder="Nombre (ej. TC ITAU)"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <input
        required
        inputMode="numeric"
        className="rounded-lg border border-white/10 bg-black/20 px-3 py-2"
        placeholder="Monto mensual / a pagar (ej. 1.406.855)"
        value={monthly}
        onChange={(e) => setMonthly(maskAmountInput(e.target.value))}
      />
      <input
        inputMode="numeric"
        className="rounded-lg border border-white/10 bg-black/20 px-3 py-2"
        placeholder="Monto total (opcional)"
        value={total}
        onChange={(e) => setTotal(maskAmountInput(e.target.value))}
      />
      <input
        type="date"
        className="rounded-lg border border-white/10 bg-black/20 px-3 py-2"
        value={due}
        onChange={(e) => setDue(e.target.value)}
      />
      <label className="flex items-center gap-2 text-sm text-[var(--muted)]">
        <input type="checkbox" checked={sub} onChange={(e) => setSub(e.target.checked)} />
        Es suscripción
      </label>
      <button type="submit" className="rounded-lg bg-[var(--accent)] px-4 py-2 font-medium text-white">
        Guardar
      </button>
      {msg ? <p className="sm:col-span-2 text-sm text-[var(--warn)]">{msg}</p> : null}
    </form>
  );
}
