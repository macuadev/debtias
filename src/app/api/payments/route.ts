import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getStore } from "@/lib/store";
import { z } from "zod";

const createSchema = z.object({
  monthItemId: z.string(),
  amount: z.number().positive(),
  note: z.string().optional(),
});

const revertSchema = z.object({
  monthItemId: z.string(),
  paidAmount: z.number().nonnegative().optional(),
});

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const parsed = createSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.message }, { status: 400 });
  }

  const store = getStore();
  const result = await store.registerPayment(
    parsed.data.monthItemId,
    parsed.data.amount,
    parsed.data.note,
  );
  return NextResponse.json(result);
}

/** Revierte pagos: por defecto deja pagado en 0. Opcional: paidAmount nuevo. */
export async function DELETE(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

  const parsed = revertSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.message }, { status: 400 });
  }

  const item = await getStore().revertPayments(
    parsed.data.monthItemId,
    parsed.data.paidAmount ?? 0,
  );
  return NextResponse.json(item);
}
