import { NextResponse } from "next/server";
import { useSupabase } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!useSupabase() || process.env.FORCE_LOCAL_AUTH === "true") {
    return NextResponse.json(
      { error: "En modo local usá mauri@local / deudas123 (o LOCAL_AUTH_*)" },
      { status: 400 },
    );
  }
  const body = await request.json();
  const email = String(body.email || "");
  const password = String(body.password || "");
  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({ email, password });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
