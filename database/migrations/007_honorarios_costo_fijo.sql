-- Migración 007: el personal por honorarios se costea con un valor fijo por examen.
-- El personal directo sigue costeándose por minutos.

CREATE TABLE IF NOT EXISTS examen_honorarios (
    examen_id VARCHAR(50) NOT NULL REFERENCES examenes(id) ON DELETE CASCADE,
    rol_id VARCHAR(50) NOT NULL REFERENCES personal_cargos(id) ON DELETE CASCADE,
    costo_fijo NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (costo_fijo >= 0),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (examen_id, rol_id)
);

-- Actualiza la fórmula de personal solo si conserva la expresión por defecto anterior.
UPDATE config_formulas
SET expresion = 'costo_minutos_directos + costo_honorarios_fijos'
WHERE clave = 'costo_personal'
  AND expresion IN (
    'costo_minutos_directos + costo_minutos_honorarios',
    'minutos_medico * costo_minuto_medico + minutos_asistencial * costo_minuto_asistencial + costo_minutos_roles'
  );
