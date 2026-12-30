-- Migración 006: clasificación del personal y costo de personal directo + honorarios.
-- Los roles existentes (incluido lo cargado desde la nómina 2027) quedan como directos.

ALTER TABLE personal_cargos
ADD COLUMN IF NOT EXISTS tipo_vinculacion VARCHAR(20) NOT NULL DEFAULT 'directo';

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'personal_cargos_tipo_vinculacion_check'
  ) THEN
    ALTER TABLE personal_cargos
    ADD CONSTRAINT personal_cargos_tipo_vinculacion_check
    CHECK (tipo_vinculacion IN ('directo', 'honorarios'));
  END IF;
END
$migration$;

UPDATE personal_cargos
SET tipo_vinculacion = 'directo'
WHERE tipo_vinculacion IS NULL;

-- Actualiza la fórmula de personal solo si todavía conserva la expresión por defecto anterior.
UPDATE config_formulas
SET expresion = 'costo_minutos_directos + costo_minutos_honorarios'
WHERE clave = 'costo_personal'
  AND expresion = 'minutos_medico * costo_minuto_medico + minutos_asistencial * costo_minuto_asistencial + costo_minutos_roles';
