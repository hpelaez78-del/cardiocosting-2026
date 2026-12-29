/**
 * Operaciones sobre tarifas de convenios. Reciben un cliente de PostgreSQL
 * (pool o cliente de transacción) para poder reutilizarse dentro de BEGIN/COMMIT.
 */

/**
 * Inserta como tarifa inicial la tarifa SOAT de referencia para los exámenes
 * que todavía no tengan fila en el convenio indicado.
 */
const insertarTarifasReferencia = async (client, convenioId) => {
  const result = await client.query(
    `INSERT INTO tarifas_convenios (convenio_id, examen_id, tarifa_acordada)
     SELECT $1, e.id, COALESCE(e.tarifa_soat_referencia, 0)
     FROM examenes e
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
