import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { useSupabase } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export const SESSION_COOKIE = "mis_deudas_session";

function secret() {
  return process.env.SESSION_SECRET || "mis-deudas-dev-secret-change-me";
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("hex");
}

export type SessionUser = {
  id: string;
  email: string;
  mode: "local" | "supabase";
};

function buildLocalSessionValue(email: string) {
  const payload = Buffer.from(
    JSON.stringify({
      id: "local-user",
      email,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 30,
    }),
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function applyLocalSessionCookie(res: NextResponse, email: string) {
  res.cookies.set(SESSION_COOKIE, buildLocalSessionValue(email), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}

export function clearLocalSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    path: "/",
    maxAge: 0,
  });
  return res;
}

export async function getSessionUser(): Promise<SessionUser | null> {
  if (useSupabase() && process.env.FORCE_LOCAL_AUTH !== "true") {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) return null;
    return {
      id: data.user.id,
      email: data.user.email ?? "",
      mode: "supabase",
    };
  }

  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return null;
  const expected = sign(payload);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  } catch {
    return null;
  }
  const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
    id: string;
    email: string;
    exp: number;
  };
  if (decoded.exp < Date.now()) return null;
  return { id: decoded.id, email: decoded.email, mode: "local" };
}

export async function setLocalSession(email: string) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, buildLocalSessionValue(email), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearLocalSession() {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
}

export function verifyLocalCredentials(email: string, password: string): boolean {
  const expectedEmail = process.env.LOCAL_AUTH_EMAIL || "mauri@local";
  const expectedPassword = process.env.LOCAL_AUTH_PASSWORD || "deudas123";
  return email.trim().toLowerCase() === expectedEmail.toLowerCase() && password === expectedPassword;
}
