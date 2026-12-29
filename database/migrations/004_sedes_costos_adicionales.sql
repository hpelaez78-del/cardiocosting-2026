-- Migración 004: costos fijos adicionales por sede.
-- Los cuatro costos base (arriendo, servicios, nómina administrativa y mantenimiento)
-- se conservan; esta tabla permite agregar conceptos ilimitados por sede.
CREATE TABLE IF NOT EXISTS sedes_costos_adicionales (
    id SERIAL PRIMARY KEY,
    sede_id VARCHAR(20) NOT NULL REFERENCES sedes(id) ON DELETE CASCADE,
    nombre VARCHAR(100) NOT NULL,
    valor_mensual NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (valor_mensual >= 0),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_sedes_costos_adicionales_sede
    ON sedes_costos_adicionales (sede_id);
