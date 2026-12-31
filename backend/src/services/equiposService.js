const pool = require('../config/db');

const numero = (valor) => Number(valor) || 0;

const EXPRESION_DEPRECIACION = `
  CASE
    WHEN e.vida_util_meses > 0
      THEN GREATEST(e.costo_adquisicion - e.valor_residual, 0) / e.vida_util_meses
    ELSE 0
  END
`;

const listarEquipos = async (client = pool) => {
  const result = await client.query(`
    SELECT
      e.id,
      e.nombre,
      e.costo_adquisicion,
      e.valor_residual,
      e.vida_util_meses,
      e.activo,
      ${EXPRESION_DEPRECIACION} AS depreciacion_mensual,
      COALESCE((
        SELECT json_agg(
          json_build_object(
            'examen_id', ee.examen_id,
            'examen_nombre', ex.nombre,
            'porcentaje_uso', ee.porcentaje_uso
          )
          ORDER BY ex.nombre
        )
        FROM equipos_examenes ee
        JOIN examenes ex ON ex.id = ee.examen_id
        WHERE ee.equipo_id = e.id
      ), '[]'::json) AS asignaciones
    FROM equipos e
    ORDER BY e.nombre ASC;
  `);

  return result.rows;
};

/**
 * Devuelve un objeto { examen_id: depreciacion_mensual_asignada }.
 * Solo incluye equipos activos. La depreciación de un equipo se reparte entre
 * sus exámenes según porcentaje_uso.
 */
const obtenerDepreciacionPorExamen = async (client = pool) => {
  const result = await client.query(`
    SELECT
      ee.examen_id,
      SUM(${EXPRESION_DEPRECIACION} * ee.porcentaje_uso / 100) AS depreciacion
    FROM equipos_examenes ee
    JOIN equipos e ON e.id = ee.equipo_id
    WHERE e.activo = TRUE
    GROUP BY ee.examen_id;
  `);

  return result.rows.reduce((mapa, fila) => {
    mapa[String(fila.examen_id)] = numero(fila.depreciacion);
    return mapa;
  }, {});
};

module.exports = {
  listarEquipos,
  obtenerDepreciacionPorExamen,
};
