const pool = require('../config/db');
const { responderError, errorHttp } = require('../utils/httpErrors');
const {
  validarTexto,
  validarTextoOpcional,
  validarNumero,
  validarIdNumerico,
} = require('../utils/validators');

const MAX_FILAS = 500;

const guardarSimulacion = async (req, res) => {
  const body = req.body || {};

  try {
    const nombre = validarTexto(body.nombre, {
      campo: 'El nombre del escenario',
      max: 100,
    });
    const sedeId = validarTexto(body.sedeId, { campo: 'La sede', max: 20 });

    let convenioId = null;

    if (body.convenioId !== undefined && body.convenioId !== null && body.convenioId !== '') {
      convenioId = validarIdNumerico(body.convenioId, 'El convenio');
    }

    const incremento = validarNumero(body.incremento, {
      campo: 'El incremento tarifario',
      min: -100,
      max: 999.99,
    });
    const volumen = validarNumero(body.volumen, {
      campo: 'La variación de volumen',
      min: -100,
      max: 999.99,
    });

    if (!Array.isArray(body.filas)) {
      throw errorHttp('Las filas de la simulación deben ser un arreglo.', 400);
    }

    if (body.filas.length > MAX_FILAS) {
      throw errorHttp(`La simulación no puede tener más de ${MAX_FILAS} filas.`, 400);
    }

    const filas = body.filas.map((fila) => ({
      examenId: typeof fila?.examenId === 'string' ? fila.examenId.slice(0, 50) : null,
      nombre: typeof fila?.nombre === 'string' ? fila.nombre.slice(0, 100) : null,
      tarifaConvenio: Number(fila?.tarifaConvenio) || 0,
      tarifaSimulada: Number(fila?.tarifaSimulada) || 0,
      costoTotalSimulado: Number(fila?.costoTotalSimulado) || 0,
      margen: Number(fila?.margen) || 0,
      volumenAfectado: Number(fila?.volumenAfectado) || 0,
      balance: Number(fila?.balance) || 0,
    }));

    const totalBalance = filas.reduce((suma, fila) => suma + fila.balance, 0);

    const sedeRes = await pool.query('SELECT id FROM sedes WHERE id = $1;', [sedeId]);

    if (sedeRes.rows.length === 0) {
      throw errorHttp('Sede no encontrada.', 404);
    }

    if (convenioId !== null) {
      const convenioRes = await pool.query('SELECT id FROM convenios WHERE id = $1;', [
        convenioId,
      ]);

      if (convenioRes.rows.length === 0) {
        throw errorHttp('Convenio no encontrado.', 404);
      }
    }

    const result = await pool.query(
      `INSERT INTO simulaciones_historial (
         usuario_id, nombre_escenario, incremento_porcentaje, ipc_aplicado,
         resultado_json, sede_id, convenio_id, nombre_simulacion, parametros
       )
       VALUES ($1, $2, $3, 0, $4, $5, $6, $7, $8)
       RETURNING id, created_at;`,
      [
        req.usuario.id,
        nombre,
        incremento,
        JSON.stringify({ totalBalance, filas }),
        sedeId,
        convenioId,
        nombre,
        JSON.stringify({ incremento, volumen }),
      ]
    );

    return res.status(201).json({
      message: 'Escenario guardado correctamente',
      data: {
        id: result.rows[0].id,
        nombre,
        createdAt: result.rows[0].created_at,
        totalBalance,
      },
    });
  } catch (error) {
    return responderError(res, error, 'guardarSimulacion');
  }
};

const listarSimulaciones = async (req, res) => {
  try {
    const sedeId = validarTextoOpcional(req.query?.sedeId, {
      campo: 'La sede',
      max: 20,
    });
    const limite = req.query?.limit
      ? validarNumero(req.query.limit, {
          campo: 'El límite',
          min: 1,
          max: 100,
          entero: true,
        })
      : 20;

    const result = await pool.query(
      `SELECT
         s.id,
         s.nombre_escenario,
         s.nombre_simulacion,
         s.sede_id,
         s.convenio_id,
         s.incremento_porcentaje,
         s.ipc_aplicado,
         s.parametros,
         s.created_at,
         u.nombre AS usuario_nombre,
         u.email AS usuario_email,
         c.nombre_eps AS convenio_nombre,
         (s.resultado_json->>'totalBalance')::numeric AS total_balance
       FROM simulaciones_historial s
       LEFT JOIN usuarios u ON u.id = s.usuario_id
       LEFT JOIN convenios c ON c.id = s.convenio_id
       WHERE ($1::text IS NULL OR s.sede_id = $1)
       ORDER BY s.id DESC
       LIMIT $2;`,
      [sedeId, limite]
    );

    return res.json(result.rows);
  } catch (error) {
    return responderError(res, error, 'listarSimulaciones');
  }
};

const obtenerSimulacion = async (req, res) => {
  try {
    const id = validarIdNumerico(req.params.id, 'Simulación');

    const result = await pool.query(
      `SELECT
         s.*,
         u.nombre AS usuario_nombre,
         u.email AS usuario_email,
         c.nombre_eps AS convenio_nombre
       FROM simulaciones_historial s
       LEFT JOIN usuarios u ON u.id = s.usuario_id
       LEFT JOIN convenios c ON c.id = s.convenio_id
       WHERE s.id = $1;`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Simulación no encontrada.' });
    }

    return res.json(result.rows[0]);
  } catch (error) {
    return responderError(res, error, 'obtenerSimulacion');
  }
};

module.exports = {
  guardarSimulacion,
  listarSimulaciones,
  obtenerSimulacion,
};
