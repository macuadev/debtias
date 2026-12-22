import { createAdminClient } from "@/lib/supabase/server";
import type {
  DashboardSummary,
  Month,
  MonthItem,
  NotificationPrefs,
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
import { getSessionUser } from "@/lib/auth/session";

async function userId(): Promise<string> {
  const session = await getSessionUser();
  if (!session) throw new Error("No autorizado");
  return session.id;
}

async function refreshMonth(monthId: string, user: string) {
  const admin = createAdminClient();
  const { data: month } = await admin.from("months").select("*").eq("id", monthId).single();
  if (!month) return;
  const { data: items } = await admin.from("month_items").select("*").eq("month_id", monthId);
  const totals = recalculateMonthTotals(Number(month.salary), items || []);
  await admin.from("months").update(totals).eq("id", monthId).eq("user_id", user);
}

export const supabaseStore = {
  async getDashboard(ref?: { year: number; month: number }): Promise<DashboardSummary> {
    const uid = await userId();
    const admin = createAdminClient();
    const { year, month } = ref ?? currentYearMonth();
    const { data: m } = await admin
      .from("months")
      .select("*")
      .eq("user_id", uid)
      .eq("year", year)
      .eq("month", month)
      .maybeSingle();

    const { data: items } = m
      ? await admin.from("month_items").select("*").eq("month_id", m.id)
      : { data: [] as MonthItem[] };

    const list = (items || []) as MonthItem[];
    const cardsDebt = list
      .filter((i) => i.kind === "card")
      .reduce((s, i) => s + Number(i.total_amount || 0), 0);
    const toPay = list.reduce((s, i) => s + Math.max(0, Number(i.remaining_amount)), 0);
    const paid = list.reduce((s, i) => s + Number(i.paid_amount || 0), 0);
    const upcoming = [...list]
      .filter((i) => i.due_date && Number(i.remaining_amount) > 0)
      .sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)))
      .slice(0, 8);

    const { data: months } = await admin
      .from("months")
      .select("*")
      .eq("user_id", uid)
      .order("year")
      .order("month");

    const history = ((months || []) as Month[])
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
      spent: m ? Number(m.spent) : 0,
      salary: m ? Number(m.salary) : 0,
      net: m ? Number(m.net_total) : 0,
      month: (m as Month) || null,
      upcoming,
      items: list,
      history,
    };
  },

  async listMonths() {
    const uid = await userId();
    const admin = createAdminClient();
    const { data } = await admin
      .from("months")
      .select("*")
      .eq("user_id", uid)
      .order("year", { ascending: false })
      .order("month", { ascending: false });
    return (data || []) as Month[];
  },

  async getMonthDetail(year: number, month: number) {
    const uid = await userId();
    const admin = createAdminClient();
    const { data: m } = await admin
      .from("months")
      .select("*")
      .eq("user_id", uid)
      .eq("year", year)
      .eq("month", month)
      .maybeSingle();
    if (!m) return { month: null, items: [] as MonthItem[] };
    const { data: items } = await admin.from("month_items").select("*").eq("month_id", m.id);
    return { month: m as Month, items: (items || []) as MonthItem[] };
  },

  async getProjection(ref?: { year: number; month: number }) {
    const uid = await userId();
    const current = ref ?? currentYearMonth();
    const target = nextYearMonth(current.year, current.month);
    const [{ month: currentMonth, items: currentItems }, { month: nextMonth }] = await Promise.all([
      this.getMonthDetail(current.year, current.month),
      this.getMonthDetail(target.year, target.month),
    ]);

    const admin = createAdminClient();
    const { data: stored, error } = await admin
      .from("projection_plans")
      .select("*")
      .eq("user_id", uid)
      .eq("target_year", target.year)
      .eq("target_month", target.month)
      .maybeSingle();

    const row = error ? null : (stored as ProjectionPlanRecord | null);
    const plan: ProjectionPlan = row
      ? {
          targetYear: row.target_year,
          targetMonth: row.target_month,
          incomeSalary: row.income_salary,
          incomeExtra: Number(row.income_extra || 0),
          loans: row.loans || {},
          savingsMonthly: Number(row.savings_monthly || 0),
          spendingMonthly: row.spending_monthly == null ? null : Number(row.spending_monthly),
        }
      : emptyProjectionPlan(target.year, target.month);

    const { data: priorMonths } = await admin
      .from("months")
      .select("id, year, month")
      .eq("user_id", uid)
      .or(`year.lt.${current.year},and(year.eq.${current.year},month.lt.${current.month})`);
    const history: HistorySpend[] = [];
    for (const month of priorMonths || []) {
      const { data: rows } = await admin.from("month_items").select("*").eq("month_id", month.id);
      for (const item of (rows || []) as MonthItem[]) {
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
    const uid = await userId();
    const admin = createAdminClient();
    const { error } = await admin.from("projection_plans").upsert(
      {
        user_id: uid,
        target_year: plan.targetYear,
        target_month: plan.targetMonth,
        income_salary: plan.incomeSalary,
        income_extra: plan.incomeExtra,
        loans: plan.loans,
        savings_monthly: plan.savingsMonthly ?? 0,
        spending_monthly: plan.spendingMonthly ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,target_year,target_month" },
    );
    if (error) throw new Error(error.message);
    return this.getProjection({
      year: plan.targetMonth === 1 ? plan.targetYear - 1 : plan.targetYear,
      month: plan.targetMonth === 1 ? 12 : plan.targetMonth - 1,
    });
  },

  async updateSalary(year: number, month: number, salary: number) {
    const uid = await userId();
    const admin = createAdminClient();
    const { data: existing } = await admin
      .from("months")
      .select("*")
      .eq("user_id", uid)
      .eq("year", year)
      .eq("month", month)
      .maybeSingle();

    let monthRow = existing as Month | null;
    if (!monthRow) {
      const { data } = await admin
        .from("months")
        .insert({ user_id: uid, year, month, salary })
        .select("*")
        .single();
      monthRow = data as Month;
    } else {
      await admin.from("months").update({ salary }).eq("id", monthRow.id);
      monthRow = { ...monthRow, salary };
    }
    await refreshMonth(monthRow.id, uid);
    return monthRow;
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
    const uid = await userId();
    const admin = createAdminClient();
    const { data: item } = await admin.from("month_items").select("*").eq("id", itemId).single();
    if (!item) throw new Error("Item no encontrado");
    const next = { ...item, ...patch };
    next.remaining_amount = Math.max(0, Number(next.monthly_amount) - Number(next.paid_amount));
    const { data } = await admin
      .from("month_items")
      .update({
        ...patch,
        remaining_amount: next.remaining_amount,
        updated_at: new Date().toISOString(),
      })
      .eq("id", itemId)
      .eq("user_id", uid)
      .select("*")
      .single();
    await refreshMonth(item.month_id, uid);
    return data as MonthItem;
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
    const uid = await userId();
    const admin = createAdminClient();
    let { data: m } = await admin
      .from("months")
      .select("*")
      .eq("user_id", uid)
      .eq("year", input.year)
      .eq("month", input.month)
      .maybeSingle();
    if (!m) {
      const inserted = await admin
        .from("months")
        .insert({ user_id: uid, year: input.year, month: input.month, salary: 0 })
        .select("*")
        .single();
      m = inserted.data;
    }
    const paid = input.paid_amount ?? 0;
    const { data } = await admin
      .from("month_items")
      .insert({
        user_id: uid,
        month_id: m!.id,
        name: input.name,
        kind: input.kind,
        is_subscription: input.is_subscription,
        total_amount: input.total_amount,
        monthly_amount: input.monthly_amount,
        paid_amount: paid,
        remaining_amount: Math.max(0, input.monthly_amount - paid),
        next_month_balance: Math.max(0, input.total_amount - paid),
        due_date: input.due_date ?? null,
      })
      .select("*")
      .single();
    await refreshMonth(m!.id, uid);
    return data as MonthItem;
  },

  async registerPayment(monthItemId: string, amount: number, note?: string) {
    const uid = await userId();
    const admin = createAdminClient();
    const { data: item } = await admin.from("month_items").select("*").eq("id", monthItemId).single();
    if (!item) throw new Error("Item no encontrado");
    const { data: payment } = await admin
      .from("payments")
      .insert({
        user_id: uid,
        month_item_id: monthItemId,
        amount,
        paid_at: new Date().toISOString().slice(0, 10),
        note: note ?? null,
      })
      .select("*")
      .single();
    const paid_amount = Number(item.paid_amount) + amount;
    const remaining_amount = Math.max(0, Number(item.monthly_amount) - paid_amount);
    const { data: updated } = await admin
      .from("month_items")
      .update({ paid_amount, remaining_amount, updated_at: new Date().toISOString() })
      .eq("id", monthItemId)
      .select("*")
      .single();
    await refreshMonth(item.month_id, uid);
    return { payment, item: updated as MonthItem };
  },

  async revertPayments(monthItemId: string, paidAmount = 0) {
    const uid = await userId();
    const admin = createAdminClient();
    const { data: item } = await admin.from("month_items").select("*").eq("id", monthItemId).single();
    if (!item) throw new Error("Item no encontrado");
    const target = Math.max(0, Number(paidAmount) || 0);
    await admin.from("payments").delete().eq("month_item_id", monthItemId).eq("user_id", uid);
    if (target > 0) {
      await admin.from("payments").insert({
        user_id: uid,
        month_item_id: monthItemId,
        amount: target,
        paid_at: new Date().toISOString().slice(0, 10),
        note: "Ajuste manual de pago",
      });
    }
    const remaining_amount = Math.max(0, Number(item.monthly_amount) - target);
    const { data: updated } = await admin
      .from("month_items")
      .update({
        paid_amount: target,
        remaining_amount,
        updated_at: new Date().toISOString(),
      })
      .eq("id", monthItemId)
      .eq("user_id", uid)
      .select("*")
      .single();
    await refreshMonth(item.month_id, uid);
    return updated as MonthItem;
  },

  async getPrefs(): Promise<NotificationPrefs> {
    const uid = await userId();
    const admin = createAdminClient();
    const { data } = await admin.from("notification_prefs").select("*").eq("user_id", uid).maybeSingle();
    if (data) return data as NotificationPrefs;
    const inserted = await admin
      .from("notification_prefs")
      .insert({ user_id: uid })
      .select("*")
      .single();
    return inserted.data as NotificationPrefs;
  },

  async updatePrefs(patch: Partial<NotificationPrefs>) {
    const uid = await userId();
    const admin = createAdminClient();
    const { data } = await admin
      .from("notification_prefs")
      .upsert({ user_id: uid, ...patch, updated_at: new Date().toISOString() })
      .select("*")
      .single();
    return data as NotificationPrefs;
  },

  async savePushSubscription(sub: Omit<PushSubscriptionRecord, "id" | "user_id">) {
    const uid = await userId();
    const admin = createAdminClient();
    await admin.from("push_subscriptions").upsert(
      {
        user_id: uid,
        endpoint: sub.endpoint,
        p256dh: sub.p256dh,
        auth: sub.auth,
      },
      { onConflict: "user_id,endpoint" },
    );
  },

  async listPushSubscriptions() {
    const uid = await userId();
    const admin = createAdminClient();
    const { data } = await admin.from("push_subscriptions").select("*").eq("user_id", uid);
    return (data || []) as PushSubscriptionRecord[];
  },

  async listDueReminders(daysAhead: number[]) {
    const uid = await userId();
    const admin = createAdminClient();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dates = daysAhead.map((d) => {
      const x = new Date(today);
      x.setDate(x.getDate() + d);
      return x.toISOString().slice(0, 10);
    });
    const { data } = await admin
      .from("month_items")
      .select("*")
      .eq("user_id", uid)
      .in("due_date", dates)
      .gt("remaining_amount", 0);
    return (data || []) as MonthItem[];
  },

  async listUnpaidWithoutPaidLoaded() {
    const uid = await userId();
    const admin = createAdminClient();
    const { year, month } = currentYearMonth();
    const { data: m } = await admin
      .from("months")
      .select("id")
      .eq("user_id", uid)
      .eq("year", year)
      .eq("month", month)
      .maybeSingle();
    if (!m) return [];
    const { data } = await admin
      .from("month_items")
      .select("*")
      .eq("month_id", m.id)
      .gt("monthly_amount", 0)
      .eq("paid_amount", 0);
    return (data || []) as MonthItem[];
  },

  async logNotification(channel: string, kind: string, payload: Record<string, unknown>) {
    const uid = await userId();
    const admin = createAdminClient();
    await admin.from("notification_log").insert({
      user_id: uid,
      channel,
      kind,
      payload,
    });
  },
};
