"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { MonthItem } from "@/lib/types";
import { BankIcon } from "@/lib/bank-icons";
import { EditDebtModal } from "@/components/EditDebtModal";
import { daysUntilDue, formatDate, formatDaysLeft, formatGs } from "@/lib/money";

export function DebtsTable({ items }: { items: MonthItem[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<MonthItem | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function markFullyPaid(item: MonthItem) {
    const remaining = Math.max(0, Number(item.remaining_amount));
    if (remaining <= 0) return;
    setBusy(item.id);
    await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ monthItemId: item.id, amount: remaining, note: "Pago completo" }),
    });
    setBusy(null);
    router.refresh();
  }

  if (!items.length) {
    return <p className="text-sm text-[var(--muted)]">No hay deudas en este mes.</p>;
  }

  return (
    <>
      <div className="overflow-x-auto rounded-2xl ring-1 ring-white/10">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-[var(--chip)] text-[var(--muted)]">
            <tr>
              <th className="px-3 py-3 font-medium">Deuda</th>
              <th className="px-3 py-3 font-medium">Tipo</th>
              <th className="px-3 py-3 font-medium">Cuota</th>
              <th className="px-3 py-3 font-medium">Pagado</th>
              <th className="px-3 py-3 font-medium">A pagar</th>
              <th className="px-3 py-3 font-medium">Vence</th>
              <th className="px-3 py-3 font-medium">Días</th>
              <th className="px-3 py-3 font-medium">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const unpaid = Number(item.remaining_amount) > 0;
              const days = daysUntilDue(item.due_date);
              const overdue = unpaid && days != null && days < 0;
              const dueSoon = unpaid && days != null && days >= 0 && days <= 3;

              return (
                <tr
                  key={item.id}
                  className={`border-t border-white/5 ${
                    unpaid
                      ? overdue
                        ? "bg-red-950/45"
                        : dueSoon
                          ? "bg-red-950/25"
                          : "bg-red-950/15"
                      : "bg-[var(--panel)]/60"
                  }`}
                >
                  <td className={`px-3 py-3 font-medium ${unpaid ? "text-red-200" : "text-[var(--ink)]"}`}>
                    <span className="inline-flex items-center gap-2.5">
                      <BankIcon name={item.name} />
                      <span>{item.name}</span>
                    </span>
                  </td>
                  <td className="px-3 py-3 capitalize text-[var(--muted)]">
                    {item.kind === "card"
                      ? "tarjeta"
                      : item.kind === "subscription"
                        ? "suscripción"
                        : item.kind}
                  </td>
                  <td className="px-3 py-3">{formatGs(item.monthly_amount)}</td>
                  <td className="px-3 py-3 text-[var(--ok)]">{formatGs(item.paid_amount)}</td>
                  <td className={`px-3 py-3 font-medium ${unpaid ? "text-red-400" : "text-[var(--muted)]"}`}>
                    {formatGs(item.remaining_amount)}
                  </td>
                  <td className={`px-3 py-3 ${unpaid ? "text-red-300" : "text-[var(--muted)]"}`}>
                    {formatDate(item.due_date)}
                  </td>
                  <td className="px-3 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                        !unpaid
                          ? "bg-emerald-900/40 text-emerald-300"
                          : overdue
                            ? "bg-red-600 text-white"
                            : dueSoon
                              ? "bg-red-500/90 text-white"
                              : "bg-red-900/50 text-red-200"
                      }`}
                    >
                      {!unpaid ? "Pagado" : formatDaysLeft(days)}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditing(item)}
                        className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-white hover:brightness-110"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        disabled={busy === item.id || Number(item.remaining_amount) <= 0}
                        onClick={() => markFullyPaid(item)}
                        className="rounded-md bg-[var(--chip)] px-3 py-1.5 text-[var(--ink)] disabled:opacity-40 hover:brightness-110"
                      >
                        {busy === item.id ? "…" : "Pagar todo"}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editing ? (
        <EditDebtModal
          item={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            router.refresh();
            // si el item sigue en la lista, se actualizará al refresh; cerramos desde el modal
          }}
        />
      ) : null}
    </>
  );
}
