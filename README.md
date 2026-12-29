# CardioCosting — Cirugía Cardiovascular Siglo XXI

Aplicación de costos, rentabilidad por procedimiento, convenios y simulación financiera para la red de sedes.

- **Backend:** Node.js + Express 5 + PostgreSQL (`backend/`)
- **Frontend:** React 19 + Vite 8 + Tailwind CSS 4 (`frontend/`)
- **Base de datos:** scripts en `database/`

## Requisitos

- Node.js 20 o superior
- PostgreSQL 15 o superior
- `psql` para cargar el esquema y los datos iniciales

## Instalación de la base de datos (instalación limpia)

> `database/schema.sql` **elimina y recrea** las tablas. No lo ejecutes sobre una base con datos reales.

```bash
createdb cardiocosting_db
psql -U postgres -d cardiocosting_db -f database/schema.sql
psql -U postgres -d cardiocosting_db -f database/seedsxx.sql
```

Si ya tienes una base en uso, no ejecutes `schema.sql`; revisa la sección «Bases existentes y migraciones» más abajo.

## Bases existentes y migraciones

Para actualizar una base existente sin borrar datos:

```bash
cd backend
npm run migrate
```

Los archivos están en `database/migrations/` y se aplican en orden; los ya ejecutados se registran en la tabla `migraciones`. La migración `001_volumenes_sede_examen.sql` crea la tabla de volúmenes explícitos por sede y examen, `002_auditoria.sql` crea la tabla de auditoría, `003_examen_roles_minutos.sql` crea la tabla de minutos de roles adicionales por examen y `004_sedes_costos_adicionales.sql` crea la tabla de costos fijos adicionales por sede.

## Configuración del backend

```bash
cd backend
npm install
copy .env.example .env        # En PowerShell; en bash: cp .env.example .env
```

Edita `backend/.env` y completa:

- `DB_PASSWORD` con la contraseña real de PostgreSQL.
- `JWT_SECRET` con un valor aleatorio largo. Ejemplo para generarlo:
  ```bash
  node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
  ```
- `FRONTEND_URL` con la URL desde la que se abre el frontend. Por defecto `http://localhost:5175`.
- `HOST`: déjalo en `127.0.0.1` para uso local. Usa `0.0.0.0` solo si necesitas acceso desde otros equipos.

No hay usuarios ni contraseñas por defecto. Crea el primer usuario:

```bash
npm run create-user -- --email admin@tudominio.com --password "UnaClaveLarga123" --nombre "Administrador" --rol ADMINISTRADOR --sede ibague
```

También puedes pasar la contraseña con la variable de entorno `USUARIO_PASSWORD` para que no quede en el historial del shell. El mismo comando actualiza la contraseña y el rol si el correo ya existe.

Inicia el servidor:

```bash
npm run dev     # con nodemon
# o
npm start
```

El backend escucha en `http://127.0.0.1:5000` por defecto.

## Configuración del frontend (desarrollo)

```bash
cd frontend
npm install
npm run dev
```

La aplicación queda en `http://127.0.0.1:5175`.

El frontend llama al API con la ruta relativa `/api/v1`. En desarrollo Vite reenvía `/api` al backend en `http://127.0.0.1:5000` (configurable con `VITE_API_PROXY`); no hace falta una URL absoluta.

## Modo producción (frontend servido por el backend)

```bash
cd frontend
npm run build
cd ../backend
npm start
```

El backend detecta `frontend/dist/index.html` y sirve la SPA en `http://127.0.0.1:5000`, con el API en `/api/v1` en el mismo origen. Recompila el frontend cada vez que cambies su código. El servicio estático se puede desactivar con `SERVE_FRONTEND=false`.

No uses `npm run dev` del frontend para producción.

## Acceso desde otros equipos de la red local (opcional)

Producción, misma origen:

1. Compila el frontend (`npm run build`).
2. En `backend/.env`: `HOST=0.0.0.0`.
3. Reinicia el backend y abre `http://IP-DEL-SERVIDOR:5000`. No hace falta configurar `VITE_API_URL`, porque frontend y API comparten origen.
4. Autoriza el puerto 5000 en el firewall de Windows.

Desarrollo con Vite:

1. En `frontend/.env`: `VITE_HOST=0.0.0.0` (el proxy de Vite reenvía `/api` al backend local).
2. Reinicia Vite y abre `http://IP-DEL-SERVIDOR:5175`.
3. Autoriza los puertos 5000 y 5175 si accedes al API directamente; si usas el proxy, basta con 5175.

No uses `0.0.0.0` en redes que no controlas.

## Roles y permisos

| Acción | ADMINISTRADOR | FINANZAS | COORDINADOR_SEDE |
|---|---|---|---|
| Consultar sedes, nómina, insumos, convenios, exámenes, volúmenes, evaluador y simulador | Sí | Sí | Sí |
| Crear/editar costos fijos y sedes | Sí | No | No |
| Gestionar costos fijos adicionales por sede | Sí | No | No |
| Crear/editar/eliminar exámenes | Sí | No | No |
| Asignar minutos de roles adicionales por examen | Sí | No | No |
| Crear/editar nómina (`personal_cargos`) | Sí | No | No |
| Crear/editar insumos | Sí | No | No |
| Crear convenios y editar tarifas | Sí | Sí | No |
| Actualizar volúmenes por sede y examen | Sí | No | Sí |
| Guardar escenarios del simulador | Sí | Sí | No |
| Consultar historial de escenarios | Sí | Sí | Sí |
| Consultar auditoría de cambios | Sí | No | No |

Los permisos se validan en el backend en cada ruta; la interfaz oculta o deshabilita controles según el rol. El rol y el estado `activo` se consultan en la base de datos en cada petición, por lo que un cambio de rol o una desactivación aplican sin esperar a que expire el token.

## Flujo de trabajo guiado

El menú ordena la preparación de datos antes de simular: **1 Sedes, 2 Personal, 3 Exámenes, 4 Insumos, 5 Convenios, 6 Volúmenes, 7 Evaluador y 8 Simulador**. El Dashboard muestra la misma ruta y cada pantalla tiene una guía desplegable; cada campo incluye además una ayuda contextual al pasar el cursor o enfocarlo.

## Reglas de cálculo

- **Costo por minuto:** `sueldo_base × (1 + provisiones/100) / horas_mes / 60`. Los roles `medico` y `asistencial` usan los minutos base de cada examen; los roles adicionales usan los minutos configurados en la tabla `examen_roles_minutos` para cada examen.
- **Costo del examen:** minutos médicos/asistenciales, minutos de roles adicionales, insumos, depreciación de equipos y la parte prorrateada de los gastos fijos de la sede.
- **Costos fijos:** se suman los cuatro costos base de la sede (arriendo, servicios, nómina administrativa y mantenimiento) más los conceptos adicionales de `sedes_costos_adicionales`. El total se divide entre el volumen mensual de la sede.
- **Volumen por sede y examen:** si la sede tiene filas en `volumenes_sede_examen`, se usan esos valores; si no tiene ninguna, su volumen se reparte entre los exámenes según el mix global (`examenes.volumen_mes_proyectado`). Al guardar volúmenes explícitos, se recalcula el total de la sede.
- **Insumos detallados:** si un examen tiene filas en `insumos_detalle`, su costo de insumos es la suma de esas filas; en caso contrario se usa `examenes.costo_insumos_directos`.
- **Convenio General:** al iniciar, el backend lo crea si no existe y completa sus tarifas faltantes con la tarifa SOAT de referencia de cada examen. No genera tarifas en 0. Un 0 solo aparece si se configuró explícitamente.
- **Edición de exámenes:** cambiar la tarifa SOAT de referencia o el volumen global de un examen no sobrescribe automáticamente las tarifas ya configuradas en los convenios ni los volúmenes explícitos por sede.
- **Margen %:** se muestra «—» cuando la tarifa es 0, porque no está definido como porcentaje de una tarifa inexistente.

## Identidad visual

La interfaz usa la identidad de [cardiosigloxxi.com](https://cardiosigloxxi.com/):

- Verde principal: `#80BA14`.
- Cian secundario: `#10B0CC`.
- Neutros: texto `#6D706D`, oscuro `#1A1C16`, fondo claro `#F4F5F9`.
- Tipografías: **Poppins** para títulos y **Roboto** para texto, autoalojadas en `frontend/public/fonts` (SIL Open Font License).
- Logo y favicon tomados del sitio.

## Seguridad

- No hay credenciales por defecto en el código, la interfaz ni los seeds.
- El inicio de sesión usa bcrypt, responde con un mensaje genérico ante credenciales incorrectas y limita los intentos fallidos (10 cada 15 minutos por IP + correo).
- El token JWT expira a las 8 horas por defecto (`JWT_EXPIRES_IN`). El backend valida en cada petición que el usuario siga activo y con el rol vigente.
- No se aceptan orígenes CORS de terceros; el allowlist sale de `FRONTEND_URL` y de los puertos locales de desarrollo.
- El cambio de contraseña está disponible desde el botón «Clave» de la barra superior (`POST /auth/password`).
- Los cambios exitosos hechos por la API se registran en la tabla `auditoria` (usuario, acción, entidad, ruta, estado y detalles con contraseñas redactadas). En las actualizaciones y eliminaciones también se guarda el estado anterior del registro. Se consultan en la sección **Auditoría**, visible solo para administración.
- Los `.env`, `node_modules`, `dist` y respaldos están excluidos en `.gitignore`.
- El volcado `backup.sql` antiguo se movió fuera del proyecto a `C:\Desarrollos\sigloXXI-respaldos\` y no debe commitearse.
- Si el proyecto se compartió con los archivos `.env` o el volcado anteriores, rota la contraseña de PostgreSQL además del `JWT_SECRET`.

## Endpoints principales

Todos bajo `/api/v1`. Salvo `POST /auth/login`, requieren `Authorization: Bearer <token>`.

- `POST /auth/login`, `GET /auth/me`, `POST /auth/password`
- `GET /sedes`, `POST /sedes`, `PUT /sedes/:id`
- `GET /sedes/:id/costos-adicionales`, `POST /sedes/:id/costos-adicionales`, `PUT /sedes/:id/costos-adicionales/:costoId`, `DELETE /sedes/:id/costos-adicionales/:costoId`
- `GET /volumenes/sede/:sedeId`, `PUT /volumenes/sede/:sedeId`
- `GET /personal`, `POST /personal`, `PUT /personal/:id`
- `GET /examenes`, `POST /examenes`, `PUT /examenes/:id`, `DELETE /examenes/:id`, `GET /examenes/:id/roles`, `PUT /examenes/:id/roles`
- `GET /insumos`, `GET /insumos/:examenId`, `POST /insumos`, `PUT /insumos/:id`, `DELETE /insumos/:id`
- `GET /convenios`, `POST /convenios`, `GET /convenios/:convenioId/tarifas`, `PUT /convenios/tarifa`
- `GET /evaluador/sede/:sedeId?convenioId=...`, `POST /simulador/escenario`
- `GET /simulaciones?sedeId=...`, `GET /simulaciones/:id`, `POST /simulaciones`
- `GET /auditoria?entidad=...&limit=...` (solo administración)

Se eliminaron las rutas legacy `/api/...` y `/costos`; el frontend usa `/api/v1`.

## Pruebas

```bash
cd backend
npm test
```

Las pruebas unitarias cubren el motor de costos (incluidos los roles adicionales) y el reparto entero de volúmenes por sede.

## Estructura

```
backend/
  src/
    config/       Conexión y convenio General
    controllers/  Lógica de cada módulo
    middlewares/  Autenticación, roles y rate limit del login
    routes/       Definición de endpoints
    security/     Constantes de roles
    services/     Motor de costos, convenios, tarifas y volúmenes
    utils/        Validación y respuestas de error
  scripts/        Utilidades (crear usuario, migraciones)
  test/           Pruebas unitarias
database/
  schema.sql      Esquema para instalación limpia
  seedsxx.sql     Catálogos y convenio inicial (idempotente)
  migrations/     Migraciones versionadas para bases existentes
frontend/
  src/
    api/          Cliente axios
    auth/         Constantes de roles
    context/      Sesión y sede activa
    components/   Layout
    pages/        Módulos de la aplicación
```

## Pendientes conocidos

- La auditoría registra los cambios hechos a través de la API, incluido el estado anterior; las modificaciones realizadas directamente con SQL no quedan registradas.

