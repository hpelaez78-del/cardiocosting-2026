-- Instalación limpia del esquema de CardioCosting.
-- ADVERTENCIA: elimina y vuelve a crear las tablas. No ejecutar sobre una BD con datos.
BEGIN;

DROP TABLE IF EXISTS config_formulas CASCADE;
DROP TABLE IF EXISTS config_parametros CASCADE;
DROP TABLE IF EXISTS auditoria CASCADE;
DROP TABLE IF EXISTS simulaciones_historial CASCADE;
DROP TABLE IF EXISTS tarifas_convenios CASCADE;
DROP TABLE IF EXISTS convenios CASCADE;
DROP TABLE IF EXISTS volumenes_sede_examen CASCADE;
DROP TABLE IF EXISTS equipos_examenes CASCADE;
DROP TABLE IF EXISTS equipos CASCADE;
DROP TABLE IF EXISTS examen_honorarios CASCADE;
DROP TABLE IF EXISTS examen_roles_minutos CASCADE;
DROP TABLE IF EXISTS insumos_detalle CASCADE;
DROP TABLE IF EXISTS examenes CASCADE;
DROP TABLE IF EXISTS personal_cargos CASCADE;
DROP TABLE IF EXISTS categorias_personal CASCADE;
DROP TABLE IF EXISTS rol_permisos CASCADE;
DROP TABLE IF EXISTS permisos CASCADE;
DROP TABLE IF EXISTS usuarios CASCADE;
DROP TABLE IF EXISTS roles CASCADE;
DROP TABLE IF EXISTS sedes_costos_adicionales CASCADE;
DROP TABLE IF EXISTS rubros_costos CASCADE;
DROP TABLE IF EXISTS sedes CASCADE;

-- 1. Módulo de Sedes e Infraestructura
CREATE TABLE sedes (
    id VARCHAR(20) PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    arriendo_mensual NUMERIC(12,2) DEFAULT 0,
    servicios_publicos NUMERIC(12,2) DEFAULT 0,
    nomina_admin NUMERIC(12,2) DEFAULT 0,
    mantenimiento_otros NUMERIC(12,2) DEFAULT 0,
    volumen_mensual_esperado INT DEFAULT 1,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 1a. Catálogo configurable de rubros de costos.
CREATE TABLE rubros_costos (
    id VARCHAR(50) PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE,
    grupo VARCHAR(60) NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    es_sistema BOOLEAN NOT NULL DEFAULT FALSE,
    orden INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 1b. Costos fijos adicionales configurables por sede.
CREATE TABLE sedes_costos_adicionales (
    id SERIAL PRIMARY KEY,
    sede_id VARCHAR(20) NOT NULL REFERENCES sedes(id) ON DELETE CASCADE,
    nombre VARCHAR(100) NOT NULL,
    valor_mensual NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (valor_mensual >= 0),
    rubro_id VARCHAR(50) NOT NULL REFERENCES rubros_costos(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_sedes_costos_adicionales_sede
    ON sedes_costos_adicionales (sede_id);

CREATE INDEX idx_sedes_costos_adicionales_rubro
    ON sedes_costos_adicionales (rubro_id);

-- 2. Módulo de Usuarios y Seguridad (RBAC)
CREATE TABLE roles (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(50) UNIQUE NOT NULL,
    descripcion TEXT
);

CREATE TABLE permisos (
    clave VARCHAR(80) PRIMARY KEY,
    grupo VARCHAR(60) NOT NULL,
    nombre VARCHAR(120) NOT NULL,
    descripcion TEXT
);

CREATE TABLE rol_permisos (
    role_id INT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permiso_clave VARCHAR(80) NOT NULL REFERENCES permisos(clave) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permiso_clave)
);

CREATE TABLE usuarios (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role_id INT REFERENCES roles(id),
    sede_id VARCHAR(20) REFERENCES sedes(id),
    activo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE config_formulas (
    clave VARCHAR(60) PRIMARY KEY,
    expresion TEXT NOT NULL,
    actualizado_por INT REFERENCES usuarios(id) ON DELETE SET NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE config_parametros (
    clave VARCHAR(60) PRIMARY KEY,
    valor TEXT NOT NULL,
    descripcion TEXT,
    actualizado_por INT REFERENCES usuarios(id) ON DELETE SET NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Módulo de Personal y Tiempos de Atención
CREATE TABLE categorias_personal (
    id VARCHAR(50) PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE,
    metodo_costo VARCHAR(30) NOT NULL
        CHECK (metodo_costo IN ('minutos', 'fijo_examen', 'nomina_sede', 'nomina_distribuida')),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    es_sistema BOOLEAN NOT NULL DEFAULT FALSE,
    orden INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE personal_cargos (
    id VARCHAR(50) PRIMARY KEY,
    cargo VARCHAR(100) NOT NULL,
    categoria_id VARCHAR(50) NOT NULL REFERENCES categorias_personal(id),
    sede_id VARCHAR(20) REFERENCES sedes(id) ON DELETE SET NULL,
    sueldo_base NUMERIC(12,2) NOT NULL,
    porcentaje_provisiones NUMERIC(5,2) DEFAULT 52.00,
    horas_mes INT DEFAULT 182,
    tipo_vinculacion VARCHAR(20) NOT NULL DEFAULT 'directo'
        CHECK (tipo_vinculacion IN ('directo', 'honorarios', 'administrativo'))
);

CREATE INDEX idx_personal_cargos_categoria ON personal_cargos (categoria_id);
CREATE INDEX idx_personal_cargos_sede ON personal_cargos (sede_id);

-- 4. Módulo de Exámenes y Equipos (CIPS)
CREATE TABLE examenes (
    id VARCHAR(50) PRIMARY KEY,
    codigo_cups VARCHAR(20),
    nombre VARCHAR(100) NOT NULL,
    minutos_medico NUMERIC(6,2) DEFAULT 0,
    minutos_asistencial NUMERIC(6,2) DEFAULT 0,
    costo_insumos_directos NUMERIC(12,2) DEFAULT 0,
    costo_depreciacion_equipos NUMERIC(12,2) DEFAULT 0,
    tarifa_soat_referencia NUMERIC(12,2) DEFAULT 0,
    volumen_mes_proyectado INT DEFAULT 0
);

-- 5. Módulo de Insumos Detallados por Examen
CREATE TABLE insumos_detalle (
    id SERIAL PRIMARY KEY,
    examen_id VARCHAR(50) REFERENCES examenes(id) ON DELETE CASCADE,
    nombre_insumo VARCHAR(100) NOT NULL,
    cantidad NUMERIC(8,2) DEFAULT 1,
    valor_unitario NUMERIC(12,2) NOT NULL
);

-- 4b. Equipos y depreciación asignada a exámenes.
CREATE TABLE equipos (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    costo_adquisicion NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (costo_adquisicion >= 0),
    valor_residual NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (valor_residual >= 0),
    vida_util_meses INT NOT NULL DEFAULT 1 CHECK (vida_util_meses > 0),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT equipos_valor_residual_menor CHECK (valor_residual <= costo_adquisicion)
);

CREATE TABLE equipos_examenes (
    equipo_id INT NOT NULL REFERENCES equipos(id) ON DELETE CASCADE,
    examen_id VARCHAR(50) NOT NULL REFERENCES examenes(id) ON DELETE CASCADE,
    porcentaje_uso NUMERIC(5,2) NOT NULL DEFAULT 100 CHECK (porcentaje_uso >= 0 AND porcentaje_uso <= 100),
    PRIMARY KEY (equipo_id, examen_id)
);

CREATE INDEX idx_equipos_examenes_examen ON equipos_examenes(examen_id);

-- 5a. Minutos de roles directos adicionales por examen (los roles medico/asistencial usan las columnas base).
CREATE TABLE examen_roles_minutos (
    examen_id VARCHAR(50) NOT NULL REFERENCES examenes(id) ON DELETE CASCADE,
    rol_id VARCHAR(50) NOT NULL REFERENCES personal_cargos(id) ON DELETE CASCADE,
    minutos NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (minutos >= 0),
    PRIMARY KEY (examen_id, rol_id)
);

-- 5a-bis. Costo fijo de honorarios por examen y por rol (no se calcula por minutos).
CREATE TABLE examen_honorarios (
    examen_id VARCHAR(50) NOT NULL REFERENCES examenes(id) ON DELETE CASCADE,
    rol_id VARCHAR(50) NOT NULL REFERENCES personal_cargos(id) ON DELETE CASCADE,
    costo_fijo NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (costo_fijo >= 0),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (examen_id, rol_id)
);

-- 5b. Volumen mensual explícito por sede y examen.
-- Si una sede no tiene filas aquí, su volumen se reparte según el mix global de exámenes.
CREATE TABLE volumenes_sede_examen (
    sede_id VARCHAR(20) NOT NULL REFERENCES sedes(id) ON DELETE CASCADE,
    examen_id VARCHAR(50) NOT NULL REFERENCES examenes(id) ON DELETE CASCADE,
    volumen_mes INTEGER NOT NULL DEFAULT 0 CHECK (volumen_mes >= 0),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (sede_id, examen_id)
);

-- 6. Módulo de Convenios y Tarifas Congeladas
CREATE TABLE convenios (
    id SERIAL PRIMARY KEY,
    nombre_eps VARCHAR(100) NOT NULL,
    fecha_ultimo_reajuste DATE
);

CREATE TABLE tarifas_convenios (
    id SERIAL PRIMARY KEY,
    convenio_id INT REFERENCES convenios(id) ON DELETE CASCADE,
    examen_id VARCHAR(50) REFERENCES examenes(id) ON DELETE CASCADE,
    tarifa_acordada NUMERIC(12,2) NOT NULL,
    CONSTRAINT uq_convenio_examen UNIQUE (convenio_id, examen_id)
);

-- 6b. Auditoría de cambios realizados por la API
CREATE TABLE auditoria (
    id BIGSERIAL PRIMARY KEY,
    usuario_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
    usuario_email VARCHAR(100),
    accion VARCHAR(10) NOT NULL,
    entidad VARCHAR(100),
    entidad_id VARCHAR(100),
    ruta VARCHAR(200),
    estado INT,
    detalles JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_auditoria_created_at ON auditoria (created_at DESC);
CREATE INDEX idx_auditoria_entidad ON auditoria (entidad, created_at DESC);

-- 7. Módulo de Historial de Simulaciones Financieras
CREATE TABLE simulaciones_historial (
    id SERIAL PRIMARY KEY,
    usuario_id INT REFERENCES usuarios(id),
    nombre_escenario VARCHAR(100) NOT NULL,
    incremento_porcentaje NUMERIC(5,2) DEFAULT 0,
    ipc_aplicado NUMERIC(5,2) DEFAULT 0,
    resultado_json JSONB NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    sede_id VARCHAR(50) REFERENCES sedes(id),
    convenio_id INT REFERENCES convenios(id),
    nombre_simulacion VARCHAR(150),
    parametros JSONB
);

COMMIT;
