-- Migración 011: parámetros de configuración que antes tenían valores por
-- defecto en el código.
--   * Provisión por defecto para nuevos cargos.
--   * Sede que se selecciona inicialmente si el navegador no tiene una guardada.

BEGIN;

INSERT INTO config_parametros (clave, valor, descripcion) VALUES
(
  'provisiones_pct_default',
  '52',
  'Porcentaje de provisiones aplicado por defecto a nuevos cargos directos y administrativos. Los cargos por honorarios no usan provisiones.'
),
(
  'sede_inicial',
  'ibague',
  'ID de la sede que se selecciona inicialmente si no hay una sede guardada en el navegador.'
)
ON CONFLICT (clave) DO NOTHING;

COMMIT;
