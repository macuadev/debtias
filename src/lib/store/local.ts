import { promises as fs } from "fs";
import path from "path";
import type {
  AppDatabase,
  DashboardSummary,
  Month,
  MonthItem,
  NotificationPrefs,
  Payment,
  ProjectionPlanRecord,
  PushSubscriptionRecord,
} from "@/lib/types";
import { monthLabel, recalculateMonthTotals } from "@/lib/money";
import {
  currentYearMonth,
  emptyProjectionPlan,
  nextYearMonth,
  projectNextMonth,
  debtKey,
  type HistorySpend,
  type ProjectionPlan,
} from "@/lib/projection";
import { uid } from "@/lib/id";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "db.json");

const LOCAL_USER_ID = "local-user";

function emptyDb(): AppDatabase {
  return {
    profiles: [{ id: LOCAL_USER_ID, email: "mauri@local", display_name: "Mauri" }],
    notification_prefs: [{
      user_id: LOCAL_USER_ID,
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
}

async function ensureDb(): Promise<AppDatabase> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DB_PATH, "utf8");
    const db = JSON.parse(raw) as AppDatabase;
    if (!Array.isArray(db.projection_plans)) db.projection_plans = [];
    return db;
  } catch {
    const db = emptyDb();
    await fs.writeFile(DB_PATH, JSON.stringify(db, null, 2), "utf8");
    return db;
  }
}

async function saveDb(db: AppDatabase): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DB_PATH, JSON.stringify(db, null, 2), "utf8");
}

function getOrCreateMonth(db: AppDatabase, year: number, month: number): Month {
  let m = db.months.find((x) => x.year === year && x.month === month);
  if (!m) {
    m = {
      id: uid(),
      user_id: LOCAL_USER_ID,
      year,
      month,
      salary: 0,
      spent: 0,
      still_to_pay: 0,
      net_total: 0,
      notes: null,
    };
    db.months.push(m);
  }
  return m;
}

function refreshMonth(db: AppDatabase, monthId: string) {
  const month = db.months.find((m) => m.id === monthId);
  if (!month) return;
  const items = db.month_items.filter((i) => i.month_id === monthId);
  const totals = recalculateMonthTotals(month.salary, items);
  month.spent = totals.spent;
  month.still_to_pay = totals.still_to_pay;
  month.net_total = totals.net_total;
}

export const localStore = {
  userId: LOCAL_USER_ID,

  async replaceAll(db: AppDatabase) {
    await saveDb(db);
  },

  async getDashboard(ref?: { year: number; month: number }): Promise<DashboardSummary> {
    const db = await ensureDb();
    const { year, month } = ref ?? currentYearMonth();
    const m = db.months.find((x) => x.year === year && x.month === month) ?? null;
    const items = m ? db.month_items.filter((i) => i.month_id === m.id) : [];
    const cardsDebt = items
      .filter((i) => i.kind === "card")
      .reduce((s, i) => s + Number(i.total_amount || 0), 0);
    const toPay = items.reduce((s, i) => s + Math.max(0, Number(i.remaining_amount)), 0);
    const paid = items.reduce((s, i) => s + Number(i.paid_amount || 0), 0);
    const upcoming = [...items]
      .filter((i) => i.due_date && Number(i.remaining_amount) > 0)
      .sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)))
      .slice(0, 8);
    const history = [...db.months]
      .sort((a, b) => a.year - b.year || a.month - b.month)
      .slice(-12)
      .map((x) => ({
        label: monthLabel(x.year, x.month),
        spent: Number(x.spent),
        still_to_pay: Number(x.still_to_pay),
      }));

    return {
      cardsDebt,
      toPay,
      paid,
      spent: m ? Number(m.spent) : items.reduce((s, i) => s + Number(i.monthly_amount), 0),
      salary: m ? Number(m.salary) : 0,
      net: m ? Number(m.net_total) : 0,
      month: m,
      upcoming,
      items,
      history,
    };
  },

  async listMonths() {
    const db = await ensureDb();
    return [...db.months].sort((a, b) => b.year - a.year || b.month - a.month);
  },

  async getMonthDetail(year: number, month: number) {
    const db = await ensureDb();
    const m = db.months.find((x) => x.year === year && x.month === month) ?? null;
    const items = m ? db.month_items.filter((i) => i.month_id === m.id) : [];
    return { month: m, items };
  },

  async getProjection(ref?: { year: number; month: number }) {
    const db = await ensureDb();
    const current = ref ?? currentYearMonth();
    const target = nextYearMonth(current.year, current.month);
    const currentMonth = db.months.find((x) => x.year === current.year && x.month === current.month) ?? null;
    const currentItems = currentMonth
      ? db.month_items.filter((i) => i.month_id === currentMonth.id)
      : [];
    const nextMonth = db.months.find((x) => x.year === target.year && x.month === target.month) ?? null;
    const stored = db.projection_plans.find(
      (p) => p.target_year === target.year && p.target_month === target.month,
    );
    const plan: ProjectionPlan = stored
      ? {
          targetYear: stored.target_year,
          targetMonth: stored.target_month,
          incomeSalary: stored.income_salary,
          incomeExtra: stored.income_extra,
          loans: stored.loans || {},
          savingsMonthly: Number(stored.savings_monthly || 0),
          spendingMonthly: stored.spending_monthly == null ? null : Number(stored.spending_monthly),
        }
      : emptyProjectionPlan(target.year, target.month);
    const history: HistorySpend[] = [];
    for (const month of db.months) {
      if (month.year > current.year || (month.year === current.year && month.month >= current.month)) continue;
      for (const item of db.month_items.filter((row) => row.month_id === month.id)) {
        history.push({
          year: month.year,
          month: month.month,
          debtKey: debtKey(item),
          name: item.name,
          monthlyAmount: Number(item.monthly_amount) || 0,
          paidAmount: Number(item.paid_amount) || 0,
        });
      }
    }
    return {
      currentMonth,
      currentItems,
      nextMonth,
      plan,
      history,
      projection: projectNextMonth({ currentMonth, currentItems, nextMonth, plan, history }),
    };
  },

  async saveProjectionPlan(plan: ProjectionPlan) {
    const db = await ensureDb();
    const record: ProjectionPlanRecord = {
      user_id: LOCAL_USER_ID,
      target_year: plan.targetYear,
      target_month: plan.targetMonth,
      income_salary: plan.incomeSalary,
      income_extra: plan.incomeExtra,
      loans: plan.loans,
      savings_monthly: plan.savingsMonthly ?? 0,
      spending_monthly: plan.spendingMonthly ?? null,
    };
    const idx = db.projection_plans.findIndex(
      (p) => p.target_year === plan.targetYear && p.target_month === plan.targetMonth,
    );
    if (idx >= 0) db.projection_plans[idx] = record;
    else db.projection_plans.push(record);
    await saveDb(db);
    return this.getProjection({
      year: plan.targetMonth === 1 ? plan.targetYear - 1 : plan.targetYear,
      month: plan.targetMonth === 1 ? 12 : plan.targetMonth - 1,
    });
  },

  async updateSalary(year: number, month: number, salary: number) {
    const db = await ensureDb();
    const m = getOrCreateMonth(db, year, month);
    m.salary = salary;
    refreshMonth(db, m.id);
    await saveDb(db);
    return m;
  },

  async updateMonthItem(
    itemId: string,
    patch: Partial<
      Pick<
        MonthItem,
        | "monthly_amount"
        | "paid_amount"
        | "total_amount"
        | "due_date"
        | "name"
        | "is_subscription"
        | "kind"
        | "next_month_balance"
        | "months_remaining"
      >
    >,
  ) {
    const db = await ensureDb();
    const item = db.month_items.find((i) => i.id === itemId);
    if (!item) throw new Error("Item no encontrado");
    Object.assign(item, patch);
    item.remaining_amount = Math.max(0, Number(item.monthly_amount) - Number(item.paid_amount));
    refreshMonth(db, item.month_id);
    await saveDb(db);
    return item;
  },

  async addMonthItem(input: {
    year: number;
    month: number;
    name: string;
    kind: MonthItem["kind"];
    is_subscription: boolean;
    total_amount: number;
    monthly_amount: number;
    paid_amount?: number;
    due_date?: string | null;
  }) {
    const db = await ensureDb();
    const m = getOrCreateMonth(db, input.year, input.month);
    const paid = input.paid_amount ?? 0;
    const item: MonthItem = {
      id: uid(),
      user_id: LOCAL_USER_ID,
      month_id: m.id,
      debt_id: null,
      name: input.name,
      kind: input.kind,
      is_subscription: input.is_subscription,
      total_amount: input.total_amount,
      monthly_amount: input.monthly_amount,
      paid_amount: paid,
      remaining_amount: Math.max(0, input.monthly_amount - paid),
      next_month_balance: Math.max(0, input.total_amount - paid),
      months_remaining: null,
      emission_date: null,
      due_date: input.due_date ?? null,
      next_due_date: null,
    };
    db.month_items.push(item);
    refreshMonth(db, m.id);
    await saveDb(db);
    return item;
  },

  async registerPayment(monthItemId: string, amount: number, note?: string) {
    const db = await ensureDb();
    const item = db.month_items.find((i) => i.id === monthItemId);
    if (!item) throw new Error("Item no encontrado");
    const payment: Payment = {
      id: uid(),
      user_id: LOCAL_USER_ID,
      month_item_id: monthItemId,
      amount,
      paid_at: new Date().toISOString().slice(0, 10),
      note: note ?? null,
    };
    db.payments.push(payment);
    item.paid_amount = Number(item.paid_amount) + amount;
    item.remaining_amount = Math.max(0, Number(item.monthly_amount) - Number(item.paid_amount));
    refreshMonth(db, item.month_id);
    await saveDb(db);
    return { payment, item };
  },

  async revertPayments(monthItemId: string, paidAmount = 0) {
    const db = await ensureDb();
    const item = db.month_items.find((i) => i.id === monthItemId);
    if (!item) throw new Error("Item no encontrado");
    const target = Math.max(0, Number(paidAmount) || 0);
    db.payments = db.payments.filter((p) => p.month_item_id !== monthItemId);
    if (target > 0) {
      db.payments.push({
        id: uid(),
        user_id: LOCAL_USER_ID,
        month_item_id: monthItemId,
        amount: target,
        paid_at: new Date().toISOString().slice(0, 10),
        note: "Ajuste manual de pago",
      });
    }
    item.paid_amount = target;
    item.remaining_amount = Math.max(0, Number(item.monthly_amount) - target);
    refreshMonth(db, item.month_id);
    await saveDb(db);
    return item;
  },

  async getPrefs(): Promise<NotificationPrefs> {
    const db = await ensureDb();
    return db.notification_prefs[0];
  },

  async updatePrefs(patch: Partial<NotificationPrefs>) {
    const db = await ensureDb();
    Object.assign(db.notification_prefs[0], patch);
    await saveDb(db);
    return db.notification_prefs[0];
  },

  async savePushSubscription(sub: Omit<PushSubscriptionRecord, "id" | "user_id">) {
    const db = await ensureDb();
    const existing = db.push_subscriptions.find((s) => s.endpoint === sub.endpoint);
    if (existing) {
      existing.p256dh = sub.p256dh;
      existing.auth = sub.auth;
    } else {
      db.push_subscriptions.push({
        id: uid(),
        user_id: LOCAL_USER_ID,
        ...sub,
      });
    }
    await saveDb(db);
  },

  async listPushSubscriptions() {
    const db = await ensureDb();
    return db.push_subscriptions;
  },

  async listDueReminders(daysAhead: number[]) {
    const db = await ensureDb();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const targets = new Set(
      daysAhead.map((d) => {
        const x = new Date(today);
        x.setDate(x.getDate() + d);
        return x.toISOString().slice(0, 10);
      }),
    );
    return db.month_items.filter(
      (i) => i.due_date && targets.has(i.due_date) && Number(i.remaining_amount) > 0,
    );
  },

  async listUnpaidWithoutPaidLoaded() {
    const db = await ensureDb();
    const { year, month } = currentYearMonth();
    const m = db.months.find((x) => x.year === year && x.month === month);
    if (!m) return [];
    return db.month_items.filter(
      (i) => i.month_id === m.id && Number(i.monthly_amount) > 0 && Number(i.paid_amount) === 0,
    );
  },

  async logNotification(channel: string, kind: string, payload: Record<string, unknown>) {
    const db = await ensureDb();
    db.notification_log.push({
      id: uid(),
      user_id: LOCAL_USER_ID,
      channel,
      kind,
      payload,
      sent_at: new Date().toISOString(),
    });
    await saveDb(db);
  },

  async readRaw() {
    return ensureDb();
  },
};
