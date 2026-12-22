import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { emptyProjectionPlan, projectNextMonth } from "./projection";
import type { Month, MonthItem } from "./types";

function month(partial: Partial<Month> = {}): Month {
  return {
    id: "m1",
    user_id: "u",
    year: 2026,
    month: 12,
    salary: 18_000_000,
    spent: 0,
    still_to_pay: 0,
    net_total: 0,
    notes: null,
    ...partial,
  };
}

function item(partial: Partial<MonthItem> & Pick<MonthItem, "name" | "kind">): MonthItem {
  return {
    id: partial.id || partial.name,
    user_id: "u",
    month_id: "m1",
    debt_id: partial.debt_id ?? partial.name,
    is_subscription: partial.is_subscription ?? partial.kind === "subscription",
    total_amount: 0,
    monthly_amount: 0,
    paid_amount: 0,
    remaining_amount: 0,
    next_month_balance: 0,
    months_remaining: null,
    emission_date: null,
    due_date: "2026-12-10",
    next_due_date: "2027-01-10",
    ...partial,
  };
}

describe("projectNextMonth", () => {
  it("repite suscripciones pagadas con el mismo monto", () => {
    const projection = projectNextMonth({
      currentMonth: month(),
      currentItems: [
        item({
          name: "Spotify",
          kind: "subscription",
          monthly_amount: 45_000,
          paid_amount: 45_000,
          remaining_amount: 0,
          total_amount: 45_000,
        }),
      ],
      nextMonth: null,
      plan: emptyProjectionPlan(2027, 1),
    });
    assert.equal(projection.items.length, 1);
    assert.equal(projection.items[0].monthlyAmount, 45_000);
    assert.equal(projection.toAllocate, 45_000);
  });

  it("baja la cuota del préstamo cuando hubo pagos extra", () => {
    const projection = projectNextMonth({
      currentMonth: month(),
      currentItems: [
        item({
          name: "Prestamo Atlas",
          kind: "loan",
          total_amount: 8_000_000,
          monthly_amount: 650_000,
          paid_amount: 1_300_000,
          remaining_amount: 0,
          next_month_balance: 7_350_000,
          months_remaining: 14,
        }),
      ],
      nextMonth: null,
      plan: emptyProjectionPlan(2027, 1),
    });
    const loan = projection.items[0];
    assert.ok(loan.monthlyAmount < 650_000);
    assert.equal(loan.extraPaidThisMonth, 650_000);
    assert.ok(loan.totalAmount < 7_350_000);
  });

  it("sube el pago del mes siguiente al adelantar cuotas extra", () => {
    const base = projectNextMonth({
      currentMonth: month(),
      currentItems: [
        item({
          name: "Prestamo GNB",
          kind: "loan",
          total_amount: 3_200_000,
          monthly_amount: 400_000,
          paid_amount: 400_000,
          remaining_amount: 0,
          next_month_balance: 2_800_000,
          months_remaining: 8,
        }),
      ],
      nextMonth: null,
      plan: emptyProjectionPlan(2027, 1),
    });
    const boosted = projectNextMonth({
      currentMonth: month(),
      currentItems: [
        item({
          name: "Prestamo GNB",
          kind: "loan",
          total_amount: 3_200_000,
          monthly_amount: 400_000,
          paid_amount: 400_000,
          remaining_amount: 0,
          next_month_balance: 2_800_000,
          months_remaining: 8,
        }),
      ],
      nextMonth: null,
      plan: {
        ...emptyProjectionPlan(2027, 1),
        loans: { "Prestamo GNB": { extraInstallments: 2, customAmount: null } },
      },
    });
    assert.equal(base.items[0].monthlyAmount, 400_000);
    assert.equal(boosted.items[0].monthlyAmount, 1_200_000);
    assert.ok((boosted.items[0].cuotaAfterPlan ?? 0) <= 400_000);
    assert.ok((boosted.items[0].remainingBalance ?? 0) < (base.items[0].remainingBalance ?? 0));
  });

  it("calcula ingresos, deudas y sobrante", () => {
    const projection = projectNextMonth({
      currentMonth: month({ salary: 9_000_000 }),
      currentItems: [
        item({
          name: "Internet",
          kind: "subscription",
          monthly_amount: 180_000,
          paid_amount: 180_000,
          remaining_amount: 0,
        }),
      ],
      nextMonth: month({ year: 2027, month: 1, salary: 9_500_000 }),
      plan: { ...emptyProjectionPlan(2027, 1), incomeExtra: 200_000 },
    });
    assert.equal(projection.incomeSalary, 9_500_000);
    assert.equal(projection.incomeTotal, 9_700_000);
    assert.equal(projection.toAllocate, 180_000);
    assert.equal(projection.leftover, 9_520_000);
    assert.equal(projection.decemberContext, true);
    assert.equal(projection.currentMonthPaid, true);
    assert.equal(projection.canShowNextMonth, true);
    assert.equal(projection.currentMonthBalance, 0);
  });

  it("no muestra enero si diciembre todavía tiene saldo", () => {
    const projection = projectNextMonth({
      currentMonth: month({ still_to_pay: 45_000 }),
      currentItems: [
        item({
          name: "Spotify",
          kind: "subscription",
          monthly_amount: 45_000,
          paid_amount: 0,
          remaining_amount: 45_000,
          total_amount: 45_000,
        }),
      ],
      nextMonth: null,
      plan: emptyProjectionPlan(2027, 1),
    });
    assert.equal(projection.canShowNextMonth, false);
    assert.equal(projection.currentMonthBalance, 45_000);
    assert.equal(projection.items.length, 0);
    assert.equal(projection.toAllocate, 0);
    assert.equal(projection.outlook.months.length, 0);
  });

  it("proyecta cuotas fijas mes a mes y tarjetas variables por promedio", () => {
    const projection = projectNextMonth({
      currentMonth: month(),
      currentItems: [
        item({
          name: "Prestamo GNB",
          kind: "loan",
          total_amount: 3_200_000,
          monthly_amount: 400_000,
          paid_amount: 400_000,
          remaining_amount: 0,
          next_month_balance: 2_800_000,
          months_remaining: 8,
        }),
        item({
          name: "TC ITAU",
          kind: "card",
          total_amount: 4_500_000,
          monthly_amount: 1_200_000,
          paid_amount: 1_200_000,
          remaining_amount: 0,
          next_month_balance: 3_300_000,
        }),
      ],
      nextMonth: null,
      plan: emptyProjectionPlan(2027, 1),
      history: [
        { year: 2026, month: 10, debtKey: "TC ITAU", name: "TC ITAU", monthlyAmount: 900_000, paidAmount: 900_000 },
        { year: 2026, month: 11, debtKey: "TC ITAU", name: "TC ITAU", monthlyAmount: 1_500_000, paidAmount: 1_500_000 },
        { year: 2026, month: 12, debtKey: "TC ITAU", name: "TC ITAU", monthlyAmount: 1_200_000, paidAmount: 1_200_000 },
      ],
      horizon: 4,
    });
    assert.equal(projection.outlook.months.length, 4);
    const loanMonths = projection.outlook.months.map(
      (entry) => entry.items.find((row) => row.name === "Prestamo GNB")?.amount,
    );
    assert.deepEqual(loanMonths, [400_000, 400_000, 400_000, 400_000]);
    const card = projection.outlook.months[0].items.find((row) => row.name === "TC ITAU");
    assert.equal(card?.mode, "average");
    assert.equal(card?.amount, 1_200_000);
    assert.equal(projection.items.find((row) => row.name === "TC ITAU")?.monthlyAmount, 1_200_000);
    assert.ok(projection.outlook.horizonTotal > projection.toAllocate);
  });

  it("reparte el sobrante entre ahorro y gastos si se paga todo a tiempo", () => {
    const projection = projectNextMonth({
      currentMonth: month({ salary: 9_500_000 }),
      currentItems: [
        item({
          name: "Internet",
          kind: "subscription",
          monthly_amount: 180_000,
          paid_amount: 180_000,
          remaining_amount: 0,
        }),
      ],
      nextMonth: month({ year: 2027, month: 1, salary: 1_180_000 }),
      plan: {
        ...emptyProjectionPlan(2027, 1),
        incomeSalary: 1_180_000,
        savingsMonthly: 300_000,
        spendingMonthly: null,
      },
      horizon: 3,
    });
    assert.equal(projection.cashPlan.length, 3);
    assert.equal(projection.outlook.months[2].items[0]?.name, "Internet");
    const january = projection.cashPlan[0];
    assert.equal(january.debts, 180_000);
    assert.equal(january.leftover, 1_000_000);
    assert.equal(january.savings, 300_000);
    assert.equal(january.spending, 700_000);
    assert.equal(january.unallocated, 0);
  });
});
