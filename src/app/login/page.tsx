"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("mauri@local");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error || "No se pudo iniciar sesión");
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-md space-y-4 rounded-3xl bg-[var(--panel)]/90 p-8 shadow-2xl ring-1 ring-white/10"
      >
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">Acceso privado</p>
          <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl">Debtia</h1>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Entrá para ver tarjetas, cuotas y gastos del mes.
          </p>
        </div>
        <label className="block text-sm text-[var(--muted)]">
          Email
          <input
            className="mt-1 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 text-[var(--ink)]"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label className="block text-sm text-[var(--muted)]">
          Contraseña
          <input
            className="mt-1 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 text-[var(--ink)]"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {error ? <p className="text-sm text-[var(--warn)]">{error}</p> : null}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-[var(--accent)] px-4 py-3 font-medium text-white disabled:opacity-60"
        >
          {loading ? "Entrando…" : "Entrar"}
        </button>
      </form>
    </div>
  );
}
