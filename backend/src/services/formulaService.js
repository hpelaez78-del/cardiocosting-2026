const pool = require('../config/db');
const {
  obtenerDefinicion,
  obtenerDefiniciones,
  validarExpresion,
} = require('./formulaEngine');

const listarFormulas = async () => {
  const result = await pool.query(
    `SELECT clave, expresion, actualizado_por, updated_at
     FROM config_formulas;`
  );
  const mapa = new Map(result.rows.map((fila) => [fila.clave, fila]));

  return obtenerDefiniciones().map((definicion) => {
    const fila = mapa.get(definicion.clave);

    return {
      ...definicion,
      expresion: fila?.expresion?.trim() ? fila.expresion : definicion.expresionPorDefecto,
      actualizadoPor: fila?.actualizado_por ?? null,
      updatedAt: fila?.updated_at ?? null,
    };
  });
};

const obtenerFormulas = async () => {
  const result = await pool.query('SELECT clave, expresion FROM config_formulas;');
  const mapa = new Map(result.rows.map((fila) => [fila.clave, fila.expresion]));

  return Object.fromEntries(
    obtenerDefiniciones().map((definicion) => [
      definicion.clave,
      mapa.get(definicion.clave)?.trim() || definicion.expresionPorDefecto,
    ])
  );
};

const validarFormula = (clave, expresion) => {
  const definicion = obtenerDefinicion(clave);

  if (!definicion) {
    const error = new Error('Fórmula no encontrada.');
    error.status = 404;
    throw error;
  }

  const resultadoMuestra = validarExpresion(clave, expresion);
  return { resultadoMuestra };
};

const actualizarFormula = async (clave, expresion, usuarioId = null) => {
  const definicion = obtenerDefinicion(clave);

  if (!definicion) {
    const error = new Error('Fórmula no encontrada.');
    error.status = 404;
    throw error;
  }

  validarExpresion(clave, expresion);

  const result = await pool.query(
    `INSERT INTO config_formulas (clave, expresion, actualizado_por, updated_at)
     VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
     ON CONFLICT (clave)
     DO UPDATE SET
       expresion = EXCLUDED.expresion,
       actualizado_por = EXCLUDED.actualizado_por,
       updated_at = CURRENT_TIMESTAMP
     RETURNING clave, expresion, actualizado_por, updated_at;`,
    [clave, expresion.trim(), usuarioId]
  );

  const fila = result.rows[0];

  return {
    ...definicion,
    expresion: fila.expresion,
    expresionPorDefecto: definicion.expresion,
    actualizadoPor: fila.actualizado_por,
    updatedAt: fila.updated_at,
  };
};

module.exports = {
  listarFormulas,
  obtenerFormulas,
  validarFormula,
  actualizarFormula,
};
