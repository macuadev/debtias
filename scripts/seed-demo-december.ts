/**
 * Carga un mes de diciembre ya pagado para probar la proyección de enero.
 * Uso: npx tsx scripts/seed-demo-december.ts
 */
import { promises as fs } from "fs";
import path from "path";
import type { AppDatabase, DebtKind, MonthItem } from "../src/lib/types";
import { recalculateMonthTotals } from "../src/lib/money";
import { randomUUID } from "crypto";

const USER_ID = "local-user";
const OUT_PATH = path.join(process.cwd(), "data", "db.json");

function uid() {
  return randomUUID();
}

type SeedItem = {
  name: string;
  kind: DebtKind;
  is_subscription: boolean;
  total_amount: number;
  monthly_amount: number;
  paid_amount: number;
  next_month_balance: number;
  months_remaining: number | null;
  due_date: string;
  next_due_date: string;
};

async function main() {
  const year = 2026;
  const month = 12;
  const next = { year: 2027, month: 1 };
  const ym = `${year}-${String(month).padStart(2, "0")}`;
  const nextYm = `${next.year}-${String(next.month).padStart(2, "0")}`;

  const seeds: SeedItem[] = [
    {
      name: "TC ITAU",
      kind: "card",
      is_subscription: false,
      total_amount: 4_500_000,
      monthly_amount: 1_200_000,
      paid_amount: 1_200_000,
      next_month_balance: 3_300_000,
      months_remaining: null,
      due_date: `${ym}-12`,
      next_due_date: `${nextYm}-12`,
    },
    {
      name: "Spotify",
      kind: "subscription",
      is_subscription: true,
      total_amount: 45_000,
      monthly_amount: 45_000,
      paid_amount: 45_000,
      next_month_balance: 0,
      months_remaining: null,
      due_date: `${ym}-08`,
      next_due_date: `${nextYm}-08`,
    },
    {
      name: "Internet",
      kind: "subscription",
      is_subscription: true,
      total_amount: 180_000,
      monthly_amount: 180_000,
      paid_amount: 180_000,
      next_month_balance: 0,
      months_remaining: null,
      due_date: `${ym}-15`,
      next_due_date: `${nextYm}-15`,
    },
    {
      name: "Prestamo Atlas",
      kind: "loan",
      is_subscription: false,
      total_amount: 8_000_000,
      monthly_amount: 650_000,
      paid_amount: 1_300_000,
      next_month_balance: 7_350_000,
      months_remaining: 14,
      due_date: `${ym}-20`,
      next_due_date: `${nextYm}-20`,
    },
    {
      name: "Prestamo GNB",
      kind: "loan",
      is_subscription: false,
      total_amount: 3_200_000,
      monthly_amount: 400_000,
      paid_amount: 400_000,
      next_month_balance: 2_800_000,
      months_remaining: 8,
      due_date: `${ym}-25`,
      next_due_date: `${nextYm}-25`,
    },
  ];

  const monthId = uid();
  const items: MonthItem[] = [];
  const payments: AppDatabase["payments"] = [];
  const debts: AppDatabase["debts"] = [];

  for (const seed of seeds) {
    const debtId = uid();
    debts.push({
      id: debtId,
      user_id: USER_ID,
      name: seed.name,
      kind: seed.kind,
      is_subscription: seed.is_subscription,
      total_amount: seed.total_amount,
      monthly_amount: seed.monthly_amount,
      due_day: Number(seed.due_date.slice(8, 10)),
      next_due_date: seed.next_due_date,
      months_remaining: seed.months_remaining,
      active: true,
    });
    const itemId = uid();
    items.push({
      id: itemId,
      user_id: USER_ID,
      month_id: monthId,
      debt_id: debtId,
      name: seed.name,
      kind: seed.kind,
      is_subscription: seed.is_subscription,
      total_amount: seed.total_amount,
      monthly_amount: seed.monthly_amount,
      paid_amount: seed.paid_amount,
      remaining_amount: 0,
      next_month_balance: seed.next_month_balance,
      months_remaining: seed.months_remaining,
      emission_date: `${ym}-01`,
      due_date: seed.due_date,
      next_due_date: seed.next_due_date,
    });
    payments.push({
      id: uid(),
      user_id: USER_ID,
      month_item_id: itemId,
      amount: seed.paid_amount,
      paid_at: seed.due_date,
      note: "Pago completo del mes",
    });
  }

  const salary = 18_000_000;
  const totals = recalculateMonthTotals(salary, items);
  if (totals.still_to_pay !== 0 || items.some((item) => item.remaining_amount !== 0 || item.paid_amount < item.monthly_amount)) {
    throw new Error("El seed de diciembre tiene que quedar completamente pagado, con saldo cero.");
  }

  const historyMonths = [
    { year: 2026, month: 10, card: 900_000 },
    { year: 2026, month: 11, card: 1_100_000 },
  ];
  const historyMonthRows: AppDatabase["months"] = [];
  const historyItems: MonthItem[] = [];
  const cardDebt = debts.find((debt) => debt.name === "TC ITAU");
  for (const entry of historyMonths) {
    const id = uid();
    const cardItem: MonthItem = {
      id: uid(),
      user_id: USER_ID,
      month_id: id,
      debt_id: cardDebt?.id ?? null,
      name: "TC ITAU",
      kind: "card",
      is_subscription: false,
      total_amount: 4_500_000,
      monthly_amount: entry.card,
      paid_amount: entry.card,
      remaining_amount: 0,
      next_month_balance: 3_300_000,
      months_remaining: null,
      emission_date: null,
      due_date: `${entry.year}-${String(entry.month).padStart(2, "0")}-12`,
      next_due_date: null,
    };
    const totalsHistory = recalculateMonthTotals(9_500_000, [cardItem]);
    historyMonthRows.push({
      id,
      user_id: USER_ID,
      year: entry.year,
      month: entry.month,
      salary: 9_500_000,
      spent: totalsHistory.spent,
      still_to_pay: 0,
      net_total: totalsHistory.net_total,
      notes: "Historial para promedio de tarjeta",
    });
    historyItems.push(cardItem);
  }

  const db: AppDatabase = {
    profiles: [{ id: USER_ID, email: "mauri@local", display_name: "Mauri" }],
    notification_prefs: [{
      user_id: USER_ID,
      email_enabled: true,
      push_enabled: true,
      remind_days: [3, 1, 0],
      weekly_unpaid_reminder: true,
    }],
    debts,
    months: [
      ...historyMonthRows,
      {
        id: monthId,
        user_id: USER_ID,
        year,
        month,
        salary,
        spent: totals.spent,
        still_to_pay: totals.still_to_pay,
        net_total: totals.net_total,
        notes: "Diciembre 2026 cerrado: todas las deudas pagadas, saldo cero",
      },
    ],
    month_items: [...historyItems, ...items],
    payments,
    push_subscriptions: [],
    projection_plans: [],
    notification_log: [],
  };

  await fs.mkdir(path.dirname(OUT_PATH), { recursive: true });
  await fs.writeFile(OUT_PATH, JSON.stringify(db, null, 2), "utf8");
  console.log(`Demo guardada en ${OUT_PATH} para diciembre ${year}, saldo ${totals.still_to_pay}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
