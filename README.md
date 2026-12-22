# Debtia

Este repositorio (`macuadev/debtias`) es el duplicado anterior. El proyecto canónico se llama **Debtia** y vive en [macuadev/debtia](https://github.com/macuadev/debtia). La app en producción es Debtia, publicada en [https://debtias.vercel.app](https://debtias.vercel.app).

Dashboard privado para controlar deudas, tarjetas, cuotas y gastos del mes. Importa tu Excel `Deudas Mauri.xlsx`, permite registrar pagos y envía recordatorios por **email** y **push** (PWA).

## Stack

- Next.js + Tailwind
- Persistencia local (`data/db.json`) lista para usar ya
- Schema Supabase listo para producción (`supabase/schema.sql`)
- Deploy en Vercel + cron diario de recordatorios
- Resend (email) + Web Push (VAPID)

## Inicio rápido (local)

```bash
cd C:\Users\Macua\Documents\mis-deudas
npm install
npm run import:excel
npm run dev
```

Abrí [http://localhost:3000](http://localhost:3000)

**Login local**

- Email: `mauri@local`
- Contraseña: `deudas123`

(Cambiá con `LOCAL_AUTH_EMAIL` / `LOCAL_AUTH_PASSWORD` en `.env.local`)

## Qué hace

- **Dashboard:** deuda en tarjetas, a pagar, ya pagado, gasto del mes, neto vs salario, gráfico e historial
- **Deudas:** editar cuota, registrar pago parcial/total, agregar deudas
- **Proyección:** mes siguiente como si ya hubiera empezado, con suscripciones recurrentes, cuotas de préstamos (pagos extra y adelanto de cuotas), ingresos y saldo después de pagar
- **Historial:** todos los meses importados del Excel
- **Ajustes:** preferencias de email/push + activar notificaciones del navegador

## Importar / reimportar Excel

```bash
npm run import:excel
# o
EXCEL_PATH="C:\Users\Macua\Documents\Deudas Mauri.xlsx" npm run import:excel
```

## Publicar en Vercel (producción)

1. Creá un proyecto en [Supabase](https://supabase.com):
   - Ejecutá el SQL de `supabase/schema.sql`
   - Authentication → Email/Password habilitado
   - Creá tu usuario y copiá su UUID
2. Creá API key en [Resend](https://resend.com) y verificá dominio (o usá `onboarding@resend.dev` para pruebas)
3. Subí el repo a GitHub y conectalo a Vercel
4. Configurá variables de entorno (ver `.env.example`):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `NOTIFY_EMAIL`
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`
   - `CRON_SECRET`
   - `NEXT_PUBLIC_APP_URL` (URL de Vercel)
   - `SESSION_SECRET`
5. Importá el Excel y subí a Supabase:
   ```bash
   npm run import:excel
   SUPABASE_USER_ID=<tu-uuid> npm run push:supabase
   ```
6. En Vercel, el cron de `vercel.json` llama `/api/cron/reminders` cada día a las 12:00 UTC  
   (protegido con `Authorization: Bearer $CRON_SECRET`)
7. Login con el email/password de Supabase Auth

Con Supabase configurado (URL + anon + service role), la app usa la base remota automáticamente.

## Probar recordatorios

```bash
curl -H "Authorization: Bearer local-cron-secret" http://localhost:3000/api/cron/reminders
```

## Estructura útil

- `scripts/import-excel.ts` — importación del Excel
- `supabase/schema.sql` — tablas + RLS
- `src/app/(app)` — dashboard, deudas, proyección, historial, ajustes
- `src/lib/projection.ts` — cálculo de la proyección mensual
- `src/app/api/cron/reminders` — cron email + push
