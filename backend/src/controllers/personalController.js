const pool = require('../config/db');
const { responderError } = require('../utils/httpErrors');
const { validarTexto, validarNumero } = require('../utils/validators');

const SELECT_ROL = `
  id,
  cargo AS nombre,
  cargo,
  sueldo_base,
  porcentaje_provisiones AS prov_pct,
  horas_mes
`;

const createPersonal = async (req, res) => {
  const body = req.body || {};

  try {
    const id = validarTexto(body.id, { campo: 'El ID del rol', max: 50 });
    const cargo = validarTexto(body.cargo, { campo: 'El nombre del cargo', max: 100 });
    const sueldoBase = validarNumero(body.sueldo_base, {
      campo: 'El sueldo base',
      opcional: true,
      defecto: 0,
    });
    const provPct = validarNumero(body.prov_pct, {
      campo: 'El porcentaje de provisiones',
      opcional: true,
      defecto: 52,
      max: 100,
    });
    const horasMes = validarNumero(body.horas_mes, {
      campo: 'Las horas mensuales',
      opcional: true,
      defecto: 160,
      min: 1,
      max: 744,
      entero: true,
    });

    const result = await pool.query(
      `INSERT INTO personal_cargos (
         id, cargo, sueldo_base, porcentaje_provisiones, horas_mes
       )
       VALUES ($1, $2, $3, $4, $5)
       RETURNING ${SELECT_ROL};`,
      [id, cargo, sueldoBase, provPct, horasMes]
    );

    return res.status(201).json({
      message: 'Rol creado correctamente',
      data: result.rows[0],
    });
  } catch (error) {
    return responderError(res, error, 'createPersonal');
  }
};

const getPersonal = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT ${SELECT_ROL}
       FROM personal_cargos
       ORDER BY id ASC;`
    );

    return res.json(result.rows);
  } catch (error) {
    return responderError(res, error, 'getPersonal');
  }
};

const updatePersonal = async (req, res) => {
  const { id } = req.params;
  const body = req.body || {};

  try {
    const sueldoBase = validarNumero(body.sueldo_base, { campo: 'El sueldo base' });
    const provPct = validarNumero(body.prov_pct, {
      campo: 'El porcentaje de provisiones',
      max: 100,
    });
    const horasMes = validarNumero(body.horas_mes, {
      campo: 'Las horas mensuales',
      min: 1,
      max: 744,
      entero: true,
    });

    const result = await pool.query(
      `UPDATE personal_cargos
       SET sueldo_base = $1,
           porcentaje_provisiones = $2,
           horas_mes = $3
       WHERE id = $4
       RETURNING ${SELECT_ROL};`,
      [sueldoBase, provPct, horasMes, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Rol no encontrado' });
    }

    return res.json({
      message: 'Rol actualizado exitosamente',
      data: result.rows[0],
    });
  } catch (error) {
    return responderError(res, error, 'updatePersonal');
  }
};

module.exports = {
  createPersonal,
  getPersonal,
  updatePersonal,
};
