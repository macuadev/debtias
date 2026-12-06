/** 1406855 → "1.406.855" */
export function formatAmount(value: number | string | null | undefined): string {
  const n = Math.round(Number(value) || 0);
  if (!Number.isFinite(n)) return "0";
  return Math.abs(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** "1.406.855" / "1406855" / "1.406.855,50" → number */
export function parseAmount(value: string | number | null | undefined): number {
  if (typeof value === "number") return Number.isFinite(value) ? Math.round(value) : 0;
  const raw = String(value ?? "").trim();
  if (!raw) return 0;
  // quita puntos de miles; si hay coma decimal, la ignora (Gs enteros)
  const cleaned = raw.replace(/\./g, "").replace(/,/g, "").replace(/[^\d-]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.round(n) : 0;
}

/** Formatea mientras se escribe, dejando solo dígitos y puntos de miles */
export function maskAmountInput(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  return formatAmount(Number(digits));
}

export function formatGs(value: number): string {
  const n = Math.round(Number(value) || 0);
  const sign = n < 0 ? "-" : "";
  return `Gs ${sign}${formatAmount(Math.abs(n))}`;
}

/** Muestra fechas ISO (yyyy-mm-dd) como dd-mm-aaaa */
export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const raw = String(value).trim();
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}-${iso[2]}-${iso[1]}`;
  const dmy = raw.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if (dmy) return `${dmy[1]}-${dmy[2]}-${dmy[3]}`;
  return raw;
}

/** Días hasta el vencimiento (negativo = vencido). null si no hay fecha. */
export function daysUntilDue(value: string | null | undefined, now = new Date()): number | null {
  if (!value) return null;
  const iso = String(value).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!iso) return null;
  const due = Date.UTC(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((due - today) / 86400000);
}

export function formatDaysLeft(days: number | null): string {
  if (days == null) return "—";
  if (days === 0) return "Hoy";
  if (days === 1) return "1 día";
  if (days === -1) return "1 día atrasado";
  if (days > 1) return `${days} días`;
  return `${Math.abs(days)} días atrasado`;
}

export function toNumber(value: unknown): number {
  if (value == null || value === "") return 0;
  const n = typeof value === "number" ? value : Number(String(value).replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

export function classifyDebt(name: string, isSubscription?: boolean): "card" | "subscription" | "loan" | "other" {
  const n = name.trim().toLowerCase();
  if (isSubscription || n.includes("spotify") || n.includes("microsoft") || n.includes("claro") || n.includes("internet") || n.includes("intenet")) {
    return "subscription";
  }
  if (n.includes("tc ") || n.endsWith(" tc") || n.includes("tarjeta") || n.includes("itau") || n.includes("atlas") || n.includes("gnb") || n.includes("iphone")) {
    if (n.includes("prestamo") || n.includes("préstamo")) return "loan";
    return "card";
  }
  if (n.includes("prestamo") || n.includes("préstamo") || n.includes("ekko") || n.includes("deuda")) {
    return "loan";
  }
  return "other";
}

export function monthLabel(year: number, month: number): string {
  const names = [
    "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
    "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
  ];
  return `${names[month - 1]}-${year}`;
}

export function parseMonthSheetName(name: string): { year: number; month: number } | null {
  const map: Record<string, number> = {
    enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6,
    julio: 7, agosto: 8, septiembre: 9, octubre: 10, noviembre: 11, diciembre: 12,
  };
  const m = name.trim().toLowerCase().match(/^([a-záéíóúñ]+)-(\d{4})$/i);
  if (!m) return null;
  const month = map[m[1].normalize("NFD").replace(/\p{M}/gu, "")];
  const year = Number(m[2]);
  if (!month || !year) return null;
  return { year, month };
}

/** Excel serial date → ISO yyyy-mm-dd */
export function excelDateToIso(serial: unknown): string | null {
  const n = toNumber(serial);
  if (!n) return null;
  // Excel epoch 1899-12-30
  const ms = Date.UTC(1899, 11, 30) + Math.round(n) * 86400000;
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

export function recalculateMonthTotals(
  salary: number,
  items: { monthly_amount: number; paid_amount: number; remaining_amount: number }[],
) {
  const spent = items.reduce((s, i) => s + (Number(i.monthly_amount) || 0), 0);
  const still_to_pay = items.reduce((s, i) => {
    const rem = i.remaining_amount != null
      ? Number(i.remaining_amount)
      : Math.max(0, Number(i.monthly_amount) - Number(i.paid_amount));
    return s + rem;
  }, 0);
  const net_total = salary - spent;
  return { spent, still_to_pay, net_total };
}
