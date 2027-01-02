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

Los archivos están en `database/migrations/` y se aplican en orden; los ya ejecutados se registran en la tabla `migraciones`. La migración `001_volumenes_sede_examen.sql` crea la tabla de volúmenes explícitos por sede y examen, `002_auditoria.sql` crea la tabla de auditoría, `003_examen_roles_minutos.sql` crea la tabla de minutos de roles adicionales por examen, `004_sedes_costos_adicionales.sql` crea la tabla de costos fijos adicionales por sede, `005_configuracion.sql` crea las tablas de permisos, permisos por rol y fórmulas de costos, `006_personal_honorarios.sql` agrega el tipo de vinculación directo/honorarios, `007_honorarios_costo_fijo.sql` crea la tabla de honorarios fijos por examen y actualiza la fórmula de costo de personal, `008_categorias_rubros_parametros.sql` agrega categorías de personal configurables, el parámetro de horas mensuales de directos, el catálogo configurable de rubros y la clasificación por rubro de los costos adicionales, y `009_renombrar_sede_girardot.sql` normaliza el ID de la sede Girardot (antes `chaparral`) conservando sus referencias. La migración `010_nomina_administrativa_distribuida.sql` agrega el método de nómina distribuida por volumen, clasifica los cargos administrativos compartidos y reemplaza la nómina admin base manual por $0. La migración `011_parametros_configuracion_personal.sql` agrega los parámetros de provisión por defecto y sede inicial a la configuración. La migración `012_honorario_medico_todos_examenes.sql` replica el honorario fijo del rol médico que ya existe en la base a todos los exámenes, sin escribir el valor en código. La migración `013_equipos_depreciaciones.sql` crea el módulo de Equipos, agrega sus permisos, traslada los minutos base de `medico` y `asistencial` a la relación rol-examen, convierte los insumos directos en detalle de insumos y crea equipos iniciales con la depreciación actual para conservar los costos. La migración `014_costos_por_sede_y_globales.sql` agrega la asignación de cargos directos y de honorarios a una o varias sedes, convierte los honorarios a costo fijo por examen y por sede y crea el catálogo de costos globales de Siglo XXI. La migración `015_nomina_administrativa_por_sedes.sql` traslada la nómina administrativa a un alcance de sedes por cargo: una sede recibe el 100 %, varias sedes se reparten por volumen entre las seleccionadas y las categorías administrativas quedan bajo un único método de nómina administrativa.

El backend también aplica automáticamente las migraciones pendientes al iniciar, tanto en local como en Render o Fly.io. Si una migración falla, el arranque se detiene para no servir una versión inconsistente.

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
- Para PostgreSQL administrado (Neon, Supabase, etc.) puedes usar `DATABASE_URL` en lugar de `DB_HOST`/`DB_USER`/`DB_PASSWORD`/`DB_NAME`; si la URL incluye `sslmode=require`, SSL se activa automáticamente. También puedes forzarlo con `DB_SSL=true`.
- `HOST`: déjalo en `127.0.0.1` para uso local. Si no se define (por ejemplo en Render), el servidor escucha en `0.0.0.0`. Usa `0.0.0.0` también si necesitas acceso desde otros equipos de la red.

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

Con el `HOST=127.0.0.1` del `.env` de ejemplo, el backend escucha en `http://127.0.0.1:5000`. Si `HOST` no está definido, escucha en `0.0.0.0` (necesario en Render y otros servicios en la nube).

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

## Despliegue en la nube

### Opción sin costo: Render Free + Neon

Arquitectura:

- **Frontend:** Vercel, carpeta `frontend/`.
- **Backend:** Render, servicio Web Service gratuito con Root Directory `backend`.
- **Base de datos:** Neon PostgreSQL (sin el vencimiento de 30 días de Render Postgres), conectada con `DATABASE_URL`.
- **Código:** GitHub, rama `main`.

Configuración de Render:

- Root Directory: `backend`.
- Build Command: `npm install`.
- Start Command: `npm start`.
- Variables mínimas: `DATABASE_URL` (conexión directa de Neon, sin `-pooler`), `JWT_SECRET` y `FRONTEND_URL`.
- No definas `HOST=127.0.0.1`. Si `HOST` no está definido, el servidor usa `0.0.0.0`.
- El backend expone `GET /health` y aplica migraciones pendientes al iniciar.

En Vercel, la variable `VITE_API_URL` debe apuntar a la URL pública de Render, terminando en `/api/v1`. Configúrala también en **Preview** si usas despliegues de vista previa.

El frontend es una SPA. El repositorio incluye rewrites de Vercel (`frontend/vercel.json` y `vercel.json`) para que rutas como `/login` funcionen al abrirlas o recargarlas directamente; si Vercel usa Root Directory `frontend` aplica el primero, y si usa la raíz del repositorio aplica el segundo.

Limitación del plan gratuito de Render: el backend se duerme tras 15 minutos sin tráfico y tarda alrededor de un minuto en despertar; la base en Neon no se elimina a los 30 días. Para un sistema de clínica, configura respaldos periódicos.

### Opción con tarjeta: Vercel + Fly.io + Neon

Fly.io requiere agregar una tarjeta para el plan Free de US$5 de uso mensual. El proyecto incluye `Dockerfile` y `fly.toml` listos para esa opción.

Instrucciones completas, variables, importación de datos y comandos: [docs/despliegue-fly-neon.md](docs/despliegue-fly-neon.md).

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

Los roles y sus permisos se administran desde **Configuración → Roles y permisos**. El sistema parte de tres roles:

- `ADMINISTRADOR`: superusuario protegido. No se puede renombrar, eliminar ni quitarle permisos.
- `FINANZAS`: permisos operativos de consulta, edición de convenios y guardado de simulaciones.
- `COORDINADOR_SEDE`: permisos operativos de consulta y edición de volúmenes.

Cada rol se compone de permisos granulares de **ver** y **editar** por módulo, más permisos de auditoría y configuración. Al marcar una acción de edición se agrega automáticamente el permiso de lectura correspondiente. Los usuarios se crean, editan, activan y desactivan en **Configuración → Usuarios**.

El backend valida los permisos en cada ruta y consulta el estado `activo` y los permisos vigentes del rol en cada petición; un cambio de rol, de permisos o una desactivación aplica sin esperar a que expire el token. La interfaz oculta los módulos sin permiso y bloquea las rutas no autorizadas.

## Configuración

El módulo **Configuración** (menú Administración) tiene seis pestañas:

- **Parámetros de costos:** valores configurables en la base de datos: horas mensuales globales para el personal directo, provisión por defecto para nuevos cargos y sede inicial. La aplicación no usa estos valores escritos en código.
- **Categorías de personal:** creación y edición de categorías (Directos, Honorarios, Administrativos y las adicionales que se necesiten), cada una con su método de costo: por minutos, fijo por examen o nómina administrativa.
- **Rubros de costos:** creación y edición del catálogo que clasifica los costos adicionales; los rubros del sistema no se pueden eliminar.
- **Fórmulas de costos:** edición de expresiones matemáticas seguras para costo por minuto, costo de personal, costo de insumos, costo fijo unitario, costo total, utilidad y margen porcentual. Cada fórmula muestra sus variables permitidas. Se aceptan operadores `+ - * / ^ %`, paréntesis y funciones `min`, `max`, `abs`, `floor`, `ceil` y `round`. Las fórmulas se validan antes de guardarse; si una fórmula falla en tiempo de ejecución, el sistema usa la fórmula por defecto.
- **Usuarios:** creación, edición, restablecimiento de contraseña, activación y desactivación. No se permite autodesactivarse ni dejar el sistema sin un administrador activo. Las cuentas se desactivan en lugar de borrarse para conservar historial y auditoría.
- **Roles y permisos:** creación, edición y eliminación de roles; asignación de permisos de ver/editar por módulo.

En **Personal**, cada rol se clasifica con una categoría configurable:

- **Directos (método por minutos):** se costean con sueldo, provisiones y las horas mensuales globales configuradas en Parámetros. Se asignan a una o varias sedes y a exámenes por minutos. El tiempo no dedicado a exámenes se registra como costo indirecto de sus sedes.
- **Honorarios (método fijo por examen):** tienen un costo fijo por examen y por sede que se configura en **Exámenes → Honorarios fijos**.
- **Administrativos (método nómina administrativa):** su sueldo con provisiones se asigna a una o varias sedes. Si el cargo tiene una sola sede, recibe el 100 %; si tiene varias, se reparte por volumen solo entre las sedes seleccionadas. No se asignan por minutos a exámenes. En la tabla de Personal, el botón **Ver por sede** muestra la distribución de cada cargo por sede; para directos y honorarios el valor se calcula con sus minutos u honorarios y el volumen de cada sede. El alcance se guarda como lista de sedes: si se crea una sede nueva, asígnala a los cargos que deban cubrirla.

En **Exámenes**, los roles se asocian con los selectores **Agregar rol directo** (luego se escriben los minutos) y **Agregar honorario** (luego se escribe el costo fijo en COP). Todos los cargos, incluidos `medico` y `asistencial`, se seleccionan desde Personal; ya no existen campos base separados. El costo por minuto de los roles directos se toma de Personal.

En **Personal**, cada cargo tiene el botón **Eliminar**. Al eliminarlo se borran también sus minutos y honorarios asignados en Exámenes, y los costos se recalculan. La acción pide confirmación y no se puede deshacer.

En **Costos globales** se registran los costos de toda la compañía que no pertenecen a una sede específica, como pólizas y servicios corporativos. Esos costos, junto con la nómina administrativa de los cargos compartidos, se distribuyen entre las sedes por volumen. La pantalla muestra la distribución resultante y el total global.

La jerarquía de costos queda así: **global** (nómina administrativa de cargos compartidos y costos globales), **sede** (costos fijos, nómina administrativa asignada a la sede, indirectos de personal directo y globales distribuidos) y **examen** (personal directo, honorarios por sede, insumos, depreciación y costos fijos y administrativos prorrateados). La migración 014 asigna inicialmente todos los cargos directos y de honorarios existentes a todas las sedes y replica sus honorarios; esas sedes se ajustan después en **Personal**. Los costos globales inician vacíos para que se registren los valores reales, como la póliza.

**Reportes y Analítica** integra esa jerarquía en un solo módulo con pestañas **Global → Sede → Examen → Analítica**. La pestaña Global muestra nómina administrativa de cargos compartidos, otros costos globales y su distribución por sede; Sede muestra ingresos, costos, utilidad, margen y costos fijos; Examen muestra la tabla de exámenes con desglose; Analítica muestra composición del costo, volumen y margen por examen. Las tablas de exámenes y distribución global permiten exportar a CSV. La ruta anterior `/evaluador` redirige a `/reportes`.

Los insumos, la depreciación, las tarifas y el volumen global que muestra **Exámenes** son de solo lectura: se alimentan de **Insumos**, **Equipos**, **Convenios** y **Volúmenes**, respectivamente. En **Equipos** se registra costo de adquisición, valor residual, vida útil y porcentaje de uso por examen; la depreciación mensual se calcula como `(costo_adquisicion - valor_residual) / vida_util_meses` y se reparte entre exámenes.

Los valores monetarios y las existencias se muestran con formato colombiano: punto para miles y coma para decimales. En los campos de dinero se puede escribir el número sin formato y al salir del campo se presenta con separadores.

El rol `ADMINISTRADOR` es superusuario y está protegido. Los cambios de configuración se registran en Auditoría.

## Flujo de trabajo guiado

El menú ordena la preparación de datos antes de simular: **1 Sedes, 2 Personal, 3 Exámenes, 4 Insumos, 5 Equipos, 6 Costos globales, 7 Convenios, 8 Volúmenes, 9 Reportes y Analítica y 10 Simulador**. El Dashboard muestra la misma ruta y cada pantalla tiene una guía desplegable; cada campo incluye además una ayuda contextual al pasar el cursor o enfocarlo. Los módulos sin permiso para el rol no aparecen en el menú.

## Reglas de cálculo

- **Fórmulas configurables:** las fórmulas por defecto están en `config_formulas` y se editan en Configuración. Las fórmulas descritas abajo corresponden a los valores por defecto.
- **Personal directo:** se costea por minuto con `sueldo_base × (1 + provisiones/100) / horas_mes / 60`, usando las horas mensuales globales configuradas en Parámetros. El costo directo de cada sede es la suma de `minutos del cargo en el examen × costo por minuto × volumen del examen en esa sede`, solo para las sedes asignadas al cargo. El costo indirecto del cargo es `costo mensual − costo directo total`; se reparte entre sus sedes por participación del costo directo y, si no tiene minutos, por volumen. El indirecto se suma al costo fijo de la sede y se distribuye a sus exámenes.
- **Personal por honorarios:** tiene un costo fijo por examen y por sede configurado en `examen_honorarios` (por rol, examen y sede). No se calcula por minutos. Un profesional de honorarios puede participar en varias sedes con valores distintos por sede.
- **Personal administrativo:** su sueldo con provisiones se asigna a una o varias sedes. Un cargo con una sola sede recibe el 100 %; un cargo con varias sedes se reparte por volumen solo entre las seleccionadas. La distribución se redondea a centavos preservando el total del cargo. No se asignan minutos por examen.
- **Costos globales:** los costos globales activos y la nómina administrativa distribuida se reparten entre las sedes por volumen. **Reportes y Analítica** incorpora a cada sede su parte de nómina administrativa, sus costos globales distribuidos y los indirectos de personal directo.
- **Costo del examen:** suma el costo de personal directo de la sede, los honorarios fijos de la sede y el examen, más insumos, depreciación de equipos y la parte prorrateada de los gastos fijos de la sede (incluidos nómina administrativa, indirectos de personal directo y costos globales). El desglose por examen muestra cada componente y el detalle de los roles.
- **Fórmula de costo de personal:** por defecto `costo_minutos_directos + costo_honorarios_fijos`; las variables permiten ajustar cómo se combinan. Ambos tipos se incluyen en el costo por examen.
- **Costos fijos:** se suman los cuatro costos base de la sede (arriendo, servicios, nómina administrativa y mantenimiento), la nómina administrativa del personal asignada o compartida según el alcance de sedes de cada cargo y los conceptos adicionales de `sedes_costos_adicionales`. La "Nómina admin base" manual fue reemplazada y quedó en $0; la nómina administrativa se calcula con los salarios de Personal. Cada costo adicional tiene un rubro obligatorio. El total se divide entre el volumen mensual de la sede.
- **Resumen de Sedes:** la pantalla de Sedes muestra el total de cada rubro principal (base + adicionales del mismo rubro) y una columna **Adicionales** con los demás rubros. El botón **Ver detalle** despliega todos los conceptos adicionales y en qué columna quedó cada uno. En la columna **Nómina administrativa**, el botón **Ver nómina** muestra cada cargo, su costo mensual, el porcentaje del pool, el porcentaje de distribución de la sede y el valor cargado. Los costos base y el nombre se editan con el botón **Editar**; los adicionales se administran en la sección inferior.
- **Detalle por rubro:** Reportes y Analítica muestra los costos fijos mensuales agrupados por rubro (arrendamiento, servicios públicos, nómina administrativa, mantenimiento, comunicaciones, seguridad, aseo, etc.).
- **Volumen por sede y examen:** si la sede tiene filas en `volumenes_sede_examen`, se usan esos valores; si no tiene ninguna, su volumen se reparte entre los exámenes según el volumen global calculado con los volúmenes por sede. Al guardar volúmenes explícitos, se recalcula el total de la sede.
- **Insumos detallados:** el costo de insumos de un examen es la suma de sus filas en `insumos_detalle`. Exámenes ya no tiene un costo directo editable; el campo anterior se migró a una línea de insumos cuando no había detalle.
- **Depreciación:** se calcula con los equipos activos asignados al examen. Cada equipo aporta `(costo_adquisicion - valor_residual) / vida_util_meses × porcentaje_uso / 100`.
- **Convenio General:** las tarifas se administran en Convenios. Los convenios nuevos copian las tarifas del convenio General cuando existe; si no, inician en 0. Exámenes ya no edita tarifas.
- **Edición de exámenes:** Exámenes solo edita ID, CUPS, nombre y la relación de personal. Insumos, depreciación, tarifas y volumen se editan en sus módulos.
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
- El token JWT expira a las 8 horas por defecto (`JWT_EXPIRES_IN`). El backend valida en cada petición que el usuario siga activo, el rol vigente y los permisos del rol.
- CORS permitido para `FRONTEND_URL`, `localhost`/`127.0.0.1`, dominios `*.vercel.app` y redes privadas. No se aceptan otros orígenes de terceros; para un dominio propio de frontend, agrégalo a `FRONTEND_URL`.
- El cambio de contraseña está disponible desde el botón «Clave» de la barra superior (`POST /auth/password`).
- Los cambios exitosos hechos por la API se registran en la tabla `auditoria` (usuario, acción, entidad, ruta, estado y detalles con contraseñas redactadas). En las actualizaciones y eliminaciones también se guarda el estado anterior del registro. Se consultan en **Auditoría**, visible para los roles con permiso `auditoria.ver`.
- Los `.env`, `node_modules`, `dist` y respaldos están excluidos en `.gitignore`.
- El volcado `backup.sql` antiguo se movió fuera del proyecto a `C:\Desarrollos\sigloXXI-respaldos\` y no debe commitearse.
- Si el proyecto se compartió con los archivos `.env` o el volcado anteriores, rota la contraseña de PostgreSQL además del `JWT_SECRET`.

## Endpoints principales

Todos bajo `/api/v1`. Salvo `POST /auth/login`, requieren `Authorization: Bearer <token>`.

- `GET /health` (sin autenticación, fuera de `/api/v1`) para monitoreo del servicio
- `POST /auth/login`, `GET /auth/me`, `POST /auth/password`
- `GET /sedes`, `POST /sedes`, `PUT /sedes/:id`
- `GET /sedes/:id/nomina-administrativa` (detalle de cargos administrativos, porcentajes y valores cargados a la sede)
- `GET /personal/:id/distribucion-sede` (distribución del costo de un cargo por sede, en porcentaje y valor)
- `GET /sedes/:id/costos-adicionales`, `POST /sedes/:id/costos-adicionales`, `PUT /sedes/:id/costos-adicionales/:costoId`, `DELETE /sedes/:id/costos-adicionales/:costoId`
- `GET /volumenes/sede/:sedeId`, `PUT /volumenes/sede/:sedeId`
- `GET /personal`, `POST /personal`, `PUT /personal/:id`, `PUT /personal/:id/sedes`, `DELETE /personal/:id`
- `GET /costos-globales`, `POST /costos-globales`, `PUT /costos-globales/:id`, `DELETE /costos-globales/:id` (costos globales y distribución por sede)
- `GET /examenes`, `POST /examenes`, `PUT /examenes/:id`, `DELETE /examenes/:id`, `GET /examenes/:id/roles`, `PUT /examenes/:id/roles`
- `GET /insumos`, `GET /insumos/:examenId`, `POST /insumos`, `PUT /insumos/:id`, `DELETE /insumos/:id`
- `GET /equipos`, `POST /equipos`, `PUT /equipos/:id`, `DELETE /equipos/:id` (equipos, depreciaciones y asignación porcentual a exámenes)
- `GET /convenios`, `POST /convenios`, `GET /convenios/:convenioId/tarifas`, `PUT /convenios/tarifa`
- `GET /evaluador/sede/:sedeId?convenioId=...`, `POST /simulador/escenario`
- `GET /simulaciones?sedeId=...`, `GET /simulaciones/:id`, `POST /simulaciones`
- `GET /auditoria?entidad=...&limit=...`
- `GET /referencias` (datos mínimos para selectores; disponible para cualquier sesión)
- `GET /usuarios`, `POST /usuarios`, `PUT /usuarios/:id`, `DELETE /usuarios/:id` (desactivación lógica)
- `GET /roles`, `POST /roles`, `PUT /roles/:id`, `DELETE /roles/:id`
- `GET /permisos`
- `GET /formulas`, `PUT /formulas/:clave`
- `GET /parametros`, `PUT /parametros/:clave`
- `GET /categorias-personal`, `POST /categorias-personal`, `PUT /categorias-personal/:id`, `DELETE /categorias-personal/:id`
- `GET /rubros-costos`, `POST /rubros-costos`, `PUT /rubros-costos/:id`, `DELETE /rubros-costos/:id`

Se eliminaron las rutas legacy `/api/...` y `/costos`; el frontend usa `/api/v1`.

## Pruebas

```bash
cd backend
npm test
```

Las pruebas unitarias cubren el motor de costos (incluidos los roles adicionales y los costos fijos adicionales), el motor de fórmulas configurables, la clasificación de costos fijos por rubro, el método de costo del personal, el alcance de sedes de la nómina administrativa y el reparto entero de volúmenes por sede.

La revisión de la política TDABC/Step-Down está en [docs/revision-politica-costos-v3.md](docs/revision-politica-costos-v3.md). Se concluyó que la metodología es coherente, pero no debe reemplazar aún el modelo de costos con los datos actuales; las 182 horas, las categorías y los rubros son la base implementada.

## Estructura

```
backend/
  src/
    config/       Conexión y convenio General
    controllers/  Lógica de cada módulo
    middlewares/  Autenticación, permisos y rate limit del login
    routes/       Definición de endpoints
    services/     Motor de costos, fórmulas, convenios, tarifas y volúmenes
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
    context/      Sesión, permisos y sede activa
    components/   Layout, ayuda y configuración
    pages/        Módulos de la aplicación
```

## Pendientes conocidos

- La auditoría registra los cambios hechos a través de la API, incluido el estado anterior; las modificaciones realizadas directamente con SQL no quedan registradas.

