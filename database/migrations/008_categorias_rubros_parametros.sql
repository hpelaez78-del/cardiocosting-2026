-- Migración 008: catálogos configurables y parámetros de costos.
-- Incluye:
--   * Categorías de personal (Directos, Honorarios, Administrativos y las que se creen).
--   * Horas mensuales globales para personal directo (182 h).
--   * Rubros de costos configurables y clasificación obligatoria de los costos
--     adicionales por sede.
--   * Nómina administrativa desde Personal asociada a una sede.

BEGIN;

-- 1. Categorías de personal --------------------------------------------------
CREATE TABLE IF NOT EXISTS categorias_personal (
    id VARCHAR(50) PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE,
    metodo_costo VARCHAR(30) NOT NULL
        CHECK (metodo_costo IN ('minutos', 'fijo_examen', 'nomina_sede')),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    es_sistema BOOLEAN NOT NULL DEFAULT FALSE,
    orden INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO categorias_personal (id, nombre, metodo_costo, activo, es_sistema, orden) VALUES
('directos', 'Directos', 'minutos', TRUE, TRUE, 1),
('honorarios', 'Honorarios', 'fijo_examen', TRUE, TRUE, 2),
('administrativos', 'Administrativos', 'nomina_sede', TRUE, TRUE, 3)
ON CONFLICT (id) DO NOTHING;

-- 2. Parámetros de costos ----------------------------------------------------
CREATE TABLE IF NOT EXISTS config_parametros (
    clave VARCHAR(60) PRIMARY KEY,
    valor TEXT NOT NULL,
    descripcion TEXT,
    actualizado_por INT REFERENCES usuarios(id) ON DELETE SET NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO config_parametros (clave, valor, descripcion) VALUES
(
  'horas_mes_directos',
  '182',
  'Horas mensuales usadas para calcular el costo por minuto del personal directo. Valor inicial 182 (42 horas semanales, Ley 2101 de 2021).'
)
ON CONFLICT (clave) DO NOTHING;

-- 3. Rubros de costos --------------------------------------------------------
CREATE TABLE IF NOT EXISTS rubros_costos (
    id VARCHAR(50) PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE,
    grupo VARCHAR(60) NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    es_sistema BOOLEAN NOT NULL DEFAULT FALSE,
    orden INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO rubros_costos (id, nombre, grupo, activo, es_sistema, orden) VALUES
('honorarios_medicos', 'Honorarios médicos', 'Personal', TRUE, TRUE, 1),
('nomina_asistencial', 'Nómina asistencial', 'Personal', TRUE, TRUE, 2),
('nomina_administrativa', 'Nómina administrativa', 'Personal', TRUE, TRUE, 3),
('bienestar_sgsst', 'Bienestar y SG-SST', 'Personal', TRUE, FALSE, 4),
('insumos', 'Insumos', 'Costos directos', TRUE, TRUE, 5),
('depreciacion', 'Depreciación', 'Costos directos', TRUE, TRUE, 6),
('arrendamiento', 'Arrendamiento', 'Infraestructura', TRUE, TRUE, 7),
('servicios_publicos', 'Servicios públicos', 'Infraestructura', TRUE, TRUE, 8),
('comunicaciones', 'Comunicaciones', 'Infraestructura', TRUE, FALSE, 9),
('seguridad', 'Seguridad', 'Infraestructura', TRUE, FALSE, 10),
('aseo_residuos', 'Aseo y residuos', 'Infraestructura', TRUE, FALSE, 11),
('mantenimiento', 'Mantenimiento', 'Infraestructura', TRUE, TRUE, 12),
('seguros', 'Seguros', 'Administrativo', TRUE, FALSE, 13),
('licencias_tecnologia', 'Licencias y tecnología', 'Administrativo', TRUE, FALSE, 14),
('legales', 'Legales', 'Administrativo', TRUE, FALSE, 15),
('impuestos_contribuciones', 'Impuestos y contribuciones', 'Financiero', TRUE, FALSE, 16),
('financieros', 'Financieros', 'Financiero', TRUE, FALSE, 17),
('otros', 'Otros', 'Otros', TRUE, FALSE, 18)
ON CONFLICT (id) DO NOTHING;

-- 4. Personal: categoría y sede ---------------------------------------------
ALTER TABLE personal_cargos
    ADD COLUMN IF NOT EXISTS categoria_id VARCHAR(50) REFERENCES categorias_personal(id),
    ADD COLUMN IF NOT EXISTS sede_id VARCHAR(20) REFERENCES sedes(id) ON DELETE SET NULL;

UPDATE personal_cargos
SET categoria_id = CASE
    WHEN LOWER(tipo_vinculacion) = 'honorarios' THEN 'honorarios'
    ELSE 'directos'
END
WHERE categoria_id IS NULL;

ALTER TABLE personal_cargos
    ALTER COLUMN categoria_id SET NOT NULL;

-- La columna tipo_vinculacion se conserva por compatibilidad; ahora el método
-- de costo se deriva de la categoría.
ALTER TABLE personal_cargos
    DROP CONSTRAINT IF EXISTS personal_cargos_tipo_vinculacion_check;

ALTER TABLE personal_cargos
    ADD CONSTRAINT personal_cargos_tipo_vinculacion_check
    CHECK (tipo_vinculacion IN ('directo', 'honorarios', 'administrativo'));

-- Las horas por rol dejan de usarse para costear: se maneja un valor global.
UPDATE personal_cargos
SET horas_mes = COALESCE(
    (SELECT NULLIF(valor, '')::INT FROM config_parametros WHERE clave = 'horas_mes_directos'),
    182
)
WHERE categoria_id = 'directos';

CREATE INDEX IF NOT EXISTS idx_personal_cargos_categoria
    ON personal_cargos (categoria_id);
CREATE INDEX IF NOT EXISTS idx_personal_cargos_sede
    ON personal_cargos (sede_id);

-- 5. Clasificación de costos adicionales por rubro --------------------------
ALTER TABLE sedes_costos_adicionales
    ADD COLUMN IF NOT EXISTS rubro_id VARCHAR(50) REFERENCES rubros_costos(id);

UPDATE sedes_costos_adicionales
SET rubro_id = CASE
    WHEN LOWER(nombre) LIKE '%alarma%' THEN 'seguridad'
    WHEN LOWER(nombre) LIKE '%residuo%'
      OR LOWER(nombre) LIKE '%aseo%'
      OR LOWER(nombre) LIKE '%basura%' THEN 'aseo_residuos'
    WHEN LOWER(nombre) LIKE '%internet%'
      OR LOWER(nombre) LIKE '%celular%'
      OR LOWER(nombre) LIKE '%telefono%'
      OR LOWER(nombre) LIKE '%teléfono%'
      OR LOWER(nombre) LIKE '%comunicacion%' THEN 'comunicaciones'
    WHEN LOWER(nombre) LIKE '%agua%'
      OR LOWER(nombre) LIKE '%luz%'
      OR LOWER(nombre) LIKE '%energia%'
      OR LOWER(nombre) LIKE '%energía%'
      OR LOWER(nombre) LIKE '%gas%' THEN 'servicios_publicos'
    ELSE 'otros'
END
WHERE rubro_id IS NULL;

ALTER TABLE sedes_costos_adicionales
    ALTER COLUMN rubro_id SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_sedes_costos_adicionales_rubro
    ON sedes_costos_adicionales (rubro_id);

-- 6. Permisos de configuración ----------------------------------------------
INSERT INTO permisos (clave, grupo, nombre, descripcion) VALUES
('catalogos.ver', 'Configuración', 'Ver catálogos', 'Consultar categorías de personal y rubros de costos.'),
('catalogos.editar', 'Configuración', 'Editar catálogos', 'Crear, editar y desactivar categorías de personal y rubros de costos.'),
('parametros.ver', 'Configuración', 'Ver parámetros', 'Consultar los parámetros de costos.'),
('parametros.editar', 'Configuración', 'Editar parámetros', 'Modificar los parámetros de costos.')
ON CONFLICT (clave) DO NOTHING;

INSERT INTO rol_permisos (role_id, permiso_clave)
SELECT r.id, p.clave
FROM roles r
CROSS JOIN permisos p
WHERE r.nombre = 'ADMINISTRADOR'
  AND p.clave IN ('catalogos.ver', 'catalogos.editar', 'parametros.ver', 'parametros.editar')
ON CONFLICT DO NOTHING;

COMMIT;
