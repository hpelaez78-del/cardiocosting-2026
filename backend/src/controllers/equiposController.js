const pool = require('../config/db');
const { responderError } = require('../utils/httpErrors');
const {
  errorValidacion,
  validarIdNumerico,
  validarNumero,
  validarTexto,
} = require('../utils/validators');
const { listarEquipos } = require('../services/equiposService');

const leerActivo = (valor) => {
  if (valor === undefined || valor === null) return true;
  if (typeof valor === 'boolean') return valor;
  return !['false', '0', 'no'].includes(String(valor).trim().toLowerCase());
};

const leerAsignaciones = async (body, client) => {
  if (body?.asignaciones === undefined) return [];

  if (!Array.isArray(body.asignaciones)) {
    throw errorValidacion('Las asignaciones de exámenes deben ser una lista.');
  }

  const examenesVistos = new Set();
  const asignaciones = [];

  for (let i = 0; i < body.asignaciones.length; i += 1) {
    const item = body.asignaciones[i] || {};
    const examenId = validarTexto(item.examen_id, {
      campo: `El examen de la asignación ${i + 1}`,
      max: 50,
    });

    if (examenesVistos.has(examenId)) {
      throw errorValidacion('Hay exámenes repetidos en las asignaciones del equipo.');
    }
    examenesVistos.add(examenId);

    const porcentajeUso = validarNumero(item.porcentaje_uso, {
      campo: `El porcentaje de uso de la asignación ${i + 1}`,
      min: 0,
      max: 100,
    });

    if (porcentajeUso > 0) {
      asignaciones.push({ examenId, porcentajeUso });
    }
  }

  const suma = asignaciones.reduce((total, item) => total + item.porcentajeUso, 0);
  if (suma > 100) {
    throw errorValidacion('La suma de porcentajes de uso de un equipo no puede superar 100%.');
  }

  if (asignaciones.length > 0) {
    const res = await client.query(
      'SELECT id FROM examenes WHERE id = ANY($1::text[]);',
      [asignaciones.map((item) => item.examenId)]
    );

    if (res.rows.length !== asignaciones.length) {
      throw errorValidacion('Alguno de los exámenes asignados no existe.');
    }
  }

  return asignaciones;
};

const leerEquipo = (body) => {
  const nombre = validarTexto(body.nombre, {
    campo: 'El nombre del equipo',
    max: 100,
  });
  const costoAdquisicion = validarNumero(body.costo_adquisicion, {
    campo: 'El costo de adquisición',
  });
  const valorResidual = validarNumero(body.valor_residual, {
    campo: 'El valor residual',
    max: costoAdquisicion,
  });
  const vidaUtilMeses = validarNumero(body.vida_util_meses, {
    campo: 'La vida útil en meses',
    min: 1,
    max: 1200,
    entero: true,
  });
  const activo = leerActivo(body.activo);

  return {
    nombre,
    costoAdquisicion,
    valorResidual,
    vidaUtilMeses,
    activo,
  };
};

const guardarAsignaciones = async (client, equipoId, asignaciones) => {
  for (const asignacion of asignaciones) {
    await client.query(
      `INSERT INTO equipos_examenes (equipo_id, examen_id, porcentaje_uso)
       VALUES ($1, $2, $3);`,
      [equipoId, asignacion.examenId, asignacion.porcentajeUso]
    );
  }
};

const getEquipos = async (req, res) => {
  try {
    return res.json(await listarEquipos());
  } catch (error) {
    return responderError(res, error, 'getEquipos');
  }
};

const createEquipo = async (req, res) => {
  const body = req.body || {};
  const client = await pool.connect();

  try {
    const datos = leerEquipo(body);
    const asignaciones = await leerAsignaciones(body, client);

    await client.query('BEGIN');

    const result = await client.query(
      `INSERT INTO equipos (
         nombre, costo_adquisicion, valor_residual, vida_util_meses, activo
       )
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id;`,
      [
        datos.nombre,
        datos.costoAdquisicion,
        datos.valorResidual,
        datos.vidaUtilMeses,
        datos.activo,
      ]
    );

    await guardarAsignaciones(client, result.rows[0].id, asignaciones);
    await client.query('COMMIT');

    return res.status(201).json({
      message: 'Equipo creado correctamente',
      data: { id: result.rows[0].id },
    });
  } catch (error) {
    await client.query('ROLLBACK');
    return responderError(res, error, 'createEquipo');
  } finally {
    client.release();
  }
};

const updateEquipo = async (req, res) => {
  const body = req.body || {};
  const client = await pool.connect();

  try {
    const id = validarIdNumerico(req.params.id, 'El ID del equipo');
    const datos = leerEquipo(body);
    const asignaciones = await leerAsignaciones(body, client);

    await client.query('BEGIN');

    const result = await client.query(
      `UPDATE equipos
       SET nombre = $1,
           costo_adquisicion = $2,
           valor_residual = $3,
           vida_util_meses = $4,
           activo = $5,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $6
       RETURNING id;`,
      [
        datos.nombre,
        datos.costoAdquisicion,
        datos.valorResidual,
        datos.vidaUtilMeses,
        datos.activo,
        id,
      ]
    );

    if (result.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Equipo no encontrado' });
    }

    await client.query('DELETE FROM equipos_examenes WHERE equipo_id = $1;', [id]);
    await guardarAsignaciones(client, id, asignaciones);
    await client.query('COMMIT');

    return res.json({
      message: 'Equipo actualizado correctamente',
      data: { id },
    });
  } catch (error) {
    await client.query('ROLLBACK');
    return responderError(res, error, 'updateEquipo');
  } finally {
    client.release();
  }
};

const deleteEquipo = async (req, res) => {
  let id;

  try {
    id = validarIdNumerico(req.params.id, 'El ID del equipo');
  } catch (error) {
    return responderError(res, error, 'deleteEquipo');
  }

  try {
    const result = await pool.query(
      'DELETE FROM equipos WHERE id = $1 RETURNING id;',
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Equipo no encontrado' });
    }

    return res.json({
      message: 'Equipo eliminado correctamente',
      data: { id },
    });
  } catch (error) {
    return responderError(res, error, 'deleteEquipo');
  }
};

module.exports = {
  getEquipos,
  createEquipo,
  updateEquipo,
  deleteEquipo,
};
