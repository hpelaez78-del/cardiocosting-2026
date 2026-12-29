const pool = require('../config/db');
const { responderError } = require('../utils/httpErrors');
const { validarTexto, validarNumero } = require('../utils/validators');

const SELECT_SEDE = `
  id,
  nombre,
  arriendo_mensual AS arriendo,
  servicios_publicos AS servicios,
  nomina_admin AS admin,
  mantenimiento_otros AS mtto,
  volumen_mensual_esperado AS volumen
`;

const createSede = async (req, res) => {
  const body = req.body || {};

  try {
    const id = validarTexto(body.id, { campo: 'El ID de la sede', max: 20 });
    const nombre = validarTexto(body.nombre, { campo: 'El nombre de la sede', max: 100 });
    const arriendo = validarNumero(body.arriendo, {
      campo: 'El arriendo',
      opcional: true,
      defecto: 0,
    });
    const servicios = validarNumero(body.servicios, {
      campo: 'Los servicios públicos',
      opcional: true,
      defecto: 0,
    });
    const admin = validarNumero(body.admin, {
      campo: 'La nómina administrativa',
      opcional: true,
      defecto: 0,
    });
    const mtto = validarNumero(body.mtto, {
      campo: 'El mantenimiento',
      opcional: true,
      defecto: 0,
    });
    const volumen = validarNumero(body.volumen, {
      campo: 'El volumen mensual esperado',
      opcional: true,
      defecto: 1,
      min: 1,
      entero: true,
    });

    const result = await pool.query(
      `INSERT INTO sedes (
         id, nombre, arriendo_mensual, servicios_publicos, nomina_admin,
         mantenimiento_otros, volumen_mensual_esperado
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING ${SELECT_SEDE};`,
      [id, nombre, arriendo, servicios, admin, mtto, volumen]
    );

    return res.status(201).json({
      message: 'Sede creada correctamente',
      data: result.rows[0],
    });
  } catch (error) {
    return responderError(res, error, 'createSede');
  }
};

const getSedes = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT ${SELECT_SEDE}
       FROM sedes
       ORDER BY id ASC;`
    );

    return res.json(result.rows);
  } catch (error) {
    return responderError(res, error, 'getSedes');
  }
};

const updateSede = async (req, res) => {
  const { id } = req.params;
  const body = req.body || {};

  try {
    const nombre = body.nombre === undefined
      ? null
      : validarTexto(body.nombre, { campo: 'El nombre de la sede', max: 100 });
    const arriendo = validarNumero(body.arriendo, { campo: 'El arriendo' });
    const servicios = validarNumero(body.servicios, { campo: 'Los servicios públicos' });
    const admin = validarNumero(body.admin, { campo: 'La nómina administrativa' });
    const mtto = validarNumero(body.mtto, { campo: 'El mantenimiento' });

    const result = await pool.query(
      `UPDATE sedes
       SET nombre = COALESCE($1, nombre),
           arriendo_mensual = $2,
           servicios_publicos = $3,
           nomina_admin = $4,
           mantenimiento_otros = $5
       WHERE id = $6
       RETURNING ${SELECT_SEDE};`,
      [nombre, arriendo, servicios, admin, mtto, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Sede no encontrada' });
    }

    return res.json({
      message: 'Sede actualizada exitosamente',
      data: result.rows[0],
    });
  } catch (error) {
    return responderError(res, error, 'updateSede');
  }
};

module.exports = {
  createSede,
  getSedes,
  updateSede,
};
