export type DebtKind = "card" | "subscription" | "loan" | "other";

export type Profile = {
  id: string;
  email: string | null;
  display_name: string | null;
};

export type NotificationPrefs = {
  user_id: string;
  email_enabled: boolean;
  push_enabled: boolean;
  remind_days: number[];
  weekly_unpaid_reminder: boolean;
};

export type Debt = {
  id: string;
  user_id: string;
  name: string;
  kind: DebtKind;
  is_subscription: boolean;
  total_amount: number;
  monthly_amount: number;
  due_day: number | null;
  next_due_date: string | null;
  months_remaining: number | null;
  active: boolean;
};

export type Month = {
  id: string;
  user_id: string;
  year: number;
  month: number;
  salary: number;
  spent: number;
  still_to_pay: number;
  net_total: number;
  notes: string | null;
};

export type MonthItem = {
  id: string;
  user_id: string;
  month_id: string;
  debt_id: string | null;
  name: string;
  kind: DebtKind;
  is_subscription: boolean;
  total_amount: number;
  monthly_amount: number;
  paid_amount: number;
  remaining_amount: number;
  next_month_balance: number;
  months_remaining: number | null;
  emission_date: string | null;
  due_date: string | null;
  next_due_date: string | null;
};

export type Payment = {
  id: string;
  user_id: string;
  month_item_id: string;
  amount: number;
  paid_at: string;
  note: string | null;
};

export type PushSubscriptionRecord = {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
};

export type ProjectionLoanPlan = {
  extraInstallments: number;
  customAmount: number | null;
};

export type ProjectionPlanRecord = {
  user_id: string;
  target_year: number;
  target_month: number;
  income_salary: number | null;
  income_extra: number;
  loans: Record<string, ProjectionLoanPlan>;
  savings_monthly: number;
  spending_monthly: number | null;
};

export type AppDatabase = {
  profiles: Profile[];
  notification_prefs: NotificationPrefs[];
  debts: Debt[];
  months: Month[];
  month_items: MonthItem[];
  payments: Payment[];
  push_subscriptions: PushSubscriptionRecord[];
  projection_plans: ProjectionPlanRecord[];
  notification_log: {
    id: string;
    user_id: string;
    channel: string;
    kind: string;
    payload: Record<string, unknown>;
    sent_at: string;
  }[];
};

export type DashboardSummary = {
  cardsDebt: number;
  toPay: number;
  paid: number;
  spent: number;
  salary: number;
  net: number;
  month: Month | null;
  upcoming: MonthItem[];
  items: MonthItem[];
  history: { label: string; spent: number; still_to_pay: number }[];
};
