const pool = require('../config/db');

const VALORES_PARAMETROS_POR_DEFECTO = {
  horas_mes_directos: '182',
};

const obtenerParametros = async (client = pool) => {
  const result = await client.query(
    `SELECT clave, valor, descripcion, actualizado_por, updated_at
     FROM config_parametros
     ORDER BY clave ASC;`
  );

  return result.rows;
};

const obtenerMapaParametros = async (client = pool) => {
  const filas = await obtenerParametros(client);
  return {
    ...VALORES_PARAMETROS_POR_DEFECTO,
    ...Object.fromEntries(filas.map((fila) => [fila.clave, fila.valor])),
  };
};

const obtenerHorasMesDirectos = async (client = pool) => {
  const mapa = await obtenerMapaParametros(client);
  const valor = Number(mapa.horas_mes_directos);

  if (!Number.isFinite(valor) || valor <= 0) {
    return 182;
  }

  return valor;
};

const obtenerCategoriasPersonal = async (
  { soloActivas = false, client = pool } = {}
) => {
  const result = await client.query(
    `SELECT id, nombre, metodo_costo, activo, es_sistema, orden
     FROM categorias_personal
     ${soloActivas ? 'WHERE activo = TRUE' : ''}
     ORDER BY orden ASC, nombre ASC;`
  );

  return result.rows;
};

const obtenerRubrosCostos = async (
  { soloActivos = false, client = pool } = {}
) => {
  const result = await client.query(
    `SELECT id, nombre, grupo, activo, es_sistema, orden
     FROM rubros_costos
     ${soloActivos ? 'WHERE activo = TRUE' : ''}
     ORDER BY grupo ASC, orden ASC, nombre ASC;`
  );

  return result.rows;
};

const obtenerCategoriaPersonal = async (id, client = pool) => {
  const result = await client.query(
    `SELECT id, nombre, metodo_costo, activo, es_sistema, orden
     FROM categorias_personal
     WHERE id = $1;`,
    [id]
  );

  return result.rows[0] || null;
};

const obtenerRubroCosto = async (id, client = pool) => {
  const result = await client.query(
    `SELECT id, nombre, grupo, activo, es_sistema, orden
     FROM rubros_costos
     WHERE id = $1;`,
    [id]
  );

  return result.rows[0] || null;
};

module.exports = {
  VALORES_PARAMETROS_POR_DEFECTO,
  obtenerParametros,
  obtenerMapaParametros,
  obtenerHorasMesDirectos,
  obtenerCategoriasPersonal,
  obtenerRubrosCostos,
  obtenerCategoriaPersonal,
  obtenerRubroCosto,
};
