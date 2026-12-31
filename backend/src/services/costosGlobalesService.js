const pool = require('../config/db');
const { distribuirNominaPorVolumen } = require('./nominaAdminService');

const numero = (valor) => Number(valor) || 0;

const listarCostosGlobales = async (client = pool) => {
  const result = await client.query(`
    SELECT
      cg.id,
      cg.nombre,
      cg.rubro_id,
      rc.nombre AS rubro_nombre,
      cg.valor_mensual,
      cg.activo,
      cg.descripcion,
      cg.updated_at
    FROM costos_globales cg
    JOIN rubros_costos rc ON rc.id = cg.rubro_id
    ORDER BY cg.nombre ASC;
  `);

  return result.rows;
};

const obtenerTotalCostosGlobales = async (client = pool) => {
  const result = await client.query(`
    SELECT COALESCE(SUM(valor_mensual), 0) AS total
    FROM costos_globales
    WHERE activo = TRUE;
  `);

  return numero(result.rows[0]?.total);
};

/**
 * Distribuye los costos globales entre las sedes por volumen. Permite simular
 * un volumen distinto para una sede.
 */
const obtenerCostosGlobalesDistribuidos = async (
  client = pool,
  { sedeId = null, volumenSimulado = null } = {}
) => {
  const total = await obtenerTotalCostosGlobales(client);
  const sedesRes = await client.query(`
    SELECT
      id,
      GREATEST(COALESCE(volumen_mensual_esperado, 0), 0) AS volumen
    FROM sedes
    ORDER BY id ASC;
  `);

  const volumenes = sedesRes.rows.map((sede) => ({
    id: String(sede.id),
    volumen: numero(sede.volumen),
  }));

  if (sedeId !== null && volumenSimulado !== null && volumenSimulado !== undefined) {
    const indice = volumenes.findIndex((sede) => sede.id === String(sedeId));
    const volumen = Math.max(0, numero(volumenSimulado));
    if (indice >= 0) {
      volumenes[indice] = { ...volumenes[indice], volumen };
    } else {
      volumenes.push({ id: String(sedeId), volumen });
    }
  }

  return {
    total,
    volumenTotal: volumenes.reduce((suma, sede) => suma + sede.volumen, 0),
    porSede: distribuirNominaPorVolumen(total, volumenes),
  };
};

module.exports = {
  listarCostosGlobales,
  obtenerTotalCostosGlobales,
  obtenerCostosGlobalesDistribuidos,
};
