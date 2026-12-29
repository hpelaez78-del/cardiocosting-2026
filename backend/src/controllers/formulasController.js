const { responderError } = require('../utils/httpErrors');
const { errorValidacion } = require('../utils/validators');
const {
  listarFormulas,
  validarFormula,
  actualizarFormula,
} = require('../services/formulaService');

const getFormulas = async (req, res) => {
  try {
    return res.json(await listarFormulas());
  } catch (error) {
    return responderError(res, error, 'getFormulas');
  }
};

const validarFormulaController = async (req, res) => {
  const { clave, expresion } = req.body || {};

  try {
    if (typeof clave !== 'string' || !clave.trim()) {
      throw errorValidacion('La fórmula es obligatoria.');
    }

    if (typeof expresion !== 'string' || !expresion.trim()) {
      throw errorValidacion('La expresión es obligatoria.');
    }

    const resultado = validarFormula(clave.trim(), expresion);
    return res.json({ valido: true, ...resultado });
  } catch (error) {
    return responderError(res, error, 'validarFormula');
  }
};

const updateFormula = async (req, res) => {
  const clave = req.params.clave;
  const { expresion } = req.body || {};

  try {
    if (typeof expresion !== 'string' || !expresion.trim()) {
      throw errorValidacion('La expresión es obligatoria.');
    }

    const formula = await actualizarFormula(clave, expresion, req.usuario.id);

    return res.json({
      message: 'Fórmula actualizada correctamente',
      data: formula,
    });
  } catch (error) {
    return responderError(res, error, 'updateFormula');
  }
};

module.exports = {
  getFormulas,
  validarFormulaController,
  updateFormula,
};
