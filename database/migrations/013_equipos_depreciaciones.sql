-- Migración 013: módulo de Equipos/Depreciaciones y unificación de la
-- información que antes se capturaba manualmente en Exámenes.
--
-- 1. Crea equipos y su asignación porcentual a exámenes.
-- 2. Agrega permisos del nuevo módulo.
-- 3. Pasa los minutos base de medico/asistencial a la relación rol-examen.
-- 4. Pasa los insumos directos a insumos detallados cuando no existía detalle.
-- 5. Crea equipos iniciales a partir de la depreciación actual para conservar
--    los costos mientras se reemplaza por la información real de equipos.

BEGIN;

CREATE TABLE IF NOT EXISTS equipos (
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

CREATE TABLE IF NOT EXISTS equipos_examenes (
  equipo_id INT NOT NULL REFERENCES equipos(id) ON DELETE CASCADE,
  examen_id VARCHAR(50) NOT NULL REFERENCES examenes(id) ON DELETE CASCADE,
  porcentaje_uso NUMERIC(5,2) NOT NULL DEFAULT 100 CHECK (porcentaje_uso >= 0 AND porcentaje_uso <= 100),
  PRIMARY KEY (equipo_id, examen_id)
);

CREATE INDEX IF NOT EXISTS idx_equipos_examenes_examen ON equipos_examenes(examen_id);

-- Permisos del nuevo módulo. Se asignan a los roles que ya pueden ver o
-- editar exámenes.
INSERT INTO permisos (clave, grupo, nombre, descripcion) VALUES
('equipos.ver', 'Equipos', 'Ver equipos', 'Consultar equipos y depreciaciones.'),
('equipos.editar', 'Equipos', 'Editar equipos', 'Crear, editar y eliminar equipos y sus asignaciones a exámenes.')
ON CONFLICT (clave) DO NOTHING;

INSERT INTO rol_permisos (role_id, permiso_clave)
SELECT role_id, 'equipos.ver'
FROM rol_permisos
WHERE permiso_clave = 'examenes.ver'
ON CONFLICT DO NOTHING;

INSERT INTO rol_permisos (role_id, permiso_clave)
SELECT role_id, 'equipos.editar'
FROM rol_permisos
WHERE permiso_clave = 'examenes.editar'
ON CONFLICT DO NOTHING;

-- Los minutos base de medico y asistencial se convierten en asignaciones
-- rol-examen. Las columnas base quedan como legado y dejan de usarse.
INSERT INTO examen_roles_minutos (examen_id, rol_id, minutos)
SELECT id, 'medico', minutos_medico
FROM examenes
WHERE minutos_medico > 0
  AND EXISTS (SELECT 1 FROM personal_cargos WHERE id = 'medico')
ON CONFLICT (examen_id, rol_id) DO NOTHING;

INSERT INTO examen_roles_minutos (examen_id, rol_id, minutos)
SELECT id, 'asistencial', minutos_asistencial
FROM examenes
WHERE minutos_asistencial > 0
  AND EXISTS (SELECT 1 FROM personal_cargos WHERE id = 'asistencial')
ON CONFLICT (examen_id, rol_id) DO NOTHING;

-- Si un examen no tiene detalle de insumos, su costo de insumos directos se
-- conserva como una línea de insumos. Así Exámenes deja de ser la fuente.
INSERT INTO insumos_detalle (examen_id, nombre_insumo, cantidad, valor_unitario)
SELECT e.id, 'Insumos directos (migrado)', 1, e.costo_insumos_directos
FROM examenes e
WHERE e.costo_insumos_directos > 0
  AND NOT EXISTS (
    SELECT 1 FROM insumos_detalle i WHERE i.examen_id = e.id
  );

-- Equipos iniciales: conservan la depreciación mensual actual. Se usa una
-- vida útil de 60 meses y una asignación del 100% al examen respectivo.
DO $$
DECLARE
  examen RECORD;
  equipo_id INT;
BEGIN
  FOR examen IN
    SELECT id, nombre, costo_depreciacion_equipos
    FROM examenes
    WHERE costo_depreciacion_equipos > 0
    ORDER BY nombre
  LOOP
    INSERT INTO equipos (
      nombre, costo_adquisicion, valor_residual, vida_util_meses, activo
    )
    VALUES (
      LEFT('Equipo inicial - ' || examen.nombre, 100),
      ROUND(examen.costo_depreciacion_equipos * 60, 2),
      0,
      60,
      TRUE
    )
    RETURNING id INTO equipo_id;

    INSERT INTO equipos_examenes (equipo_id, examen_id, porcentaje_uso)
    VALUES (equipo_id, examen.id, 100);
  END LOOP;
END $$;

COMMIT;
