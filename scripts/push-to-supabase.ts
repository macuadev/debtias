/**
 * Sube data/db.json a Supabase (service role).
 * Requiere: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_USER_ID
 *
 * 1. Creá el usuario en Supabase Auth
 * 2. Copiá su UUID
 * 3. SUPABASE_USER_ID=<uuid> npx tsx scripts/push-to-supabase.ts
 */
import { promises as fs } from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import type { AppDatabase } from "../src/lib/types";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const userId = process.env.SUPABASE_USER_ID;
  if (!url || !key || !userId) {
    throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY o SUPABASE_USER_ID");
  }

  const raw = await fs.readFile(path.join(process.cwd(), "data", "db.json"), "utf8");
  const db = JSON.parse(raw) as AppDatabase;
  const sb = createClient(url, key, { auth: { persistSession: false } });

  const remap = (id: string) => (id === "local-user" ? userId : id);

  console.log("Limpiando tablas del usuario…");
  for (const table of [
    "notification_log",
    "payments",
    "push_subscriptions",
    "month_items",
    "months",
    "debts",
    "notification_prefs",
  ]) {
    await sb.from(table).delete().eq("user_id", userId);
  }

  console.log("Insertando prefs…");
  await sb.from("notification_prefs").upsert({
    ...db.notification_prefs[0],
    user_id: userId,
  });

  console.log("Insertando debts…");
  if (db.debts.length) {
    const { error } = await sb.from("debts").insert(
      db.debts.map((d) => ({ ...d, user_id: remap(d.user_id) })),
    );
    if (error) throw error;
  }

  console.log("Insertando months…");
  if (db.months.length) {
    const { error } = await sb.from("months").insert(
      db.months.map((m) => ({ ...m, user_id: remap(m.user_id) })),
    );
    if (error) throw error;
  }

  console.log("Insertando month_items…");
  if (db.month_items.length) {
    const { error } = await sb.from("month_items").insert(
      db.month_items.map((i) => ({ ...i, user_id: remap(i.user_id) })),
    );
    if (error) throw error;
  }

  console.log("Insertando payments…");
  if (db.payments.length) {
    const { error } = await sb.from("payments").insert(
      db.payments.map((p) => ({ ...p, user_id: remap(p.user_id) })),
    );
    if (error) throw error;
  }

  console.log("Listo. Datos cargados para", userId);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
