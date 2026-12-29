const pool = require('../config/db');
const { responderError } = require('../utils/httpErrors');
const {
  validarTexto,
  validarTextoOpcional,
  validarNumero,
} = require('../utils/validators');

const CAMPOS_EXAMEN = `
  id,
  codigo_cups,
  nombre,
  minutos_medico,
  minutos_asistencial,
  costo_insumos_directos,
  costo_depreciacion_equipos,
  tarifa_soat_referencia,
  volumen_mes_proyectado
`;

const leerDatosExamen = (
  body,
  { incluirId = true, numericosOpcionales = false } = {}
) => {
  const datos = {};

  if (incluirId) {
    datos.id = validarTexto(body.id, { campo: 'El ID del examen', max: 50 });
  }

  datos.nombre = validarTexto(body.nombre, { campo: 'El nombre del examen', max: 100 });

  datos.codigo_cups = validarTextoOpcional(body.codigo_cups, {
    campo: 'El código CUPS',
    max: 20,
  });

  datos.minutos_medico = validarNumero(body.minutos_medico, {
    campo: 'Los minutos médicos',
    opcional: numericosOpcionales,
    defecto: 0,
    max: 100_000,
  });
  datos.minutos_asistencial = validarNumero(body.minutos_asistencial, {
    campo: 'Los minutos asistenciales',
    opcional: numericosOpcionales,
    defecto: 0,
    max: 100_000,
  });
  datos.costo_insumos_directos = validarNumero(body.costo_insumos_directos, {
    campo: 'El costo de insumos directos',
    opcional: numericosOpcionales,
    defecto: 0,
  });
  datos.costo_depreciacion_equipos = validarNumero(body.costo_depreciacion_equipos, {
    campo: 'El costo de depreciación de equipos',
    opcional: numericosOpcionales,
    defecto: 0,
  });
  datos.tarifa_soat_referencia = validarNumero(body.tarifa_soat_referencia, {
    campo: 'La tarifa SOAT de referencia',
    opcional: numericosOpcionales,
    defecto: 0,
  });
  datos.volumen_mes_proyectado = validarNumero(body.volumen_mes_proyectado, {
    campo: 'El volumen mensual proyectado',
    opcional: numericosOpcionales,
    defecto: 0,
    min: 0,
    max: 1_000_000_000,
    entero: true,
  });

  return datos;
};

const getExamenes = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT ${CAMPOS_EXAMEN}
       FROM examenes
       ORDER BY nombre ASC;`
    );

    return res.json(result.rows);
  } catch (error) {
    return responderError(res, error, 'getExamenes');
  }
};

const createExamen = async (req, res) => {
  const body = req.body || {};

  try {
    const datos = leerDatosExamen(body, { incluirId: true, numericosOpcionales: true });

    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const result = await client.query(
        `INSERT INTO examenes (
           id, codigo_cups, nombre, minutos_medico, minutos_asistencial,
           costo_insumos_directos, costo_depreciacion_equipos,
           tarifa_soat_referencia, volumen_mes_proyectado
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING ${CAMPOS_EXAMEN};`,
        [
          datos.id,
          datos.codigo_cups,
          datos.nombre,
          datos.minutos_medico,
          datos.minutos_asistencial,
          datos.costo_insumos_directos,
          datos.costo_depreciacion_equipos,
          datos.tarifa_soat_referencia,
          datos.volumen_mes_proyectado,
        ]
      );

      // Cada convenio parte de la tarifa SOAT de referencia; luego puede editarse.
      await client.query(
        `INSERT INTO tarifas_convenios (convenio_id, examen_id, tarifa_acordada)
         SELECT c.id, $1, $2
         FROM convenios c
         ON CONFLICT (convenio_id, examen_id) DO NOTHING;`,
        [datos.id, datos.tarifa_soat_referencia]
      );

      await client.query('COMMIT');

      return res.status(201).json({
        message: 'Examen creado correctamente',
        data: result.rows[0],
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    return responderError(res, error, 'createExamen');
  }
};

const updateExamen = async (req, res) => {
  const { id } = req.params;
  const body = req.body || {};

  try {
    const datos = leerDatosExamen(body, { incluirId: false, numericosOpcionales: false });

    const result = await pool.query(
      `UPDATE examenes
       SET codigo_cups = $1,
           nombre = $2,
           minutos_medico = $3,
           minutos_asistencial = $4,
           costo_insumos_directos = $5,
           costo_depreciacion_equipos = $6,
           tarifa_soat_referencia = $7,
           volumen_mes_proyectado = $8
       WHERE id = $9
       RETURNING ${CAMPOS_EXAMEN};`,
      [
        datos.codigo_cups,
        datos.nombre,
        datos.minutos_medico,
        datos.minutos_asistencial,
        datos.costo_insumos_directos,
        datos.costo_depreciacion_equipos,
        datos.tarifa_soat_referencia,
        datos.volumen_mes_proyectado,
        id,
      ]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Examen no encontrado' });
    }

    return res.json({
      message: 'Examen actualizado correctamente',
      data: result.rows[0],
    });
  } catch (error) {
    return responderError(res, error, 'updateExamen');
  }
};

const deleteExamen = async (req, res) => {
  const { id } = req.params;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const result = await client.query(
      'DELETE FROM examenes WHERE id = $1 RETURNING id, nombre;',
      [id]
    );

    if (result.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Examen no encontrado' });
    }

    // El borrado elimina también las filas de volumen de este examen por cascada.
    // Recalculamos el total de las sedes que conservan volúmenes explícitos.
    await client.query(`
      UPDATE sedes s
      SET volumen_mensual_esperado = totales.total
      FROM (
        SELECT sede_id, SUM(volumen_mes) AS total
        FROM volumenes_sede_examen
        GROUP BY sede_id
      ) totales
      WHERE s.id = totales.sede_id;
    `);

    await client.query('COMMIT');

    return res.json({
      message: 'Examen eliminado correctamente',
      data: result.rows[0],
    });
  } catch (error) {
    await client.query('ROLLBACK');
    return responderError(res, error, 'deleteExamen');
  } finally {
    client.release();
  }
};

module.exports = {
  getExamenes,
  createExamen,
  updateExamen,
  deleteExamen,
};
