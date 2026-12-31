/**
 * Operaciones sobre tarifas de convenios. Reciben un cliente de PostgreSQL
 * (pool o cliente de transacción) para poder reutilizarse dentro de BEGIN/COMMIT.
 */

/**
 * Completa las tarifas faltantes de un convenio.
 * - Para General: usa la tarifa SOAT de referencia histórica del examen.
 * - Para los demás: copia la tarifa actual de General; si no existe, inicia en 0.
 * Exámenes ya no edita estas referencias: la administración de tarifas vive en Convenios.
 */
const insertarTarifasReferencia = async (client, convenioId) => {
  const result = await client.query(
    `INSERT INTO tarifas_convenios (convenio_id, examen_id, tarifa_acordada)
     SELECT
       $1,
       e.id,
       CASE
         WHEN LOWER(TRIM(c_target.nombre_eps)) = LOWER('General')
           THEN COALESCE(e.tarifa_soat_referencia, 0)
         ELSE COALESCE((
           SELECT tc_referencia.tarifa_acordada
           FROM tarifas_convenios tc_referencia
           JOIN convenios c_referencia ON c_referencia.id = tc_referencia.convenio_id
           WHERE LOWER(TRIM(c_referencia.nombre_eps)) = LOWER('General')
             AND tc_referencia.examen_id = e.id
           LIMIT 1
         ), 0)
       END
     FROM examenes e
     JOIN convenios c_target ON c_target.id = $1
     WHERE NOT EXISTS (
       SELECT 1
       FROM tarifas_convenios tc
       WHERE tc.convenio_id = $1 AND tc.examen_id = e.id
     )
     ON CONFLICT (convenio_id, examen_id) DO NOTHING;`,
    [convenioId]
  );

  return result.rowCount;
};

const obtenerMapaTarifas = async (client, convenioId) => {
  if (!convenioId) {
    return {};
  }

  const result = await client.query(
    `SELECT examen_id, tarifa_acordada
     FROM tarifas_convenios
     WHERE convenio_id = $1;`,
    [convenioId]
  );

  return result.rows.reduce((acc, row) => {
    acc[String(row.examen_id)] = Number(row.tarifa_acordada || 0);
    return acc;
  }, {});
};

module.exports = {
  insertarTarifasReferencia,
  obtenerMapaTarifas,
};
