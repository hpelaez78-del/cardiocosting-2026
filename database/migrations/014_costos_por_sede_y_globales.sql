-- Migración 014:
--   * Relación de cargos directos y de honorarios con una o varias sedes.
--   * Honorarios por examen, rol y sede.
--   * Costos globales de Siglo XXI.
--   * Permisos del módulo de costos globales.
--
-- Los cargos directos actuales se asignan a todas las sedes para conservar su
-- comportamiento global; luego se pueden restringir desde Personal. Los
-- honorarios existentes se replican a las sedes de su rol.

BEGIN;

CREATE TABLE IF NOT EXISTS personal_cargos_sedes (
  rol_id VARCHAR(50) NOT NULL REFERENCES personal_cargos(id) ON DELETE CASCADE,
  sede_id VARCHAR(20) NOT NULL REFERENCES sedes(id) ON DELETE CASCADE,
  PRIMARY KEY (rol_id, sede_id)
);

CREATE INDEX IF NOT EXISTS idx_personal_cargos_sedes_sede
  ON personal_cargos_sedes(sede_id);

INSERT INTO personal_cargos_sedes (rol_id, sede_id)
SELECT p.id, s.id
FROM personal_cargos p
JOIN categorias_personal c ON c.id = p.categoria_id
CROSS JOIN sedes s
WHERE c.metodo_costo IN ('minutos', 'fijo_examen')
ON CONFLICT (rol_id, sede_id) DO NOTHING;

-- Honorarios actuales: eran globales por examen. Se convierten a filas por
-- sede y se conserva el mismo valor en cada sede donde participa el rol.
ALTER TABLE examen_honorarios RENAME TO examen_honorarios_legacy;

CREATE TABLE examen_honorarios (
  sede_id VARCHAR(20) NOT NULL REFERENCES sedes(id) ON DELETE CASCADE,
  examen_id VARCHAR(50) NOT NULL REFERENCES examenes(id) ON DELETE CASCADE,
  rol_id VARCHAR(50) NOT NULL REFERENCES personal_cargos(id) ON DELETE CASCADE,
  costo_fijo NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (costo_fijo >= 0),
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (sede_id, examen_id, rol_id)
);

CREATE INDEX IF NOT EXISTS idx_examen_honorarios_examen
  ON examen_honorarios(examen_id, rol_id);

INSERT INTO examen_honorarios (sede_id, examen_id, rol_id, costo_fijo, updated_at)
SELECT
  ps.sede_id,
  legacy.examen_id,
  legacy.rol_id,
  legacy.costo_fijo,
  legacy.updated_at
FROM examen_honorarios_legacy legacy
JOIN personal_cargos_sedes ps ON ps.rol_id = legacy.rol_id;

DROP TABLE examen_honorarios_legacy;

CREATE TABLE IF NOT EXISTS costos_globales (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  rubro_id VARCHAR(50) NOT NULL REFERENCES rubros_costos(id),
  valor_mensual NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (valor_mensual >= 0),
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  descripcion TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_costos_globales_activo
  ON costos_globales(activo);

INSERT INTO permisos (clave, grupo, nombre, descripcion) VALUES
('globales.ver', 'Costos globales', 'Ver costos globales', 'Consultar los costos globales de la compañía y su distribución.'),
('globales.editar', 'Costos globales', 'Editar costos globales', 'Crear, editar y eliminar costos globales de la compañía.')
ON CONFLICT (clave) DO NOTHING;

INSERT INTO rol_permisos (role_id, permiso_clave)
SELECT role_id, 'globales.ver'
FROM rol_permisos
WHERE permiso_clave = 'sedes.ver'
ON CONFLICT DO NOTHING;

INSERT INTO rol_permisos (role_id, permiso_clave)
SELECT role_id, 'globales.editar'
FROM rol_permisos
WHERE permiso_clave = 'sedes.editar'
ON CONFLICT DO NOTHING;

COMMIT;
