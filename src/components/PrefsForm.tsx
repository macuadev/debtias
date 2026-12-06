"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { NotificationPrefs } from "@/lib/types";

export function PrefsForm({ prefs }: { prefs: NotificationPrefs }) {
  const router = useRouter();
  const [emailEnabled, setEmailEnabled] = useState(prefs.email_enabled);
  const [pushEnabled, setPushEnabled] = useState(prefs.push_enabled);
  const [weekly, setWeekly] = useState(prefs.weekly_unpaid_reminder);
  const [days, setDays] = useState(prefs.remind_days.join(","));
  const [msg, setMsg] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const remind_days = days
      .split(",")
      .map((x) => Number(x.trim()))
      .filter((n) => Number.isFinite(n));
    const res = await fetch("/api/prefs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email_enabled: emailEnabled,
        push_enabled: pushEnabled,
        weekly_unpaid_reminder: weekly,
        remind_days,
      }),
    });
    setMsg(res.ok ? "Guardado." : "Error al guardar");
    router.refresh();
  }

  return (
    <form onSubmit={save} className="space-y-3 rounded-2xl bg-[var(--panel)] p-4 ring-1 ring-white/10">
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={emailEnabled} onChange={(e) => setEmailEnabled(e.target.checked)} />
        Email de recordatorios
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={pushEnabled} onChange={(e) => setPushEnabled(e.target.checked)} />
        Push del navegador
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={weekly} onChange={(e) => setWeekly(e.target.checked)} />
        Recordatorio semanal si falta cargar pagos
      </label>
      <label className="block text-sm text-[var(--muted)]">
        Días de anticipación (ej. 3,1,0)
        <input
          className="mt-1 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-[var(--ink)]"
          value={days}
          onChange={(e) => setDays(e.target.value)}
        />
      </label>
      <button type="submit" className="rounded-lg bg-[var(--accent)] px-4 py-2 text-white">
        Guardar preferencias
      </button>
      {msg ? <p className="text-sm text-[var(--muted)]">{msg}</p> : null}
    </form>
  );
}
