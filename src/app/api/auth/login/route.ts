import { NextResponse } from "next/server";
import { applyLocalSessionCookie, verifyLocalCredentials } from "@/lib/auth/session";
import { useSupabase } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const body = await request.json();
  const email = String(body.email || "");
  const password = String(body.password || "");

  if (useSupabase() && process.env.FORCE_LOCAL_AUTH !== "true") {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    return NextResponse.json({ ok: true, mode: "supabase" });
  }

  if (!verifyLocalCredentials(email, password)) {
    return NextResponse.json({ error: "Email o contraseña incorrectos" }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true, mode: "local" });
  return applyLocalSessionCookie(res, email);
}
