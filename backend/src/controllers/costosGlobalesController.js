const pool = require('../config/db');
const { responderError } = require('../utils/httpErrors');
const {
  errorValidacion,
  validarIdNumerico,
  validarNumero,
  validarTexto,
  validarTextoOpcional,
} = require('../utils/validators');
const {
  listarCostosGlobales,
  obtenerCostosGlobalesDistribuidos,
} = require('../services/costosGlobalesService');
const { obtenerNominaAdministrativaPorSede } = require('../services/nominaAdminService');

const leerActivo = (valor) => {
  if (valor === undefined || valor === null) return true;
  if (typeof valor === 'boolean') return valor;
  return !['false', '0', 'no'].includes(String(valor).trim().toLowerCase());
};

const leerCostoGlobal = async (body) => {
  const nombre = validarTexto(body.nombre, {
    campo: 'El nombre del costo global',
    max: 120,
  });
  const rubroId = validarTexto(body.rubro_id, {
    campo: 'El rubro del costo global',
    max: 50,
  });
  const valorMensual = validarNumero(body.valor_mensual, {
    campo: 'El valor mensual',
  });
  const activo = leerActivo(body.activo);
  const descripcion = validarTextoOpcional(body.descripcion, {
    campo: 'La descripción',
    max: 500,
  });

  const rubro = await pool.query(
    'SELECT id, activo FROM rubros_costos WHERE id = $1;',
    [rubroId]
  );

  if (rubro.rows.length === 0) {
    throw errorValidacion('El rubro indicado no existe.');
  }
  if (!rubro.rows[0].activo) {
    throw errorValidacion('El rubro indicado está inactivo.');
  }

  return { nombre, rubroId, valorMensual, activo, descripcion };
};

const getCostosGlobales = async (req, res) => {
  try {
    const [costos, distribucionGlobal, nomina, sedesRes] = await Promise.all([
      listarCostosGlobales(),
      obtenerCostosGlobalesDistribuidos(),
      obtenerNominaAdministrativaPorSede(pool),
      pool.query(`
        SELECT
          id,
          nombre,
          GREATEST(COALESCE(volumen_mensual_esperado, 0), 0) AS volumen
        FROM sedes
        ORDER BY id ASC;
      `),
    ]);

    const totalNominaAdministrativaGlobal = Number(nomina.totalDistribuida) || 0;
    const totalCostosGlobales = Number(distribucionGlobal.total) || 0;
    const totalGlobal = totalNominaAdministrativaGlobal + totalCostosGlobales;
    const sedes = sedesRes.rows.map((sede) => ({
      id: String(sede.id),
      nombre: sede.nombre,
      volumen: Number(sede.volumen) || 0,
    }));

    return res.json({
      costos,
      totalMensual: costos
        .filter((costo) => costo.activo)
        .reduce((suma, costo) => suma + (Number(costo.valor_mensual) || 0), 0),
      totalNominaAdministrativaGlobal,
      totalNominaAdministrativaAsignada: Number(nomina.totalAsignada) || 0,
      totalNominaAdministrativa:
        totalNominaAdministrativaGlobal + (Number(nomina.totalAsignada) || 0),
      totalCostosGlobales,
      totalGlobal,
      distribucion: sedes.map((sede) => {
        const nominaSede = nomina.porSede.get(sede.id) || {};
        const costoGlobalSede = distribucionGlobal.porSede.get(sede.id) || 0;
        return {
          id: sede.id,
          nombre: sede.nombre,
          volumen: sede.volumen,
          nominaAdministrativaGlobal: Number(nominaSede.distribuida) || 0,
          costosGlobales: Number(costoGlobalSede) || 0,
          totalGlobal:
            (Number(nominaSede.distribuida) || 0) + (Number(costoGlobalSede) || 0),
        };
      }),
    });
  } catch (error) {
    return responderError(res, error, 'getCostosGlobales');
  }
};

const createCostoGlobal = async (req, res) => {
  try {
    const datos = await leerCostoGlobal(req.body || {});
    const result = await pool.query(
      `INSERT INTO costos_globales
         (nombre, rubro_id, valor_mensual, activo, descripcion)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id;`,
      [
        datos.nombre,
        datos.rubroId,
        datos.valorMensual,
        datos.activo,
        datos.descripcion,
      ]
    );

    return res.status(201).json({
      message: 'Costo global creado correctamente',
      data: { id: result.rows[0].id },
    });
  } catch (error) {
    return responderError(res, error, 'createCostoGlobal');
  }
};

const updateCostoGlobal = async (req, res) => {
  try {
    const id = validarIdNumerico(req.params.id, 'El ID del costo global');
    const datos = await leerCostoGlobal(req.body || {});
    const result = await pool.query(
      `UPDATE costos_globales
       SET nombre = $1,
           rubro_id = $2,
           valor_mensual = $3,
           activo = $4,
           descripcion = $5,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $6
       RETURNING id;`,
      [
        datos.nombre,
        datos.rubroId,
        datos.valorMensual,
        datos.activo,
        datos.descripcion,
        id,
      ]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Costo global no encontrado' });
    }

    return res.json({
      message: 'Costo global actualizado correctamente',
      data: { id },
    });
  } catch (error) {
    return responderError(res, error, 'updateCostoGlobal');
  }
};

const deleteCostoGlobal = async (req, res) => {
  try {
    const id = validarIdNumerico(req.params.id, 'El ID del costo global');
    const result = await pool.query(
      'DELETE FROM costos_globales WHERE id = $1 RETURNING id;',
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Costo global no encontrado' });
    }

    return res.json({
      message: 'Costo global eliminado correctamente',
      data: { id },
    });
  } catch (error) {
    return responderError(res, error, 'deleteCostoGlobal');
  }
};

module.exports = {
  getCostosGlobales,
  createCostoGlobal,
  updateCostoGlobal,
  deleteCostoGlobal,
};
