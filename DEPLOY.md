# Guía de publicación — Debtia

## Ya funciona en tu PC

```bash
cd C:\Users\Macua\Documents\mis-deudas
npm run import:excel   # ya corrido: 26 meses / 240 items
npm run dev
```

- URL: http://localhost:3000  
- Login: `mauri@local` / `deudas123`

## Publicar (Vercel + Supabase + Resend)

### 1. Supabase
1. Creá un proyecto en https://supabase.com
2. SQL Editor → pegá y ejecutá `supabase/schema.sql`
3. Authentication → Providers → Email habilitado
4. Creá tu usuario (email + password)
5. Copiá de Settings → API:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - anon public → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - service_role → `SUPABASE_SERVICE_ROLE_KEY`
6. Copiá el UUID del usuario (Authentication → Users)

### 2. Subir datos del Excel
```bash
npm run import:excel
# con las vars de Supabase en el entorno:
$env:NEXT_PUBLIC_SUPABASE_URL="..."
$env:SUPABASE_SERVICE_ROLE_KEY="..."
$env:SUPABASE_USER_ID="tu-uuid"
npm run push:supabase
```

### 3. Resend (email)
1. https://resend.com → API Key
2. `RESEND_API_KEY=re_...`
3. `RESEND_FROM_EMAIL=Debtia <onboarding@resend.dev>` (pruebas) o tu dominio
4. `NOTIFY_EMAIL=tu@email.com`

### 4. Vercel
1. En la terminal: `npx vercel login`
2. Desde la carpeta del proyecto: `npx vercel --prod`
3. O conectá el repo en https://vercel.com/new
4. Cargá todas las variables de `.env.example` en Project → Settings → Environment Variables
5. Seteá `NEXT_PUBLIC_APP_URL` a la URL de Vercel (ej. `https://mis-deudas.vercel.app`)
6. El cron diario queda definido en `vercel.json` (`/api/cron/reminders`)

### 5. Push en el celular
1. Abrí la URL publicada en Chrome
2. Instalar app / Agregar a pantalla de inicio
3. Entrá a **Ajustes** → Activar notificaciones push

## Checklist de variables

| Variable | Para qué |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Auth + DB |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Cliente |
| `SUPABASE_SERVICE_ROLE_KEY` | Import / cron |
| `RESEND_API_KEY` | Emails |
| `NOTIFY_EMAIL` | Destino de avisos |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Push |
| `VAPID_PRIVATE_KEY` | Push |
| `CRON_SECRET` | Proteger cron |
| `NEXT_PUBLIC_APP_URL` | Links en mails |
| `SESSION_SECRET` | Sesión local |

Las claves VAPID de ejemplo ya están en `.env.example` / `.env.local`. Podés regenerarlas con:

```bash
node -e "console.log(JSON.stringify(require('web-push').generateVAPIDKeys()))"
```
