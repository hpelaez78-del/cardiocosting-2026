const pool = require('../config/db');
const {
  calcularCostoMinuto,
  calcularCostoExamen,
} = require('../services/costEngine');
const { resolverConvenio } = require('../services/convenioService');
const { obtenerMapaTarifas } = require('../services/tarifasService');
const {
  obtenerVolumenesExplicitos,
  aplicarVolumenesSede,
} = require('../services/volumenesService');
const {
  obtenerMapaMinutosRoles,
  obtenerMapaHonorarios,
  construirDetallePersonal,
} = require('../services/rolesExtraService');
const { obtenerFormulas } = require('../services/formulaService');
const { obtenerHorasMesDirectos, obtenerRubrosCostos } = require('../services/catalogosService');
const { construirCostosFijosPorRubro } = require('../services/costosFijosService');
const { obtenerNominaAdministrativaPorSede } = require('../services/nominaAdminService');
const { obtenerDepreciacionPorExamen } = require('../services/equiposService');
const { obtenerCostosPersonalDirecto } = require('../services/personalIndirectoService');
const { obtenerCostosGlobalesDistribuidos } = require('../services/costosGlobalesService');
const { responderError } = require('../utils/httpErrors');

const evaluarSede = async (req, res) => {
  const { sedeId } = req.params;
  const convenioParam = req.query.convenioId ?? req.query.convenio ?? null;

  try {
    const sedeRes = await pool.query(
      `SELECT
         id,
         nombre,
         arriendo_mensual AS arriendo,
         servicios_publicos AS servicios,
         nomina_admin AS admin,
         mantenimiento_otros AS mtto,
         COALESCE((
           SELECT SUM(ca.valor_mensual)
           FROM sedes_costos_adicionales ca
           WHERE ca.sede_id = sedes.id
         ), 0) AS otros_costos_fijos,
         COALESCE((
           SELECT SUM(p.sueldo_base * (1 + COALESCE(p.porcentaje_provisiones, 0) / 100))
           FROM personal_cargos p
           JOIN categorias_personal c ON c.id = p.categoria_id
           WHERE p.sede_id = sedes.id
             AND c.metodo_costo = 'nomina_sede'
         ), 0) AS nomina_admin_personal,
         volumen_mensual_esperado AS volumen
       FROM sedes
       WHERE id = $1;`,
      [sedeId]
    );

    if (sedeRes.rows.length === 0) {
      return res.status(404).json({ error: 'Sede no encontrada' });
    }

    const sede = sedeRes.rows[0];
    const nomina = await obtenerNominaAdministrativaPorSede(pool);
    const nominaSede = nomina.porSede.get(String(sede.id)) || {
      asignada: 0,
      distribuida: 0,
      total: 0,
    };
    sede.nomina_admin_personal = nominaSede.total;
    sede.nomina_admin_asignada = nominaSede.asignada;
    sede.nomina_admin_distribuida = nominaSede.distribuida;
    const formulas = await obtenerFormulas();
    const horasDirectos = await obtenerHorasMesDirectos();
    const convenio = await resolverConvenio(convenioParam);
    const tarifaConvenioMap = await obtenerMapaTarifas(pool, convenio?.id ?? null);

    const rolesRes = await pool.query(`
      SELECT
        p.id,
        p.cargo AS nombre,
        p.sueldo_base,
        p.porcentaje_provisiones AS prov_pct,
        p.horas_mes,
        p.categoria_id,
        c.nombre AS categoria_nombre,
        c.metodo_costo,
        p.sede_id
      FROM personal_cargos p
      JOIN categorias_personal c ON c.id = p.categoria_id;
    `);

    const rolesMap = {};
    const rolesInfo = {};
    rolesRes.rows.forEach((rol) => {
      const claveRol = String(rol.id || rol.nombre || '').toLowerCase();
      rolesMap[claveRol] = rol.metodo_costo === 'minutos'
        ? calcularCostoMinuto(
            Number(rol.sueldo_base) || 0,
            Number(rol.prov_pct) || 0,
            horasDirectos,
            formulas
          )
        : 0;
      rolesInfo[claveRol] = {
        cargo: rol.cargo || rol.nombre || rol.id,
        categoria_id: rol.categoria_id,
        categoria_nombre: rol.categoria_nombre,
        metodo_costo: rol.metodo_costo,
        sede_id: rol.sede_id,
      };
    });

    const [
      minutosRolesMap,
      honorariosMap,
      depreciacionMap,
      costosDirectos,
      costosGlobales,
    ] = await Promise.all([
      obtenerMapaMinutosRoles(pool, String(sede.id)),
      obtenerMapaHonorarios(pool, String(sede.id)),
      obtenerDepreciacionPorExamen(pool),
      obtenerCostosPersonalDirecto(pool),
      obtenerCostosGlobalesDistribuidos(pool),
    ]);

    const indirectoSede =
      costosDirectos.porSede.get(String(sede.id))?.indirecto || 0;
    const costosGlobalesSede =
      costosGlobales.porSede.get(String(sede.id)) || 0;

    sede.indirectos_personal = indirectoSede;
    sede.costos_globales = costosGlobalesSede;
    const adicionalesRes = await pool.query(
      `SELECT rubro_id, valor_mensual
       FROM sedes_costos_adicionales
       WHERE sede_id = $1;`,
      [sede.id]
    );
    const rubros = await obtenerRubrosCostos();
    const costosFijosPorRubro = construirCostosFijosPorRubro({
      sede,
      adicionales: adicionalesRes.rows,
      rubros,
    });

    const examenesRes = await pool.query(`
      SELECT
        e.id,
        e.codigo_cups,
        e.nombre,
        i.costo_insumos_detalle AS insumos_detalle,
        0::numeric AS insumos_directos,
        CASE WHEN i.examen_id IS NULL THEN 0 ELSE 1 END AS tiene_detalle,
        COALESCE(i.costo_insumos_detalle, 0) AS insumos,
        0::numeric AS tarifa_convenio,
        COALESCE((
          SELECT SUM(v.volumen_mes)
          FROM volumenes_sede_examen v
          WHERE v.examen_id = e.id
        ), 0) AS vol_mes
      FROM examenes e
      LEFT JOIN (
        SELECT examen_id, SUM(cantidad * valor_unitario) AS costo_insumos_detalle
        FROM insumos_detalle
        GROUP BY examen_id
      ) i ON i.examen_id = e.id
      ORDER BY e.id ASC;
    `);

    // Si la sede tiene volúmenes explícitos por examen se usan; si no, se
    // reparte su volumen mensual según el mix global de exámenes.
    const explicitos = await obtenerVolumenesExplicitos(pool, sede.id);
    const { filas: examenes, total } = aplicarVolumenesSede(
      examenesRes.rows,
      explicitos,
      Number(sede.volumen) || 0
    );

    const volumenEfectivo = total > 0 ? total : Number(sede.volumen) || 1;
    sede.volumen = volumenEfectivo;

    const evaluacion = examenes.map((examen) => {
      const tarifaConvenio = Number(tarifaConvenioMap[String(examen.id)] ?? 0) || 0;

      const detalle = construirDetallePersonal({
        rolesMap,
        rolesInfo,
        minutosRoles: minutosRolesMap.get(String(examen.id)),
        honorariosFijos: honorariosMap.get(String(examen.id)),
      });

      const calculo = calcularCostoExamen(
        {
          ...examen,
          ...detalle,
          cips: Number(depreciacionMap[String(examen.id)]) || 0,
          tarifa_convenio: tarifaConvenio,
        },
        rolesMap,
        sede,
        formulas
      );

      return {
        ...examen,
        examenId: examen.id,
        nombre: examen.nombre || `Examen #${examen.id}`,
        tarifaConvenio,
        tarifa_convenio: tarifaConvenio,
        ...calculo,
        detallePersonal: detalle.detallePersonal,
      };
    });

    return res.json({
      sedeId: sede.id,
      nombreSede: sede.nombre || `Sede #${sede.id}`,
      convenioId: convenio?.id ?? null,
      convenioNombre: convenio?.nombre_eps ?? null,
      volumenTotal: volumenEfectivo,
      nominaAdminPersonal: Number(sede.nomina_admin_personal) || 0,
      nominaAdminAsignada: Number(nominaSede.asignada) || 0,
      nominaAdminDistribuida: Number(nominaSede.distribuida) || 0,
      costosIndirectosPersonal: indirectoSede,
      costosGlobalesDistribuidos: costosGlobalesSede,
      advertenciasPersonal: costosDirectos.advertencias,
      costosFijosPorRubro,
      costosMinuto: {
        medico: rolesMap.medico ?? 0,
        asistencial: rolesMap.asistencial ?? 0,
      },
      evaluacion,
    });
  } catch (error) {
    return responderError(res, error, 'evaluarSede');
  }
};

module.exports = { evaluarSede };
