const pool = require('../config/db');
const { responderError } = require('../utils/httpErrors');
const { validarNumero, validarTextoOpcional } = require('../utils/validators');

const listarAuditoria = async (req, res) => {
  try {
    const limite = req.query?.limit
      ? validarNumero(req.query.limit, {
          campo: 'El límite',
          min: 1,
          max: 500,
          entero: true,
        })
      : 200;

    const entidad = validarTextoOpcional(req.query?.entidad, {
      campo: 'La entidad',
      max: 100,
    });

    const result = await pool.query(
      `SELECT
         a.id,
         a.usuario_id,
         a.usuario_email,
         u.nombre AS usuario_nombre,
         a.accion,
         a.entidad,
         a.entidad_id,
         a.ruta,
         a.estado,
         a.detalles,
         a.created_at
       FROM auditoria a
       LEFT JOIN usuarios u ON u.id = a.usuario_id
       WHERE ($1::text IS NULL OR a.entidad = $1)
       ORDER BY a.id DESC
       LIMIT $2;`,
      [entidad, limite]
    );

    return res.json({
      total: result.rows.length,
      registros: result.rows,
    });
  } catch (error) {
    return responderError(res, error, 'listarAuditoria');
  }
};

module.exports = { listarAuditoria };
