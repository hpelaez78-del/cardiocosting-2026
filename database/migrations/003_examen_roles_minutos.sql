-- Migración 003: minutos de roles adicionales por examen.
-- Los roles "medico" y "asistencial" siguen usando las columnas base de la tabla examenes.
CREATE TABLE IF NOT EXISTS examen_roles_minutos (
    examen_id VARCHAR(50) NOT NULL REFERENCES examenes(id) ON DELETE CASCADE,
    rol_id VARCHAR(50) NOT NULL REFERENCES personal_cargos(id) ON DELETE CASCADE,
    minutos NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (minutos >= 0),
    PRIMARY KEY (examen_id, rol_id)
);
