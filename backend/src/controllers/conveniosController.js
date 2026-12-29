const pool = require('../config/db');
const { insertarTarifasReferencia } = require('../services/tarifasService');
const { responderError, errorHttp } = require('../utils/httpErrors');
const {
  validarTexto,
  validarNumero,
  validarFechaOpcional,
  validarIdNumerico,
} = require('../utils/validators');

const crearConvenio = async (req, res) => {
  const body = req.body || {};

  try {
    const nombreEps = validarTexto(body.nombre_eps, {
      campo: 'El nombre del convenio',
      max: 100,
    });
    const fechaUltimoReajuste = validarFechaOpcional(
      body.fecha_ultimo_reajuste,
      'La fecha del último reajuste'
    );

    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const duplicado = await client.query(
        `SELECT id
         FROM convenios
         WHERE LOWER(TRIM(nombre_eps)) = LOWER($1)
         LIMIT 1;`,
        [nombreEps]
      );

      if (duplicado.rows.length > 0) {
        throw errorHttp('Ya existe un convenio con ese nombre.', 409);
      }

      const convenio = await client.query(
        `INSERT INTO convenios (nombre_eps, fecha_ultimo_reajuste)
         VALUES ($1, $2)
         RETURNING *;`,
        [nombreEps, fechaUltimoReajuste]
      );

      await insertarTarifasReferencia(client, convenio.rows[0].id);

      await client.query('COMMIT');

      return res.status(201).json({
        message: 'Convenio creado correctamente',
        data: convenio.rows[0],
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    return responderError(res, error, 'crearConvenio');
  }
};

const obtenerConvenios = async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM convenios ORDER BY id ASC;');
    return res.json(result.rows);
  } catch (error) {
    return responderError(res, error, 'obtenerConvenios');
  }
};

const obtenerTarifasPorConvenio = async (req, res) => {
  try {
    const convenioId = validarIdNumerico(req.params.convenioId, 'Convenio');

    const convenioRes = await pool.query('SELECT id FROM convenios WHERE id = $1;', [convenioId]);

    if (convenioRes.rows.length === 0) {
      return res.status(404).json({ error: 'Convenio no encontrado.' });
    }

    const result = await pool.query(
      `SELECT
         tc.id,
         e.id AS examen_id,
         e.codigo_cups,
         e.nombre AS examen,
         COALESCE(tc.tarifa_acordada, e.tarifa_soat_referencia, 0) AS tarifa_acordada
       FROM examenes e
       LEFT JOIN tarifas_convenios tc
         ON tc.examen_id = e.id AND tc.convenio_id = $1
       ORDER BY e.nombre ASC;`,
      [convenioId]
    );

    return res.json(result.rows);
  } catch (error) {
    return responderError(res, error, 'obtenerTarifasPorConvenio');
  }
};

const actualizarTarifa = async (req, res) => {
  const body = req.body || {};

  try {
    const convenioId = validarIdNumerico(body.convenio_id, 'Convenio');
    const examenId = validarTexto(body.examen_id, { campo: 'El examen', max: 50 });
    const nuevaTarifa = validarNumero(body.nueva_tarifa, {
      campo: 'La tarifa',
      min: 0,
      max: 1_000_000_000_000,
    });

    const result = await pool.query(
      `INSERT INTO tarifas_convenios (convenio_id, examen_id, tarifa_acordada)
       VALUES ($1, $2, $3)
       ON CONFLICT (convenio_id, examen_id)
       DO UPDATE SET tarifa_acordada = EXCLUDED.tarifa_acordada
       RETURNING *;`,
      [convenioId, examenId, nuevaTarifa]
    );

    return res.json({
      message: 'Tarifa actualizada correctamente',
      tarifa: result.rows[0],
    });
  } catch (error) {
    return responderError(res, error, 'actualizarTarifa');
  }
};

module.exports = {
  crearConvenio,
  obtenerConvenios,
  obtenerTarifasPorConvenio,
  actualizarTarifa,
};
