/**
 * Importa c:\Users\Macua\Documents\Deudas Mauri.xlsx → data/db.json
 * Uso: npx tsx scripts/import-excel.ts
 * Opcional: EXCEL_PATH=... USER_ID=... (para supabase sync futuro)
 */
import { promises as fs } from "fs";
import path from "path";
import * as XLSX from "xlsx";
import {
  classifyDebt,
  excelDateToIso,
  parseMonthSheetName,
  recalculateMonthTotals,
  toNumber,
} from "../src/lib/money";
import type { AppDatabase, DebtKind, MonthItem } from "../src/lib/types";
import { randomUUID } from "crypto";

const EXCEL_PATH =
  process.env.EXCEL_PATH ||
  path.join(process.env.USERPROFILE || process.env.HOME || "", "Documents", "Deudas Mauri.xlsx");
const OUT_PATH = path.join(process.cwd(), "data", "db.json");
const USER_ID = process.env.USER_ID || "local-user";

function uid() {
  return randomUUID();
}

type RawRow = Record<string, unknown>;

function sheetToObjects(sheet: XLSX.WorkSheet): RawRow[] {
  const rows = XLSX.utils.sheet_to_json<RawRow>(sheet, { defval: null, raw: true });
  return rows;
}

function normalizeHeaders(row: RawRow): RawRow {
  const out: RawRow = {};
  for (const [k, v] of Object.entries(row)) {
    const key = String(k).trim().toLowerCase();
    out[key] = v;
  }
  return out;
}

function pick(row: RawRow, keys: string[]): unknown {
  for (const k of keys) {
    if (row[k] != null && row[k] !== "") return row[k];
  }
  return null;
}

function isSummaryRow(name: string): boolean {
  const n = name.toLowerCase();
  return (
    !n ||
    n === "deuda" ||
    n.includes("salario") ||
    n.includes("total") ||
    n.includes("atlas") && n.length < 8 ||
    n === "itau" ||
    n === "ueno" ||
    n.includes("cotizacion") ||
    n.includes("bancos")
  );
}

function parseSheet(sheetName: string, sheet: XLSX.WorkSheet) {
  const meta = parseMonthSheetName(sheetName);
  if (!meta) return null;

  const aoa = XLSX.utils.sheet_to_json<(string | number | null)[]>(sheet, {
    header: 1,
    defval: null,
    raw: true,
  }) as (string | number | null)[][];

  // Find header row
  let headerIdx = -1;
  let headers: string[] = [];
  for (let i = 0; i < Math.min(aoa.length, 5); i++) {
    const row = (aoa[i] || []).map((c) => String(c ?? "").trim().toLowerCase());
    if (row.some((c) => c === "deuda") && row.some((c) => c.includes("monto"))) {
      headerIdx = i;
      headers = row;
      break;
    }
  }
  if (headerIdx < 0) return null;

  const col = (namePart: string) => headers.findIndex((h) => h.includes(namePart));

  const idxName = col("deuda");
  const idxSub = col("subscrip");
  const idxTotal = col("monto total");
  const idxMonthly = headers.findIndex((h) => h === "monto mensual" || h.includes("monto mensual"));
  const idxPaid = headers.findIndex((h) => h === "pagado");
  const idxRemain = headers.findIndex((h) => h.includes("total a pagar"));
  const idxNext = headers.findIndex((h) => h.includes("proximo mes") || h.includes("próximo mes"));
  const idxMonths = headers.findIndex((h) => h.includes("meses"));
  const idxDue = headers.findIndex((h) => h === "vencimiento");
  const idxEmission = headers.findIndex((h) => h === "emision" || h === "emisión");
  const idxNextDue = headers.findIndex((h) => h.includes("proximo venc"));

  const items: Omit<MonthItem, "id" | "user_id" | "month_id" | "debt_id">[] = [];
  let salary = 0;
  let spentHint = 0;
  let stillHint = 0;

  for (let r = headerIdx + 1; r < aoa.length; r++) {
    const row = aoa[r] || [];
    const name = String(row[idxName] ?? "").trim();
    if (!name) {
      // look for salary elsewhere in row
      for (let c = 0; c < row.length; c++) {
        const cell = String(row[c] ?? "").toLowerCase();
        if (cell.includes("salario")) {
          salary = toNumber(row[c + 1] ?? row[c + 2]);
        }
        if (cell.includes("gasto del mes")) {
          spentHint = toNumber(row[c + 1] ?? row[c + 2]);
        }
        if (cell.includes("total a pagar aun")) {
          stillHint = toNumber(row[c + 1] ?? row[c + 2]);
        }
      }
      continue;
    }

    const lower = name.toLowerCase();
    if (lower.includes("salario")) {
      salary = toNumber(row[idxTotal >= 0 ? idxTotal : 1]);
      continue;
    }
    if (
      lower.includes("total") ||
      lower === "atlas" ||
      lower === "itau" ||
      lower === "ueno" ||
      lower.includes("bancos") ||
      lower.includes("cotizacion")
    ) {
      continue;
    }

    const isSubRaw = idxSub >= 0 ? String(row[idxSub] ?? "").toUpperCase() : "";
    const is_subscription = isSubRaw.startsWith("SI") || isSubRaw.startsWith("SÍ");
    const total_amount = toNumber(idxTotal >= 0 ? row[idxTotal] : 0);
    const monthly_amount = toNumber(idxMonthly >= 0 ? row[idxMonthly] : 0);
    const paid_amount = toNumber(idxPaid >= 0 ? row[idxPaid] : 0);
    let remaining_amount = toNumber(idxRemain >= 0 ? row[idxRemain] : monthly_amount - paid_amount);
    if (idxRemain < 0) remaining_amount = Math.max(0, monthly_amount - paid_amount);
    const next_month_balance = toNumber(idxNext >= 0 ? row[idxNext] : 0);
    const months_remaining = idxMonths >= 0 ? toNumber(row[idxMonths]) : null;
    const due_date = idxDue >= 0 ? excelDateToIso(row[idxDue]) : null;
    const emission_date = idxEmission >= 0 ? excelDateToIso(row[idxEmission]) : null;
    const next_due_date = idxNextDue >= 0 ? excelDateToIso(row[idxNextDue]) : null;
    const kind = classifyDebt(name, is_subscription) as DebtKind;

    items.push({
      name,
      kind,
      is_subscription,
      total_amount,
      monthly_amount,
      paid_amount,
      remaining_amount,
      next_month_balance,
      months_remaining,
      emission_date,
      due_date,
      next_due_date,
    });
  }

  // Second pass for salary in object mode if missed
  if (!salary) {
    const objs = sheetToObjects(sheet).map(normalizeHeaders);
    for (const o of objs) {
      const n = String(pick(o, ["deuda", "b"]) ?? "").toLowerCase();
      if (n.includes("salario")) {
        salary = toNumber(pick(o, ["monto total", "d", "b"]));
      }
    }
  }

  return { ...meta, items, salary, spentHint, stillHint };
}

async function main() {
  console.log("Leyendo", EXCEL_PATH);
  const buf = await fs.readFile(EXCEL_PATH);
  const wb = XLSX.read(buf, { type: "buffer", cellDates: false });

  const db: AppDatabase = {
    profiles: [{ id: USER_ID, email: "mauri@local", display_name: "Mauri" }],
    notification_prefs: [{
      user_id: USER_ID,
      email_enabled: true,
      push_enabled: true,
      remind_days: [3, 1, 0],
      weekly_unpaid_reminder: true,
    }],
    debts: [],
    months: [],
    month_items: [],
    payments: [],
    push_subscriptions: [],
    projection_plans: [],
    notification_log: [],
  };

  const debtByName = new Map<string, string>();

  for (const sheetName of wb.SheetNames) {
    const parsed = parseSheet(sheetName, wb.Sheets[sheetName]);
    if (!parsed) {
      console.warn("Omitiendo hoja", sheetName);
      continue;
    }

    const monthId = uid();
    const totals = recalculateMonthTotals(parsed.salary, parsed.items);
    db.months.push({
      id: monthId,
      user_id: USER_ID,
      year: parsed.year,
      month: parsed.month,
      salary: parsed.salary,
      spent: parsed.spentHint || totals.spent,
      still_to_pay: parsed.stillHint || totals.still_to_pay,
      net_total: parsed.salary - (parsed.spentHint || totals.spent),
      notes: sheetName,
    });

    for (const item of parsed.items) {
      let debtId = debtByName.get(item.name.trim().toLowerCase());
      if (!debtId) {
        debtId = uid();
        debtByName.set(item.name.trim().toLowerCase(), debtId);
        db.debts.push({
          id: debtId,
          user_id: USER_ID,
          name: item.name.trim(),
          kind: item.kind,
          is_subscription: item.is_subscription,
          total_amount: item.total_amount,
          monthly_amount: item.monthly_amount,
          due_day: item.due_date ? Number(item.due_date.slice(8, 10)) : null,
          next_due_date: item.next_due_date,
          months_remaining: item.months_remaining,
          active: true,
        });
      } else {
        const d = db.debts.find((x) => x.id === debtId)!;
        d.total_amount = item.total_amount;
        d.monthly_amount = item.monthly_amount;
        d.next_due_date = item.next_due_date;
        d.months_remaining = item.months_remaining;
        d.active = true;
      }

      db.month_items.push({
        id: uid(),
        user_id: USER_ID,
        month_id: monthId,
        debt_id: debtId,
        ...item,
        name: item.name.trim(),
      });

      if (item.paid_amount > 0) {
        db.payments.push({
          id: uid(),
          user_id: USER_ID,
          month_item_id: db.month_items[db.month_items.length - 1].id,
          amount: item.paid_amount,
          paid_at: item.due_date || `${parsed.year}-${String(parsed.month).padStart(2, "0")}-01`,
          note: "Importado desde Excel",
        });
      }
    }

    console.log(
      `✓ ${sheetName}: ${parsed.items.length} deudas, salario ${parsed.salary}`,
    );
  }

  // Mark debts not in latest month as inactive-ish — keep active if in last 2 months
  const latest = [...db.months].sort((a, b) => b.year - a.year || b.month - a.month)[0];
  if (latest) {
    const latestItems = new Set(
      db.month_items.filter((i) => i.month_id === latest.id).map((i) => i.debt_id),
    );
    for (const d of db.debts) {
      d.active = latestItems.has(d.id);
    }
  }

  await fs.mkdir(path.dirname(OUT_PATH), { recursive: true });
  await fs.writeFile(OUT_PATH, JSON.stringify(db, null, 2), "utf8");
  console.log(`\nGuardado ${OUT_PATH}`);
  console.log(`Meses: ${db.months.length}, items: ${db.month_items.length}, deudas: ${db.debts.length}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
