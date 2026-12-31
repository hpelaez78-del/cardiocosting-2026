const pool = require('../config/db');
const { responderError } = require('../utils/httpErrors');
const {
  obtenerCategoriasPersonal,
  obtenerRubrosCostos,
  obtenerMapaParametros,
} = require('../services/catalogosService');

/**
 * Datos mínimos de referencia para selectores y formularios.
 * No incluye costos ni información sensible.
 */
const getReferencias = async (req, res) => {
  try {
    const [
      sedesRes,
      examenesRes,
      conveniosRes,
      rolesRes,
      categorias,
      rubros,
      parametros,
    ] = await Promise.all([
      pool.query('SELECT id, nombre FROM sedes ORDER BY id ASC;'),
      pool.query(
        `SELECT id, codigo_cups, nombre
         FROM examenes
         ORDER BY nombre ASC;`
      ),
      pool.query('SELECT id, nombre_eps FROM convenios ORDER BY nombre_eps ASC;'),
      pool.query(
        `SELECT
           p.id,
           p.cargo,
           p.tipo_vinculacion,
           p.categoria_id,
           c.nombre AS categoria_nombre,
           c.metodo_costo,
           p.sede_id,
           COALESCE((
             SELECT json_agg(
               json_build_object('id', ps.sede_id, 'nombre', ps_sede.nombre)
               ORDER BY ps_sede.nombre
             )
             FROM personal_cargos_sedes ps
             JOIN sedes ps_sede ON ps_sede.id = ps.sede_id
             WHERE ps.rol_id = p.id
           ), '[]'::json) AS sedes
         FROM personal_cargos p
         LEFT JOIN categorias_personal c ON c.id = p.categoria_id
         ORDER BY p.cargo ASC;`
      ),
      obtenerCategoriasPersonal({ soloActivas: true }),
      obtenerRubrosCostos({ soloActivos: true }),
      obtenerMapaParametros(),
    ]);

    return res.json({
      sedes: sedesRes.rows,
      examenes: examenesRes.rows,
      convenios: conveniosRes.rows,
      rolesPersonal: rolesRes.rows,
      categoriasPersonal: categorias,
      rubrosCostos: rubros,
      parametros,
    });
  } catch (error) {
    return responderError(res, error, 'getReferencias');
  }
};

module.exports = { getReferencias };
