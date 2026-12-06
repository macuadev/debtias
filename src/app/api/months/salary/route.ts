import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getStore } from "@/lib/store";
import { z } from "zod";

const schema = z.object({
  year: z.number(),
  month: z.number(),
  salary: z.number().nonnegative(),
});

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.message }, { status: 400 });
  }
  const month = await getStore().updateSalary(
    parsed.data.year,
    parsed.data.month,
    parsed.data.salary,
  );
  return NextResponse.json(month);
}
