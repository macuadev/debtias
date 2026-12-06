export function StatCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "warn" | "ok" | "accent";
}) {
  const tones = {
    default: "from-[#1b2a24] to-[#243830]",
    warn: "from-[#3a2418] to-[#4a2f1c]",
    ok: "from-[#1a2f28] to-[#1f3d32]",
    accent: "from-[#16352f] to-[#1d4a40]",
  };
  return (
    <div className={`rounded-2xl bg-gradient-to-br ${tones[tone]} p-4 shadow-lg shadow-black/20 ring-1 ring-white/5`}>
      <p className="text-xs uppercase tracking-[0.14em] text-[var(--muted)]">{label}</p>
      <p className="mt-2 font-[family-name:var(--font-display)] text-2xl text-[var(--ink)] sm:text-3xl">
        {value}
      </p>
      {hint ? <p className="mt-1 text-sm text-[var(--muted)]">{hint}</p> : null}
    </div>
  );
}
