# Debtia — scripts Supabase

Ejecutá estos archivos en el **SQL Editor** de tu proyecto Supabase (en este orden):

1. [`001_schema.sql`](./001_schema.sql) — tablas e índices  
2. [`002_rls.sql`](./002_rls.sql) — políticas RLS + trigger de usuario nuevo  
3. [`005_projection.sql`](./005_projection.sql) — plan de proyección del mes siguiente (si la base ya existía)  

## Pasos

1. Creá el proyecto en [supabase.com](https://supabase.com) (nombre sugerido: **Debtia**)
2. Abrí **SQL Editor** → **New query**
3. Pegá el contenido de `001_schema.sql` → **Run**
4. Nueva query con `002_rls.sql` → **Run**
5. En **Authentication → Providers**, dejá Email habilitado
6. Creá tu usuario (Sign up) o desde Authentication → Users
7. Copiá URL / anon key / service_role a `.env.local` / Vercel

## Subir datos del Excel

```bash
npm run import:excel
$env:NEXT_PUBLIC_SUPABASE_URL="..."
$env:SUPABASE_SERVICE_ROLE_KEY="..."
$env:SUPABASE_USER_ID="tu-uuid-de-auth"
npm run push:supabase
```
