/**
 * Motor de cálculos financieros para Cardiocosting.
 * Las fórmulas se cargan desde la configuración y tienen valores por defecto
 * en formulaEngine para que el sistema siga funcionando si falta alguna.
 */

const { evaluarFormulaSegura } = require('./formulaEngine');

const calcularCostoMinuto = (sueldoBase, provPct, horasMes, formulas = {}) => {
  const sueldo = Number(sueldoBase) || 0;
  const prov = Number(provPct) || 0;
  const horas = Number(horasMes) || 0;

  if (horas <= 0) {
    return 0;
  }

  return evaluarFormulaSegura(
    'costo_minuto',
    {
      sueldo_base: sueldo,
      provisiones_pct: prov,
      horas_mes: horas,
    },
    formulas
  );
};

const calcularCostoExamen = (examen, rolesMap, sede, formulas = {}) => {
  const minMedico = Number(examen.minutosMedico ?? examen.min_medico ?? examen.minutos_medico ?? 0) || 0;
  const minAsistencial = Number(examen.minutosAsistencial ?? examen.min_asis ?? examen.minutos_asistencial ?? 0) || 0;
  const costoMedico = Number(rolesMap.medico) || 0;
  const costoAsistencial = Number(rolesMap.asistencial) || 0;
  const costoPersonalExtra = Number(examen.costoPersonalExtra) || 0;
  const costoBaseMedico = examen.costoPersonalMedico !== undefined
    ? Number(examen.costoPersonalMedico) || 0
    : minMedico * costoMedico;
  const costoBaseAsistencial = examen.costoPersonalAsistencial !== undefined
    ? Number(examen.costoPersonalAsistencial) || 0
    : minAsistencial * costoAsistencial;
  const costoBasePersonal = costoBaseMedico + costoBaseAsistencial;
  const tienePersonalDirecto =
    examen.costoPersonalDirecto !== undefined && examen.costoPersonalDirecto !== null;
  const tienePersonalHonorarios =
    examen.costoPersonalHonorarios !== undefined && examen.costoPersonalHonorarios !== null;
  const extraDirecto = examen.costoPersonalExtraDirecto !== undefined && examen.costoPersonalExtraDirecto !== null
    ? Number(examen.costoPersonalExtraDirecto) || 0
    : costoPersonalExtra;
  const costoPersonalDirecto = tienePersonalDirecto
    ? Number(examen.costoPersonalDirecto) || 0
    : costoBasePersonal + costoPersonalExtra;
  const costoPersonalHonorarios = tienePersonalHonorarios
    ? Number(examen.costoPersonalHonorarios) || 0
    : 0;

  const costoPersonalTotal = evaluarFormulaSegura(
    'costo_personal',
    {
      minutos_medico: minMedico,
      minutos_asistencial: minAsistencial,
      costo_minuto_medico: costoMedico,
      costo_minuto_asistencial: costoAsistencial,
      costo_minutos_roles: costoPersonalExtra,
      costo_minutos_medico: costoBaseMedico,
      costo_minutos_asistencial: costoBaseAsistencial,
      costo_minutos_roles_directos: extraDirecto,
      costo_minutos_directos: costoPersonalDirecto,
      costo_honorarios_fijos: costoPersonalHonorarios,
    },
    formulas
  );

  const gastosFijosSede =
    Number(sede.arriendo ?? sede.arriendo_mensual ?? 0) +
    Number(sede.servicios ?? sede.servicios_publicos ?? 0) +
    Number(sede.admin ?? sede.nomina_admin ?? 0) +
    Number(sede.nomina_admin_personal ?? sede.nominaAdminPersonal ?? 0) +
    Number(sede.mtto ?? sede.mantenimiento_otros ?? 0) +
    Number(sede.otrosCostosFijos ?? sede.otros_costos_fijos ?? 0) +
    Number(sede.indirectos_personal ?? sede.indirectosPersonal ?? 0) +
    Number(sede.costos_globales ?? sede.costosGlobales ?? 0);

  const volumen = Number(sede.volumen ?? sede.volumen_mensual_esperado ?? 1) || 1;
  const costoFijoPorUnidad = volumen > 0
    ? evaluarFormulaSegura(
        'costo_fijo_unitario',
        {
          costos_fijos: gastosFijosSede,
          volumen,
        },
        formulas
      )
    : 0;

  let tieneDetalle = 0;
  let insumosDetalle = 0;
  let insumosDirectos = 0;
  const tieneCamposInsumo =
    examen.insumos_detalle !== undefined ||
    examen.insumos_directos !== undefined ||
    examen.tiene_detalle !== undefined;

  if (tieneCamposInsumo) {
    tieneDetalle = Number(examen.tiene_detalle) || 0;
    insumosDetalle = Number(examen.insumos_detalle) || 0;
    insumosDirectos = Number(examen.insumos_directos) || 0;
  } else if (examen.insumos !== undefined) {
    tieneDetalle = 1;
    insumosDetalle = Number(examen.insumos) || 0;
    insumosDirectos = Number(examen.costo_insumos_directos) || 0;
  } else {
    insumosDirectos = Number(examen.costo_insumos_directos) || 0;
  }

  const costoInsumos = evaluarFormulaSegura(
    'costo_insumos',
    {
      tiene_detalle: tieneDetalle,
      insumos_detalle: insumosDetalle,
      insumos_directos: insumosDirectos,
    },
    formulas
  );

  const costoDepreciacion = Number(examen.cips ?? examen.costo_depreciacion_equipos ?? 0);

  const costoTotal = evaluarFormulaSegura(
    'costo_total',
    {
      costo_personal: costoPersonalTotal,
      costo_insumos: costoInsumos,
      depreciacion: costoDepreciacion,
      costo_fijo_unitario: costoFijoPorUnidad,
    },
    formulas
  );

  const tarifa = Number(examen.tarifa_convenio ?? examen.tarifa_soat_referencia ?? 0) || 0;
  const utilidad = evaluarFormulaSegura(
    'utilidad',
    {
      tarifa,
      costo_total: costoTotal,
    },
    formulas
  );
  const margenPct = tarifa > 0
    ? evaluarFormulaSegura(
        'margen_pct',
        {
          utilidad,
          tarifa,
        },
        formulas
      )
    : null;

  return {
    costoPersonal: costoPersonalTotal,
    costoPersonalDirecto,
    costoPersonalHonorarios,
    costoPersonalMedico: costoBaseMedico,
    costoPersonalAsistencial: costoBaseAsistencial,
    costoPersonalRoles: costoPersonalExtra,
    costoPersonalExtra,
    costoDepreciacion: costoDepreciacion,
    costoInsumos,
    costoFijoProrrateado: costoFijoPorUnidad,
    costoTotal,
    utilidad,
    margenPct,
  };
};

/**
 * Reparte un número entero de unidades entre exámenes según sus pesos y
 * garantiza que la suma sea exactamente el total de la sede. Usa el método de
 * restos mayores: asigna la parte entera y reparte las unidades sobrantes entre
 * los mayores residuos.
 */
const distribuirVolumenSedeEntero = (examenes, volumenSede) => {
  const lista = Array.isArray(examenes) ? examenes : [];
  const total = Math.max(0, Math.round(Number(volumenSede) || 0));
  const pesos = lista.map((examen) =>
    Math.max(0, Number(examen.vol_mes ?? examen.volumen_mes_proyectado ?? 0) || 0)
  );
  const totalPesos = pesos.reduce((suma, peso) => suma + peso, 0);

  if (total === 0 || totalPesos <= 0) {
    return lista.map((examen) => ({ ...examen, vol_mes: 0 }));
  }

  const crudos = pesos.map((peso) => (peso / totalPesos) * total);
  const bases = crudos.map((valor) => Math.floor(valor));
  let restante = total - bases.reduce((suma, valor) => suma + valor, 0);

  const orden = crudos
    .map((valor, indice) => ({ indice, resto: valor - Math.floor(valor) }))
    .sort((a, b) => b.resto - a.resto || a.indice - b.indice);

  let posicion = 0;
  while (restante > 0 && orden.length > 0) {
    const objetivo = orden[posicion % orden.length];
    bases[objetivo.indice] += 1;
    restante -= 1;
    posicion += 1;
  }

  return lista.map((examen, indice) => ({ ...examen, vol_mes: bases[indice] }));
};

module.exports = {
  calcularCostoMinuto,
  calcularCostoExamen,
  distribuirVolumenSedeEntero,
};
