-- Migración 002: registro de auditoría de cambios realizados por la API.
CREATE TABLE IF NOT EXISTS auditoria (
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

CREATE INDEX IF NOT EXISTS idx_auditoria_created_at ON auditoria (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_auditoria_entidad ON auditoria (entidad, created_at DESC);
