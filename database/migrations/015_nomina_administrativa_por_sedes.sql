-- Migración 015: nómina administrativa por alcance de sedes.
--
-- La nómina administrativa deja de depender de dos métodos separados
-- ("nomina_sede" y "nomina_distribuida") y pasa a usar el alcance de sedes
-- del cargo:
--   * Una sede: 100 % a esa sede.
--   * Varias sedes: reparto por volumen solo entre las sedes seleccionadas.
--
-- Los cargos actuales se conservan:
--   * nomina_sede -> una fila en personal_cargos_sedes.
--   * nomina_distribuida -> una fila por cada sede actual (equivalente al
--     comportamiento anterior de repartir entre todas).
-- Después las categorías quedan con el método único "nomina_distribuida",
-- que la interfaz presenta como Nómina administrativa.

BEGIN;

INSERT INTO personal_cargos_sedes (rol_id, sede_id)
SELECT p.id, p.sede_id
FROM personal_cargos p
JOIN categorias_personal c ON c.id = p.categoria_id
WHERE c.metodo_costo = 'nomina_sede'
  AND p.sede_id IS NOT NULL
ON CONFLICT (rol_id, sede_id) DO NOTHING;

INSERT INTO personal_cargos_sedes (rol_id, sede_id)
SELECT p.id, s.id
FROM personal_cargos p
JOIN categorias_personal c ON c.id = p.categoria_id
CROSS JOIN sedes s
WHERE c.metodo_costo = 'nomina_distribuida'
ON CONFLICT (rol_id, sede_id) DO NOTHING;

UPDATE categorias_personal
SET metodo_costo = 'nomina_distribuida'
WHERE metodo_costo = 'nomina_sede';

COMMIT;
