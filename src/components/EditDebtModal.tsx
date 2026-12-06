"use client";

import { useEffect, useState } from "react";
import type { MonthItem } from "@/lib/types";
import { BankIcon } from "@/lib/bank-icons";
import { classifyDebt, formatAmount, formatGs, maskAmountInput, parseAmount } from "@/lib/money";

type Props = {
  item: MonthItem;
  busy?: boolean;
  onClose: () => void;
  onSaved: () => void;
};

export function EditDebtModal({ item, busy = false, onClose, onSaved }: Props) {
  const [name, setName] = useState(item.name);
  const [total, setTotal] = useState(formatAmount(item.total_amount));
  const [monthly, setMonthly] = useState(formatAmount(item.monthly_amount));
  const [paid, setPaid] = useState(formatAmount(item.paid_amount));
  const [dueDate, setDueDate] = useState(item.due_date ?? "");
  const [isSub, setIsSub] = useState(item.is_subscription);
  const [payNow, setPayNow] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(item.name);
    setTotal(formatAmount(item.total_amount));
    setMonthly(formatAmount(item.monthly_amount));
    setPaid(formatAmount(item.paid_amount));
    setDueDate(item.due_date ?? "");
    setIsSub(item.is_subscription);
    setPayNow("");
    setError("");
  }, [item]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const monthlyN = parseAmount(monthly);
  const paidN = parseAmount(paid);
  const remainingPreview = Math.max(0, monthlyN - paidN);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const kind = classifyDebt(name, isSub);
      const res = await fetch("/api/month-items", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: item.id,
          name: name.trim(),
          total_amount: parseAmount(total),
          monthly_amount: monthlyN,
          paid_amount: paidN,
          due_date: dueDate || null,
          is_subscription: isSub,
          kind,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "No se pudo guardar");
        setSaving(false);
        return;
      }

      const extraPay = parseAmount(payNow);
      if (extraPay > 0) {
        const payRes = await fetch("/api/payments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ monthItemId: item.id, amount: extraPay, note: "Pago desde edición" }),
        });
        if (!payRes.ok) {
          const data = await payRes.json();
          setError(data.error || "Guardado, pero falló el pago extra");
          setSaving(false);
          onSaved();
          return;
        }
      }

      setSaving(false);
      onSaved();
      onClose();
    } catch {
      setError("Error de red");
      setSaving(false);
    }
  }

  async function markAllPaid() {
    const rem = Math.max(0, Number(item.remaining_amount));
    if (rem <= 0) return;
    setSaving(true);
    await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ monthItemId: item.id, amount: rem, note: "Pago completo" }),
    });
    setSaving(false);
    onSaved();
    onClose();
  }

  async function revertPaid() {
    if (Number(item.paid_amount) <= 0) return;
    if (!window.confirm("¿Revertir todos los pagos de esta deuda?")) return;
    setSaving(true);
    await fetch("/api/payments", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ monthItemId: item.id, paidAmount: 0 }),
    });
    setSaving(false);
    onSaved();
    onClose();
  }

  const locked = busy || saving;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-4 sm:items-center"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-debt-title"
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-[var(--panel)] p-5 shadow-2xl ring-1 ring-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <BankIcon name={name || item.name} />
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-[var(--muted)]">Editar deuda</p>
              <h2 id="edit-debt-title" className="font-[family-name:var(--font-display)] text-2xl text-[var(--ink)]">
                {item.name}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-2 py-1 text-[var(--muted)] hover:bg-[var(--chip)] hover:text-[var(--ink)]"
          >
            Cerrar
          </button>
        </div>

        <form onSubmit={save} className="space-y-3">
          <label className="block text-sm text-[var(--muted)]">
            Nombre
            <input
              required
              className="mt-1 w-full rounded-lg border border-white/10 bg-black/25 px-3 py-2 text-[var(--ink)]"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={locked}
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-[var(--muted)]">
              Monto total
              <input
                inputMode="numeric"
                className="mt-1 w-full rounded-lg border border-white/10 bg-black/25 px-3 py-2 text-[var(--ink)]"
                value={total}
                onChange={(e) => setTotal(maskAmountInput(e.target.value))}
                disabled={locked}
              />
            </label>
            <label className="block text-sm text-[var(--muted)]">
              Cuota del mes
              <input
                inputMode="numeric"
                className="mt-1 w-full rounded-lg border border-white/10 bg-black/25 px-3 py-2 text-[var(--ink)]"
                value={monthly}
                onChange={(e) => setMonthly(maskAmountInput(e.target.value))}
                disabled={locked}
              />
            </label>
            <label className="block text-sm text-[var(--muted)]">
              Pagado
              <input
                inputMode="numeric"
                className="mt-1 w-full rounded-lg border border-white/10 bg-black/25 px-3 py-2 text-[var(--ok)]"
                value={paid}
                onChange={(e) => setPaid(maskAmountInput(e.target.value))}
                disabled={locked}
              />
            </label>
            <label className="block text-sm text-[var(--muted)]">
              A pagar (preview)
              <div className="mt-1 rounded-lg border border-red-500/30 bg-red-950/30 px-3 py-2 font-medium text-red-300">
                {formatGs(remainingPreview)}
              </div>
            </label>
          </div>

          <label className="block text-sm text-[var(--muted)]">
            Vencimiento
            <input
              type="date"
              className="mt-1 w-full rounded-lg border border-white/10 bg-black/25 px-3 py-2 text-[var(--ink)]"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              disabled={locked}
            />
          </label>

          <label className="flex items-center gap-2 text-sm text-[var(--muted)]">
            <input
              type="checkbox"
              checked={isSub}
              onChange={(e) => setIsSub(e.target.checked)}
              disabled={locked}
            />
            Es suscripción
          </label>

          <div className="rounded-xl border border-white/10 bg-black/20 p-3">
            <p className="mb-2 text-sm text-[var(--muted)]">Registrar un pago adicional</p>
            <div className="flex flex-wrap gap-2">
              <input
                inputMode="numeric"
                className="min-w-[140px] flex-1 rounded-lg border border-white/10 bg-black/25 px-3 py-2 text-[var(--ink)]"
                placeholder="Monto (ej. 500.000)"
                value={payNow}
                onChange={(e) => setPayNow(maskAmountInput(e.target.value))}
                disabled={locked}
              />
            </div>
            <p className="mt-2 text-xs text-[var(--muted)]">
              Se suma al pagado al guardar. También podés editar “Pagado” arriba.
            </p>
          </div>

          {error ? <p className="text-sm text-[var(--warn)]">{error}</p> : null}

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="submit"
              disabled={locked}
              className="rounded-lg bg-[var(--accent)] px-4 py-2 font-medium text-white disabled:opacity-50"
            >
              {saving ? "Guardando…" : "Guardar"}
            </button>
            <button
              type="button"
              disabled={locked}
              onClick={onClose}
              className="rounded-lg bg-[var(--chip)] px-4 py-2 text-[var(--ink)] disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={locked || Number(item.remaining_amount) <= 0}
              onClick={markAllPaid}
              className="rounded-lg bg-[var(--chip)] px-4 py-2 text-[var(--ink)] disabled:opacity-40"
            >
              Pagar todo
            </button>
            <button
              type="button"
              disabled={locked || Number(item.paid_amount) <= 0}
              onClick={revertPaid}
              className="rounded-lg border border-[var(--warn)]/40 px-4 py-2 text-[var(--warn)] disabled:opacity-40"
            >
              Deshacer pagos
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
