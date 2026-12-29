const db = require('../config/db');
const { responderError } = require('../utils/httpErrors');
const { validarTexto, validarNumero, validarIdNumerico } = require('../utils/validators');

const getInsumos = async (req, res) => {
  try {
    const { examenId } = req.params || {};
    const conditions = examenId ? 'WHERE examen_id = $1' : '';
    const params = examenId ? [examenId] : [];

    const result = await db.query(
      `SELECT
         id,
         examen_id,
         nombre_insumo,
         cantidad,
         valor_unitario,
         (cantidad * valor_unitario) AS subtotal
       FROM insumos_detalle
       ${conditions}
       ORDER BY examen_id, nombre_insumo ASC;`,
      params
    );

    return res.json(result.rows);
  } catch (error) {
    return responderError(res, error, 'getInsumos');
  }
};

const createInsumo = async (req, res) => {
  const body = req.body || {};

  try {
    const examenId = validarTexto(body.examen_id, { campo: 'El examen', max: 50 });
    const nombreInsumo = validarTexto(body.nombre_insumo, {
      campo: 'El nombre del insumo',
      max: 100,
    });
    const cantidad = validarNumero(body.cantidad, {
      campo: 'La cantidad',
      opcional: true,
      defecto: 1,
      min: 0.01,
    });
    const valorUnitario = validarNumero(body.valor_unitario, {
      campo: 'El valor unitario',
      opcional: true,
      defecto: 0,
    });

    const result = await db.query(
      `INSERT INTO insumos_detalle (examen_id, nombre_insumo, cantidad, valor_unitario)
       VALUES ($1, $2, $3, $4)
       RETURNING *;`,
      [examenId, nombreInsumo, cantidad, valorUnitario]
    );

    return res.status(201).json({
      message: 'Insumo creado correctamente',
      data: result.rows[0],
    });
  } catch (error) {
    return responderError(res, error, 'createInsumo');
  }
};

const updateInsumo = async (req, res) => {
  const body = req.body || {};

  try {
    const id = validarIdNumerico(req.params.id, 'Insumo');
    const examenId = validarTexto(body.examen_id, { campo: 'El examen', max: 50 });
    const nombreInsumo = validarTexto(body.nombre_insumo, {
      campo: 'El nombre del insumo',
      max: 100,
    });
    const cantidad = validarNumero(body.cantidad, {
      campo: 'La cantidad',
      min: 0.01,
    });
    const valorUnitario = validarNumero(body.valor_unitario, {
      campo: 'El valor unitario',
    });

    const result = await db.query(
      `UPDATE insumos_detalle
       SET examen_id = $1,
           nombre_insumo = $2,
           cantidad = $3,
           valor_unitario = $4
       WHERE id = $5
       RETURNING *;`,
      [examenId, nombreInsumo, cantidad, valorUnitario, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Insumo no encontrado' });
    }

    return res.json({
      message: 'Insumo actualizado correctamente',
      data: result.rows[0],
    });
  } catch (error) {
    return responderError(res, error, 'updateInsumo');
  }
};

const deleteInsumo = async (req, res) => {
  try {
    const id = validarIdNumerico(req.params.id, 'Insumo');

    const result = await db.query(
      `DELETE FROM insumos_detalle
       WHERE id = $1
       RETURNING *;`,
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Insumo no encontrado' });
    }

    return res.json({ message: 'Insumo eliminado correctamente' });
  } catch (error) {
    return responderError(res, error, 'deleteInsumo');
  }
};

module.exports = {
  getInsumos,
  createInsumo,
  updateInsumo,
  deleteInsumo,
};
