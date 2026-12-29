# Despliegue: GitHub + Vercel + Fly.io + Neon

Arquitectura usada para este proyecto:

```text
GitHub (main)
   ├── Vercel  → frontend React
   └── Fly.io  → backend Node/Express
                     └── Neon PostgreSQL
```

- `frontend/` se publica en Vercel.
- `backend/` se publica en Fly.io usando el `Dockerfile` de la raíz.
- La base de datos PostgreSQL vive en Neon y el backend se conecta con `DATABASE_URL`.
- El backend aplica las migraciones pendientes automáticamente al iniciar.

## Requisitos

- Repositorio en GitHub con este código.
- Cuenta de Vercel con el frontend conectado al repositorio.
- Cuenta de Fly.io. El plan Free incluye US$5 de uso mensual **agregando una tarjeta**; sin tarjeta solo hay US$1 de crédito de bienvenida.
- Proyecto de Neon con PostgreSQL.
- `flyctl` instalado y una terminal con `psql` para importar el volcado de datos.
- Un respaldo de la base actual. **No subas el volcado al repositorio**; `basededatos.sql` y `backups/` están ignorados por Git.

## 1. Crear la base en Neon

1. Crea un proyecto en Neon y elige una región cercana (por ejemplo, US East).
2. En **Connect**, selecciona la conexión **Direct** (no la de `pooler`) y copia la URL:

   ```text
   postgresql://usuario:password@host.neon.tech/neondb?sslmode=require
   ```

   Usa la conexión directa para que las migraciones y el bloqueo de arranque funcionen sin las restricciones del pooler de Neon.
3. Guarda esa URL como `DATABASE_URL` de Fly. No la pongas en archivos del repositorio.

La base debe tener el esquema base (`database/schema.sql` + `database/seedsxx.sql`) o el volcado de la base anterior. Las migraciones automáticas del backend agregan cambios incrementales, pero no crean el esquema base desde cero. Si vas a importar datos existentes, hazlo antes del primer despliegue.

## 2. Crear la app en Fly.io

Instala `flyctl` si aún no lo tienes. En Windows:

```powershell
winget install flyctl
```

Después:

```powershell
fly auth login
fly apps create cardiocosting-backend-2026
```

El nombre debe ser único en Fly. Si ya está tomado, cámbialo en `fly.toml` y usa el mismo nombre en los comandos. El archivo ya define:

- Región `iad` (puedes cambiarla).
- Dockerfile y puerto interno `8080`.
- Una máquina `shared-cpu-1x` de 256 MB.
- `auto_stop_machines = "off"` y `min_machines_running = 1` para que no se duerma.
- Verificación HTTP en `/health`.

Configura los secretos del backend:

```powershell
fly secrets set `
  DATABASE_URL="postgresql://usuario:password@host.neon.tech/neondb?sslmode=require" `
  JWT_SECRET="una-cadena-larga-y-aleatoria" `
  FRONTEND_URL="https://tu-frontend.vercel.app" `
  --app cardiocosting-backend-2026
```

Opcionalmente puedes agregar `DB_SSL=true` si tu URL de Neon no trae `sslmode=require`. El backend detecta `sslmode=require` automáticamente.

Para que los cambios de GitHub se desplieguen solos, puedes conectar el repositorio desde la integración de GitHub de Fly.io o usar `fly deploy` manualmente.

Despliega:

```powershell
fly deploy --app cardiocosting-backend-2026
fly logs --app cardiocosting-backend-2026
```

Comprueba el servicio:

```text
https://cardiocosting-backend-2026.fly.dev/health
```

Debe responder algo como:

```json
{"status":"ok","service":"cardiocosting-backend"}
```

## 3. Importar los datos

Si tienes un volcado de la base anterior (por ejemplo `basededatos.sql`), impórtalo en la base Neon **antes** de desplegar:

```powershell
psql "$env:NEON_DATABASE_URL" -v ON_ERROR_STOP=1 -f basededatos.sql
```

Si la base de Neon está completamente vacía y no tienes un volcado, inicializa el esquema base y los datos iniciales antes del despliegue:

```powershell
# schema.sql elimina y recrea las tablas: úsalo solo en una base vacía o de prueba.
psql "$env:NEON_DATABASE_URL" -v ON_ERROR_STOP=1 -f database/schema.sql
psql "$env:NEON_DATABASE_URL" -v ON_ERROR_STOP=1 -f database/seedsxx.sql
```

Para exportar desde una base de Render o cualquier PostgreSQL:

```powershell
pg_dump --no-owner --no-privileges --format=plain `
  --file=render.sql "$env:RENDER_DATABASE_URL"

psql "$env:NEON_DATABASE_URL" -v ON_ERROR_STOP=1 -f render.sql
```

Si la base anterior tiene tablas de la versión antigua, al iniciar el backend se ejecutarán las migraciones pendientes del proyecto. Si la base se inicializó con `schema.sql` y `seedsxx.sql` y no tiene usuarios, puedes crear el primer administrador:

```powershell
fly ssh console --app cardiocosting-backend-2026
# dentro del contenedor, en /app/backend:
npm run create-user -- --email admin@tudominio.com --password "UnaClaveLarga123" --nombre "Administrador" --rol ADMINISTRADOR --sede ibague
```

## 4. Configurar Vercel

En el proyecto de Vercel, agrega la variable de entorno de **Production**:

```text
VITE_API_URL=https://cardiocosting-backend-2026.fly.dev/api/v1
```

Después vuelve a desplegar el frontend. Sin esta variable, el frontend intentará llamar a `/api/v1` en su propio dominio y no encontrará el backend.

También configura `FRONTEND_URL` en Fly con el dominio de Vercel. Los dominios `*.vercel.app` están permitidos por CORS; si usas un dominio propio, debe ir en `FRONTEND_URL`.

## 5. Verificación

1. Abre el frontend y confirma el login.
2. Prueba el Dashboard, Sedes, Exámenes, Convenios y Simulador.
3. Revisa que `GET /health` responda 200.
4. Revisa los logs de Fly: `fly logs`.
5. Si algo falla, confirma que `DATABASE_URL` sea la conexión directa de Neon, que `JWT_SECRET` esté definido y que `VITE_API_URL` termine en `/api/v1`.

## Costos y recomendaciones

- **Fly.io:** el plan Free incluye US$5 de uso al mes con tarjeta; una máquina `shared-cpu-1x` de 256 MB cuesta aproximadamente US$2.19 al mes sin apagarse.
- **Neon:** el plan Free no tiene el vencimiento de 30 días de Render Postgres. Tiene un límite mensual de cómputo y suspende el cómputo por inactividad. Un uso intensivo 24/7 puede superar el plan gratuito.
- **Vercel:** el plan Hobby está orientado a uso personal/no comercial. Si CardioCosting se usa comercialmente, revisa el plan que corresponda.
- Para un sistema de una clínica, configura respaldos periódicos de la base (`pg_dump` a un almacenamiento externo) y considera planes pagos con soporte y backups.
