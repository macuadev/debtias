import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getStore } from "@/lib/store";
import { z } from "zod";

const loanSchema = z.object({
  extraInstallments: z.number().int().min(0).max(36),
  customAmount: z.number().nonnegative().nullable(),
});

const schema = z.object({
  targetYear: z.number().int(),
  targetMonth: z.number().int().min(1).max(12),
  incomeSalary: z.number().nonnegative().nullable(),
  incomeExtra: z.number().nonnegative(),
  loans: z.record(z.string(), loanSchema),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  return NextResponse.json(await getStore().getProjection());
}

export async function PUT(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.message }, { status: 400 });
  }
  const saved = await getStore().saveProjectionPlan(parsed.data);
  return NextResponse.json(saved);
}
