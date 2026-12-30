const pool = require('../config/db');
const { responderError } = require('../utils/httpErrors');
const { validarTexto, validarNumero, validarTipoVinculacion } = require('../utils/validators');
const { obtenerFormulas } = require('../services/formulaService');
const { calcularCostoMinuto } = require('../services/costEngine');

const SELECT_ROL = `
  id,
  cargo AS nombre,
  cargo,
  sueldo_base,
  porcentaje_provisiones AS prov_pct,
  horas_mes,
  tipo_vinculacion
`;

const agregarCostos = (roles, formulas) =>
  roles.map((rol) => {
    if (String(rol.tipo_vinculacion || '').toLowerCase() === 'honorarios') {
      return {
        ...rol,
        costo_minuto: null,
        costo_hora: null,
      };
    }

    const costoMinuto = calcularCostoMinuto(
      Number(rol.sueldo_base) || 0,
      Number(rol.prov_pct) || 0,
      Number(rol.horas_mes) || 0,
      formulas
    );

    return {
      ...rol,
      costo_minuto: costoMinuto,
      costo_hora: costoMinuto * 60,
    };
  });

const createPersonal = async (req, res) => {
  const body = req.body || {};

  try {
    const id = validarTexto(body.id, { campo: 'El ID del rol', max: 50 });
    const cargo = validarTexto(body.cargo, { campo: 'El nombre del cargo', max: 100 });
    const tipoVinculacion = validarTipoVinculacion(body.tipo_vinculacion ?? 'directo', {
      campo: 'El tipo de vinculación',
    });
    const sueldoBase = validarNumero(body.sueldo_base, {
      campo: 'El sueldo base',
      opcional: true,
      defecto: 0,
    });
    const provPct = validarNumero(body.prov_pct, {
      campo: 'El porcentaje de provisiones',
      opcional: true,
      defecto: tipoVinculacion === 'honorarios' ? 0 : 52,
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
         id, cargo, sueldo_base, porcentaje_provisiones, horas_mes, tipo_vinculacion
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING ${SELECT_ROL};`,
      [id, cargo, sueldoBase, provPct, horasMes, tipoVinculacion]
    );

    const formulas = await obtenerFormulas();
    const rol = agregarCostos(result.rows, formulas)[0];

    return res.status(201).json({
      message: 'Rol creado correctamente',
      data: rol,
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
    const formulas = await obtenerFormulas();

    return res.json(agregarCostos(result.rows, formulas));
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
    const tipoVinculacion = body.tipo_vinculacion === undefined
      ? null
      : validarTipoVinculacion(body.tipo_vinculacion, {
          campo: 'El tipo de vinculación',
        });

    const result = await pool.query(
      `UPDATE personal_cargos
       SET sueldo_base = $1,
           porcentaje_provisiones = $2,
           horas_mes = $3,
           tipo_vinculacion = COALESCE($4, tipo_vinculacion)
       WHERE id = $5
       RETURNING ${SELECT_ROL};`,
      [sueldoBase, provPct, horasMes, tipoVinculacion, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Rol no encontrado' });
    }

    const formulas = await obtenerFormulas();
    const rol = agregarCostos(result.rows, formulas)[0];

    return res.json({
      message: 'Rol actualizado exitosamente',
      data: rol,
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
