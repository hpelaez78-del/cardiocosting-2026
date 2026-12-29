const pool = require('../config/db');

const errorConvenio = (mensaje, status) => {
  const error = new Error(mensaje);
  error.status = status;
  return error;
};

/**
 * Devuelve el convenio solicitado. Sin parámetro usa «General» como referencia.
 * Si se envía un id explícito, debe existir: no se cae silenciosamente a otra tarifa.
 */
const resolverConvenio = async (convenioId) => {
  if (convenioId !== undefined && convenioId !== null && convenioId !== '') {
    const id = Number(convenioId);

    if (!Number.isInteger(id) || id <= 0) {
      throw errorConvenio('Convenio inválido.', 400);
    }

    const result = await pool.query(
      'SELECT id, nombre_eps FROM convenios WHERE id = $1;',
      [id]
    );

    if (result.rows.length === 0) {
      throw errorConvenio('Convenio no encontrado.', 404);
    }

    return result.rows[0];
  }

  const general = await pool.query(`
    SELECT id, nombre_eps
    FROM convenios
    WHERE LOWER(TRIM(nombre_eps)) = 'general'
    ORDER BY id
    LIMIT 1;
  `);

  return general.rows[0] || null;
};

module.exports = { resolverConvenio };
