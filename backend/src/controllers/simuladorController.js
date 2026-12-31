const pool = require('../config/db');
const {
  calcularCostoMinuto,
  calcularCostoExamen,
  distribuirVolumenSedeEntero,
} = require('../services/costEngine');
const { resolverConvenio } = require('../services/convenioService');
const { obtenerMapaTarifas } = require('../services/tarifasService');
const {
  obtenerVolumenesExplicitos,
  construirPesosVolumen,
} = require('../services/volumenesService');
const {
  obtenerMapaMinutosRoles,
  obtenerMapaHonorarios,
  construirDetallePersonal,
} = require('../services/rolesExtraService');
const { obtenerFormulas } = require('../services/formulaService');
const { obtenerHorasMesDirectos } = require('../services/catalogosService');
const { obtenerNominaAdministrativaPorSede } = require('../services/nominaAdminService');
const { obtenerDepreciacionPorExamen } = require('../services/equiposService');
const { obtenerCostosPersonalDirecto } = require('../services/personalIndirectoService');
const { obtenerCostosGlobalesDistribuidos } = require('../services/costosGlobalesService');
const { responderError } = require('../utils/httpErrors');
const { validarNumero, errorValidacion } = require('../utils/validators');

const esObjeto = (valor) => valor !== null && typeof valor === 'object' && !Array.isArray(valor);

const ajustarNumero = (valor, base, campo) =>
  validarNumero(valor, {
    campo,
    opcional: true,
    defecto: base,
    min: 0,
    max: 1_000_000_000_000,
  });

const simularEscenario = async (req, res) => {
  const { sedeId, ajustesSede, ajustesRoles, ajustesExamenes, convenioId } = req.body || {};

  if (typeof sedeId !== 'string' || !sedeId.trim()) {
    return res.status(400).json({ error: 'La sede es obligatoria.' });
  }

  if (
    (ajustesSede !== undefined && !esObjeto(ajustesSede)) ||
    (ajustesRoles !== undefined && !esObjeto(ajustesRoles)) ||
    (ajustesExamenes !== undefined && !esObjeto(ajustesExamenes))
  ) {
    return res.status(400).json({ error: 'Los ajustes del escenario son inválidos.' });
  }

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
      [sedeId.trim()]
    );

    if (sedeRes.rows.length === 0) {
      return res.status(404).json({ error: 'Sede no encontrada' });
    }

    const sedeBase = sedeRes.rows[0];
    const formulas = await obtenerFormulas();
    const horasDirectos = await obtenerHorasMesDirectos();
    const ajustesSedeValidos = ajustesSede || {};
    const sedeSimulada = {
      ...sedeBase,
      arriendo: ajustarNumero(ajustesSedeValidos.arriendo, Number(sedeBase.arriendo), 'Arriendo simulado'),
      servicios: ajustarNumero(ajustesSedeValidos.servicios, Number(sedeBase.servicios), 'Servicios simulados'),
      admin: ajustarNumero(ajustesSedeValidos.admin, Number(sedeBase.admin), 'Nómina administrativa simulada'),
      mtto: ajustarNumero(ajustesSedeValidos.mtto, Number(sedeBase.mtto), 'Mantenimiento simulado'),
    };

    const volumenSimulado = ajustarNumero(
      ajustesSedeValidos.volumen,
      Number(sedeBase.volumen),
      'Volumen simulado de la sede'
    );

    if (volumenSimulado <= 0) {
      throw errorValidacion('El volumen simulado de la sede debe ser mayor que cero.');
    }

    sedeSimulada.volumen = volumenSimulado;

    const convenio = await resolverConvenio(convenioId);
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
      const ajuste = (ajustesRoles && ajustesRoles[claveRol]) || {};

      const sueldo = ajustarNumero(ajuste.sueldo_base, Number(rol.sueldo_base), `${claveRol}: sueldo simulado`);
      const prov = ajustarNumero(ajuste.prov_pct, Number(rol.prov_pct), `${claveRol}: provisiones simuladas`);

      if (prov > 100) {
        throw errorValidacion(`${claveRol}: el porcentaje de provisiones no puede superar 100.`);
      }

      rolesMap[claveRol] = rol.metodo_costo === 'minutos'
        ? calcularCostoMinuto(sueldo, prov, horasDirectos, formulas)
        : 0;
      rolesInfo[claveRol] = {
        cargo: rol.cargo || rol.nombre || rol.id,
        categoria_id: rol.categoria_id,
        categoria_nombre: rol.categoria_nombre,
        metodo_costo: rol.metodo_costo,
        sede_id: rol.sede_id,
      };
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

    const explicitos = await obtenerVolumenesExplicitos(pool, sedeBase.id);
    const examenesConPesos = construirPesosVolumen(examenesRes.rows, explicitos);
    const [
      minutosRolesMap,
      honorariosMap,
      depreciacionMap,
      costosDirectos,
      costosGlobales,
    ] = await Promise.all([
      obtenerMapaMinutosRoles(pool, String(sedeBase.id)),
      obtenerMapaHonorarios(pool, String(sedeBase.id)),
      obtenerDepreciacionPorExamen(pool),
      obtenerCostosPersonalDirecto(pool),
      obtenerCostosGlobalesDistribuidos(pool, {
        sedeId: String(sedeBase.id),
        volumenSimulado: sedeSimulada.volumen,
      }),
    ]);

    sedeSimulada.indirectos_personal =
      costosDirectos.porSede.get(String(sedeBase.id))?.indirecto || 0;
    sedeSimulada.costos_globales =
      costosGlobales.porSede.get(String(sedeBase.id)) || 0;

    const examenesConVolumen = distribuirVolumenSedeEntero(
      examenesConPesos,
      sedeSimulada.volumen
    ).map((examen) => ({
      ...examen,
      cips: Number(depreciacionMap[String(examen.id)]) || 0,
    }));

    const totalVolumen = examenesConVolumen.reduce(
      (suma, examen) => suma + (Number(examen.vol_mes) || 0),
      0
    );

    sedeSimulada.volumen = totalVolumen > 0 ? totalVolumen : volumenSimulado;

    const nomina = await obtenerNominaAdministrativaPorSede(pool, {
      sedeId: sedeBase.id,
      volumenSimulado: sedeSimulada.volumen,
    });
    const nominaSede = nomina.porSede.get(String(sedeBase.id)) || {
      asignada: 0,
      distribuida: 0,
      total: 0,
    };
    sedeSimulada.nomina_admin_personal = nominaSede.total;

    const resultados = examenesConVolumen.map((examen) => {
      const ajusteExamen = (ajustesExamenes && ajustesExamenes[examen.id]) || {};

      const examenAjustado = {
        ...examen,
        insumos: ajustarNumero(ajusteExamen.insumos, Number(examen.insumos), `${examen.id}: insumos`),
        cips: ajustarNumero(ajusteExamen.cips, Number(examen.cips), `${examen.id}: depreciación`),
        vol_mes: ajustarNumero(ajusteExamen.vol_mes, Number(examen.vol_mes), `${examen.id}: volumen`),
        tarifa_convenio: ajustarNumero(
          ajusteExamen.tarifa_convenio,
          Number(tarifaConvenioMap[String(examen.id)] ?? 0),
          `${examen.id}: tarifa`
        ),
      };

      const detalle = construirDetallePersonal({
        rolesMap,
        rolesInfo,
        minutosRoles: minutosRolesMap.get(String(examen.id)),
        honorariosFijos: honorariosMap.get(String(examen.id)),
      });

      const calculo = calcularCostoExamen(
        { ...examenAjustado, ...detalle },
        rolesMap,
        sedeSimulada,
        formulas
      );

      return {
        ...examenAjustado,
        examenId: examen.id,
        nombre: examen.nombre || `Examen #${examen.id}`,
        tarifaConvenio: examenAjustado.tarifa_convenio,
        ...calculo,
        detallePersonal: detalle.detallePersonal,
      };
    });

    return res.json({
      mensaje: 'Proyección simulada con éxito',
      sedeId: sedeBase.id,
      convenioId: convenio?.id ?? null,
      convenioNombre: convenio?.nombre_eps ?? null,
      volumenTotal: sedeSimulada.volumen,
      resultados,
    });
  } catch (error) {
    return responderError(res, error, 'simularEscenario');
  }
};

module.exports = { simularEscenario };
