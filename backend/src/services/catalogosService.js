const pool = require('../config/db');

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
  return Object.fromEntries(filas.map((fila) => [fila.clave, fila.valor]));
};

const parametroRequerido = (mapa, clave, descripcion) => {
  if (!(clave in mapa)) {
    const error = new Error(`Falta configurar el parámetro ${clave} en Configuración → Parámetros.`);
    error.status = 500;
    throw error;
  }
  return mapa[clave];
};

const obtenerHorasMesDirectos = async (client = pool) => {
  const mapa = await obtenerMapaParametros(client);
  const valor = Number(parametroRequerido(mapa, 'horas_mes_directos'));

  if (!Number.isFinite(valor) || valor <= 0) {
    const error = new Error('El parámetro horas_mes_directos no tiene un valor válido.');
    error.status = 500;
    throw error;
  }

  return valor;
};

const obtenerProvisionesPctDefault = async (client = pool) => {
  const mapa = await obtenerMapaParametros(client);
  const valor = Number(parametroRequerido(mapa, 'provisiones_pct_default'));

  if (!Number.isFinite(valor) || valor < 0 || valor > 100) {
    const error = new Error('El parámetro provisiones_pct_default no tiene un valor válido.');
    error.status = 500;
    throw error;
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
  obtenerParametros,
  obtenerMapaParametros,
  obtenerHorasMesDirectos,
  obtenerProvisionesPctDefault,
  obtenerCategoriasPersonal,
  obtenerRubrosCostos,
  obtenerCategoriaPersonal,
  obtenerRubroCosto,
};
