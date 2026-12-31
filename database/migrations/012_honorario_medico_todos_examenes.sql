-- Migración 012: aplicar el honorario fijo del rol médico a todos los exámenes.
-- El valor no se escribe en la migración: se toma del honorario que ya existe
-- en la base para el rol "medico". Si algún examen ya tiene su propio valor,
-- se conserva (ON CONFLICT DO NOTHING).

BEGIN;

INSERT INTO examen_honorarios (examen_id, rol_id, costo_fijo, updated_at)
SELECT
  e.id,
  source.rol_id,
  source.costo_fijo,
  CURRENT_TIMESTAMP
FROM examenes e
CROSS JOIN (
  SELECT eg.rol_id, eg.costo_fijo
  FROM examen_honorarios eg
  WHERE LOWER(eg.rol_id) = 'medico'
    AND eg.costo_fijo > 0
  ORDER BY eg.costo_fijo ASC, eg.examen_id ASC
  LIMIT 1
) source
ON CONFLICT (examen_id, rol_id) DO NOTHING;

COMMIT;
