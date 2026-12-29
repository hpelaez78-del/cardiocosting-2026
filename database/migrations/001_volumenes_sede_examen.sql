-- Migración 001: volúmenes mensuales explícitos por sede y examen.
-- Puede ejecutarse sobre una base existente. No elimina datos.
CREATE TABLE IF NOT EXISTS volumenes_sede_examen (
    sede_id VARCHAR(20) NOT NULL REFERENCES sedes(id) ON DELETE CASCADE,
    examen_id VARCHAR(50) NOT NULL REFERENCES examenes(id) ON DELETE CASCADE,
    volumen_mes INTEGER NOT NULL DEFAULT 0 CHECK (volumen_mes >= 0),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (sede_id, examen_id)
);
