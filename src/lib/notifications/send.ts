import { sendNotification, setVapidDetails } from "web-push";
import { Resend } from "resend";
import { getStore } from "@/lib/store";
import { formatDate, formatGs } from "@/lib/money";
import { getAppUrl, useSupabase } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/server";
import type { MonthItem, NotificationPrefs, PushSubscriptionRecord } from "@/lib/types";
import { localStore } from "@/lib/store/local";

function configurePush() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:mauri@local";
  if (!publicKey || !privateKey) return false;
  setVapidDetails(subject, publicKey, privateKey);
  return true;
}

export async function sendEmailReminder(to: string, subject: string, html: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL || "Debtia <onboarding@resend.dev>";
  if (!key) {
    console.warn("[email] RESEND_API_KEY no configurada — omitiendo");
    return { ok: false, reason: "missing_key" as const };
  }
  const resend = new Resend(key);
  const result = await resend.emails.send({ from, to, subject, html });
  if (result.error) {
    console.error("[email]", result.error);
    return { ok: false, reason: "send_error" as const };
  }
  return { ok: true as const };
}

export async function sendPush(subs: PushSubscriptionRecord[], title: string, body: string, urlPath = "/deudas") {
  if (!configurePush()) {
    console.warn("[push] VAPID no configurado — omitiendo");
    return { ok: false, reason: "missing_vapid" as const };
  }
  const payload = JSON.stringify({
    title,
    body,
    url: `${getAppUrl()}${urlPath}`,
  });
  let sent = 0;
  for (const sub of subs) {
    try {
      await sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        payload,
      );
      sent += 1;
    } catch (err) {
      console.error("[push] fallo", err);
    }
  }
  return { ok: sent > 0, sent };
}

function itemLine(i: MonthItem) {
  return `<li><strong>${i.name}</strong>: ${formatGs(Number(i.remaining_amount))} (vence ${formatDate(i.due_date)})</li>`;
}

async function notifyBundle(
  prefs: NotificationPrefs,
  emailTo: string,
  subs: PushSubscriptionRecord[],
  title: string,
  body: string,
  html: string,
  kind: string,
  log: (channel: string, kind: string, payload: Record<string, unknown>) => Promise<void>,
) {
  if (prefs.email_enabled) {
    await sendEmailReminder(emailTo, title, html);
    await log("email", kind, { title });
  }
  if (prefs.push_enabled) {
    await sendPush(subs, title, body);
    await log("push", kind, { title });
  }
}

async function runLocalReminders() {
  const store = localStore;
  const prefs = await store.getPrefs();
  const remindDays = prefs.remind_days?.length ? prefs.remind_days : [3, 1, 0];
  const dueItems = await store.listDueReminders(remindDays);
  const emailTo = process.env.NOTIFY_EMAIL || process.env.LOCAL_AUTH_EMAIL || "mauri@local";
  const subs = await store.listPushSubscriptions();
  const results: { type: string; count: number }[] = [];

  if (dueItems.length) {
    const title = `Recordatorio: ${dueItems.length} pago(s) próximos`;
    const body = dueItems.map((i) => `${i.name}: ${formatGs(Number(i.remaining_amount))}`).join(" · ");
    const html = `
      <h2>Pagos pendientes / próximos</h2>
      <p>Registrá cuánto tenés que pagar y cuánto ya pagaste.</p>
      <ul>${dueItems.map(itemLine).join("")}</ul>
      <p><a href="${getAppUrl()}/deudas">Abrir Debtia</a></p>
    `;
    await notifyBundle(prefs, emailTo, subs, title, body, html, "due_reminder", (c, k, p) =>
      store.logNotification(c, k, p),
    );
    results.push({ type: "due", count: dueItems.length });
  }

  if (new Date().getDay() === 1 && prefs.weekly_unpaid_reminder) {
    const unpaid = await store.listUnpaidWithoutPaidLoaded();
    if (unpaid.length) {
      const title = `Cargá tus pagos: ${unpaid.length} sin registrar`;
      const body = unpaid.map((i) => i.name).join(", ");
      const html = `
        <h2>Deudas del mes sin pago registrado</h2>
        <ul>${unpaid.map(itemLine).join("")}</ul>
        <p><a href="${getAppUrl()}/deudas">Actualizar ahora</a></p>
      `;
      await notifyBundle(prefs, emailTo, subs, title, body, html, "weekly_unpaid", (c, k, p) =>
        store.logNotification(c, k, p),
      );
      results.push({ type: "weekly_unpaid", count: unpaid.length });
    }
  }
  return results;
}

async function runSupabaseReminders() {
  const admin = createAdminClient();
  const { data: prefsList } = await admin.from("notification_prefs").select("*");
  const results: { type: string; count: number; user_id: string }[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (const prefs of (prefsList || []) as NotificationPrefs[]) {
    const remindDays = prefs.remind_days?.length ? prefs.remind_days : [3, 1, 0];
    const dates = remindDays.map((d) => {
      const x = new Date(today);
      x.setDate(x.getDate() + d);
      return x.toISOString().slice(0, 10);
    });

    const { data: dueItems } = await admin
      .from("month_items")
      .select("*")
      .eq("user_id", prefs.user_id)
      .in("due_date", dates)
      .gt("remaining_amount", 0);

    const { data: profile } = await admin.from("profiles").select("email").eq("id", prefs.user_id).maybeSingle();
    const emailTo =
      process.env.NOTIFY_EMAIL || profile?.email || process.env.LOCAL_AUTH_EMAIL || "mauri@local";
    const { data: subs } = await admin
      .from("push_subscriptions")
      .select("*")
      .eq("user_id", prefs.user_id);

    const log = async (channel: string, kind: string, payload: Record<string, unknown>) => {
      await admin.from("notification_log").insert({
        user_id: prefs.user_id,
        channel,
        kind,
        payload,
      });
    };

    if (dueItems?.length) {
      const title = `Recordatorio: ${dueItems.length} pago(s) próximos`;
      const body = dueItems.map((i) => `${i.name}: ${formatGs(Number(i.remaining_amount))}`).join(" · ");
      const html = `
        <h2>Pagos pendientes / próximos</h2>
        <ul>${dueItems.map(itemLine).join("")}</ul>
        <p><a href="${getAppUrl()}/deudas">Abrir Debtia</a></p>
      `;
      await notifyBundle(
        prefs,
        emailTo,
        (subs || []) as PushSubscriptionRecord[],
        title,
        body,
        html,
        "due_reminder",
        log,
      );
      results.push({ type: "due", count: dueItems.length, user_id: prefs.user_id });
    }

    if (new Date().getDay() === 1 && prefs.weekly_unpaid_reminder) {
      const year = today.getFullYear();
      const month = today.getMonth() + 1;
      const { data: m } = await admin
        .from("months")
        .select("id")
        .eq("user_id", prefs.user_id)
        .eq("year", year)
        .eq("month", month)
        .maybeSingle();
      if (m) {
        const { data: unpaid } = await admin
          .from("month_items")
          .select("*")
          .eq("month_id", m.id)
          .gt("monthly_amount", 0)
          .eq("paid_amount", 0);
        if (unpaid?.length) {
          const title = `Cargá tus pagos: ${unpaid.length} sin registrar`;
          const body = unpaid.map((i) => i.name).join(", ");
          const html = `
            <h2>Deudas del mes sin pago registrado</h2>
            <ul>${unpaid.map(itemLine).join("")}</ul>
            <p><a href="${getAppUrl()}/deudas">Actualizar ahora</a></p>
          `;
          await notifyBundle(
            prefs,
            emailTo,
            (subs || []) as PushSubscriptionRecord[],
            title,
            body,
            html,
            "weekly_unpaid",
            log,
          );
          results.push({ type: "weekly_unpaid", count: unpaid.length, user_id: prefs.user_id });
        }
      }
    }
  }
  return results;
}

export async function runDailyReminders() {
  if (useSupabase() && process.env.FORCE_LOCAL_AUTH !== "true") {
    return runSupabaseReminders();
  }
  return runLocalReminders();
}

/** Helper para push desde UI autenticada */
export async function sendPushToCurrentUser(title: string, body: string, urlPath = "/deudas") {
  const store = getStore();
  const subs = await store.listPushSubscriptions();
  return sendPush(subs, title, body, urlPath);
}
