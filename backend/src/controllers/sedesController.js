const pool = require('../config/db');
const { responderError } = require('../utils/httpErrors');
const { validarTexto, validarNumero, validarIdNumerico } = require('../utils/validators');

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
    const result = await pool.query(`
      SELECT
        ${SELECT_SEDE},
        COALESCE((
          SELECT json_agg(
            json_build_object('id', ca.id, 'nombre', ca.nombre, 'valor_mensual', ca.valor_mensual)
            ORDER BY ca.id
          )
          FROM sedes_costos_adicionales ca
          WHERE ca.sede_id = sedes.id
        ), '[]'::json) AS costos_adicionales,
        COALESCE((
          SELECT SUM(ca.valor_mensual)
          FROM sedes_costos_adicionales ca
          WHERE ca.sede_id = sedes.id
        ), 0) AS otros_costos_fijos,
        (
          COALESCE(arriendo_mensual, 0) +
          COALESCE(servicios_publicos, 0) +
          COALESCE(nomina_admin, 0) +
          COALESCE(mantenimiento_otros, 0) +
          COALESCE((
            SELECT SUM(ca.valor_mensual)
            FROM sedes_costos_adicionales ca
            WHERE ca.sede_id = sedes.id
          ), 0)
        ) AS total_costos_fijos
      FROM sedes
      ORDER BY id ASC;
    `);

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

const getCostosAdicionalesSede = async (req, res) => {
  const { id } = req.params;

  try {
    const sedeRes = await pool.query('SELECT id FROM sedes WHERE id = $1;', [id]);

    if (sedeRes.rows.length === 0) {
      return res.status(404).json({ error: 'Sede no encontrada' });
    }

    const result = await pool.query(
      `SELECT id, nombre, valor_mensual
       FROM sedes_costos_adicionales
       WHERE sede_id = $1
       ORDER BY id ASC;`,
      [id]
    );

    return res.json(result.rows);
  } catch (error) {
    return responderError(res, error, 'getCostosAdicionalesSede');
  }
};

const createCostoAdicionalSede = async (req, res) => {
  const { id } = req.params;
  const body = req.body || {};

  try {
    const nombre = validarTexto(body.nombre, {
      campo: 'El nombre del costo adicional',
      max: 100,
    });
    const valor = validarNumero(body.valor_mensual, {
      campo: 'El valor mensual del costo adicional',
      min: 0,
      max: 1_000_000_000_000,
    });

    const sedeRes = await pool.query('SELECT id FROM sedes WHERE id = $1;', [id]);

    if (sedeRes.rows.length === 0) {
      return res.status(404).json({ error: 'Sede no encontrada' });
    }

    const duplicado = await pool.query(
      `SELECT id
       FROM sedes_costos_adicionales
       WHERE sede_id = $1 AND LOWER(nombre) = LOWER($2);`,
      [id, nombre]
    );

    if (duplicado.rows.length > 0) {
      return res.status(400).json({
        error: 'Ya existe un costo adicional con ese nombre para esta sede.',
      });
    }

    const result = await pool.query(
      `INSERT INTO sedes_costos_adicionales (sede_id, nombre, valor_mensual)
       VALUES ($1, $2, $3)
       RETURNING id, nombre, valor_mensual;`,
      [id, nombre, valor]
    );

    return res.status(201).json({
      message: 'Costo adicional creado correctamente',
      data: result.rows[0],
    });
  } catch (error) {
    return responderError(res, error, 'createCostoAdicionalSede');
  }
};

const updateCostoAdicionalSede = async (req, res) => {
  const { id } = req.params;
  const body = req.body || {};

  try {
    const costoId = validarIdNumerico(req.params.costoId, 'Costo adicional');
    const nombre = validarTexto(body.nombre, {
      campo: 'El nombre del costo adicional',
      max: 100,
    });
    const valor = validarNumero(body.valor_mensual, {
      campo: 'El valor mensual del costo adicional',
      min: 0,
      max: 1_000_000_000_000,
    });

    const actualRes = await pool.query(
      'SELECT id FROM sedes_costos_adicionales WHERE id = $1 AND sede_id = $2;',
      [costoId, id]
    );

    if (actualRes.rows.length === 0) {
      return res.status(404).json({ error: 'Costo adicional no encontrado' });
    }

    const duplicado = await pool.query(
      `SELECT id
       FROM sedes_costos_adicionales
       WHERE sede_id = $1 AND LOWER(nombre) = LOWER($2) AND id <> $3;`,
      [id, nombre, costoId]
    );

    if (duplicado.rows.length > 0) {
      return res.status(400).json({
        error: 'Ya existe un costo adicional con ese nombre para esta sede.',
      });
    }

    const result = await pool.query(
      `UPDATE sedes_costos_adicionales
       SET nombre = $1,
           valor_mensual = $2,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $3 AND sede_id = $4
       RETURNING id, nombre, valor_mensual;`,
      [nombre, valor, costoId, id]
    );

    return res.json({
      message: 'Costo adicional actualizado correctamente',
      data: result.rows[0],
    });
  } catch (error) {
    return responderError(res, error, 'updateCostoAdicionalSede');
  }
};

const deleteCostoAdicionalSede = async (req, res) => {
  const { id } = req.params;

  try {
    const costoId = validarIdNumerico(req.params.costoId, 'Costo adicional');
    const result = await pool.query(
      `DELETE FROM sedes_costos_adicionales
       WHERE id = $1 AND sede_id = $2
       RETURNING id, nombre, valor_mensual;`,
      [costoId, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Costo adicional no encontrado' });
    }

    return res.json({
      message: 'Costo adicional eliminado correctamente',
      data: result.rows[0],
    });
  } catch (error) {
    return responderError(res, error, 'deleteCostoAdicionalSede');
  }
};

module.exports = {
  createSede,
  getSedes,
  updateSede,
  getCostosAdicionalesSede,
  createCostoAdicionalSede,
  updateCostoAdicionalSede,
  deleteCostoAdicionalSede,
};
