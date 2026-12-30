const pool = require('../config/db');
const { responderError } = require('../utils/httpErrors');

/**
 * Datos mínimos de referencia para selectores y formularios.
 * No incluye costos ni información sensible.
 */
const getReferencias = async (req, res) => {
  try {
    const [sedesRes, examenesRes, conveniosRes, rolesRes] = await Promise.all([
      pool.query('SELECT id, nombre FROM sedes ORDER BY id ASC;'),
      pool.query(
        `SELECT id, codigo_cups, nombre
         FROM examenes
         ORDER BY nombre ASC;`
      ),
      pool.query('SELECT id, nombre_eps FROM convenios ORDER BY nombre_eps ASC;'),
      pool.query(
        `SELECT id, cargo, tipo_vinculacion
         FROM personal_cargos
         ORDER BY cargo ASC;`
      ),
    ]);

    return res.json({
      sedes: sedesRes.rows,
      examenes: examenesRes.rows,
      convenios: conveniosRes.rows,
      rolesPersonal: rolesRes.rows,
    });
  } catch (error) {
    return responderError(res, error, 'getReferencias');
  }
};

module.exports = { getReferencias };
