const pool = require('../config/db');
const { responderError, errorHttp } = require('../utils/httpErrors');
const { validarTexto, validarNumero } = require('../utils/validators');
const {
  obtenerVolumenesExplicitos,
  aplicarVolumenesSede,
} = require('../services/volumenesService');

const obtenerVolumenesSede = async (req, res) => {
  const { sedeId } = req.params;

  try {
    const sedeRes = await pool.query(
      `SELECT id, nombre, volumen_mensual_esperado AS volumen
       FROM sedes
       WHERE id = $1;`,
      [sedeId]
    );

    if (sedeRes.rows.length === 0) {
      return res.status(404).json({ error: 'Sede no encontrada' });
    }

    const sede = sedeRes.rows[0];
    const examenesRes = await pool.query(`
      SELECT
        e.id,
        e.codigo_cups,
        e.nombre,
        COALESCE((
          SELECT SUM(v.volumen_mes)
          FROM volumenes_sede_examen v
          WHERE v.examen_id = e.id
        ), 0) AS volumen_mes_proyectado
      FROM examenes e
      ORDER BY e.nombre ASC;
    `);

    const explicitos = await obtenerVolumenesExplicitos(pool, sede.id);
    const { filas, total } = aplicarVolumenesSede(
      examenesRes.rows,
      explicitos,
      Number(sede.volumen) || 0
    );

    return res.json({
      sedeId: sede.id,
      nombreSede: sede.nombre,
      volumenTotal: total,
      origen: explicitos ? 'explicito' : 'distribuido',
      volumenes: filas.map((examen) => ({
        examenId: examen.id,
        codigoCups: examen.codigo_cups,
        nombre: examen.nombre,
        volumenMes: Number(examen.vol_mes) || 0,
        volumenGlobal: Number(examen.volumen_mes_proyectado) || 0,
      })),
    });
  } catch (error) {
    return responderError(res, error, 'obtenerVolumenesSede');
  }
};

const actualizarVolumenesSede = async (req, res) => {
  const { sedeId } = req.params;
  const lista = req.body?.volumenes;

  try {
    if (!Array.isArray(lista) || lista.length === 0) {
      throw errorHttp('Debes enviar al menos un volumen por examen.', 400);
    }

    const filas = lista.map((item, indice) => ({
      examenId: validarTexto(item?.examen_id, {
        campo: `El examen de la fila ${indice + 1}`,
        max: 50,
      }),
      volumenMes: validarNumero(item?.volumen_mes, {
        campo: `El volumen del examen de la fila ${indice + 1}`,
        min: 0,
        max: 1_000_000_000,
        entero: true,
      }),
    }));

    if (new Set(filas.map((fila) => fila.examenId)).size !== filas.length) {
      throw errorHttp('Hay exámenes repetidos en el listado.', 400);
    }

    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const sedeRes = await client.query('SELECT id FROM sedes WHERE id = $1;', [sedeId]);

      if (sedeRes.rows.length === 0) {
        throw errorHttp('Sede no encontrada.', 404);
      }

      const examenesRes = await client.query(
        'SELECT id FROM examenes WHERE id = ANY($1::text[]);',
        [filas.map((fila) => fila.examenId)]
      );

      if (examenesRes.rows.length !== filas.length) {
        throw errorHttp('Alguno de los exámenes indicados no existe.', 400);
      }

      for (const fila of filas) {
        await client.query(
          `INSERT INTO volumenes_sede_examen (sede_id, examen_id, volumen_mes)
           VALUES ($1, $2, $3)
           ON CONFLICT (sede_id, examen_id)
           DO UPDATE SET
             volumen_mes = EXCLUDED.volumen_mes,
             updated_at = CURRENT_TIMESTAMP;`,
          [sedeId, fila.examenId, fila.volumenMes]
        );
      }

      const totalRes = await client.query(
        `SELECT COALESCE(SUM(volumen_mes), 0) AS total
         FROM volumenes_sede_examen
         WHERE sede_id = $1;`,
        [sedeId]
      );

      const total = Number(totalRes.rows[0].total) || 0;

      if (total <= 0) {
        throw errorHttp('El volumen total de la sede debe ser mayor que cero.', 400);
      }

      await client.query(
        'UPDATE sedes SET volumen_mensual_esperado = $1 WHERE id = $2;',
        [total, sedeId]
      );

      await client.query('COMMIT');

      return res.json({
        message: 'Volúmenes actualizados correctamente',
        sedeId,
        volumenTotal: total,
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    return responderError(res, error, 'actualizarVolumenesSede');
  }
};

module.exports = {
  obtenerVolumenesSede,
  actualizarVolumenesSede,
};
