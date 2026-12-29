/**
 * Motor de cálculos financieros para Cardiocosting.
 */

const calcularCostoMinuto = (sueldoBase, provPct, horasMes) => {
  const sueldo = Number(sueldoBase) || 0;
  const prov = Number(provPct) || 0;
  const horas = Number(horasMes) || 0;

  if (horas <= 0) {
    return 0;
  }

  const sueldoTotal = sueldo * (1 + prov / 100);
  const costoHora = sueldoTotal / horas;
  return costoHora / 60;
};

const calcularCostoExamen = (examen, rolesMap, sede) => {
  const minMedico = Number(examen.min_medico ?? examen.minutos_medico ?? 0) || 0;
  const minAsistencial = Number(examen.min_asis ?? examen.minutos_asistencial ?? 0) || 0;
  const costoMedico = minMedico * (Number(rolesMap.medico) || 0);
  const costoAsistencial = minAsistencial * (Number(rolesMap.asistencial) || 0);
  const costoPersonalExtra = Number(examen.costoPersonalExtra) || 0;
  const costoPersonalTotal = costoMedico + costoAsistencial + costoPersonalExtra;

  const gastosFijosSede =
    Number(sede.arriendo ?? sede.arriendo_mensual ?? 0) +
    Number(sede.servicios ?? sede.servicios_publicos ?? 0) +
    Number(sede.admin ?? sede.nomina_admin ?? 0) +
    Number(sede.mtto ?? sede.mantenimiento_otros ?? 0) +
    Number(sede.otrosCostosFijos ?? sede.otros_costos_fijos ?? 0);

  const volumen = Number(sede.volumen ?? sede.volumen_mensual_esperado ?? 1) || 1;
  const costoFijoPorUnidad = volumen > 0 ? gastosFijosSede / volumen : 0;

  const costoInsumos = Number(examen.insumos ?? examen.costo_insumos_directos ?? 0);
  const costoDepreciacion = Number(examen.cips ?? examen.costo_depreciacion_equipos ?? 0);

  const costoDirectoTotal =
    costoPersonalTotal +
    costoInsumos +
    costoDepreciacion +
    costoFijoPorUnidad;

  const tarifa = Number(examen.tarifa_convenio ?? examen.tarifa_soat_referencia ?? 0) || 0;
  const utilidad = tarifa - costoDirectoTotal;
  const margenPct = tarifa > 0 ? (utilidad / tarifa) * 100 : null;

  return {
    costoPersonal: costoPersonalTotal,
    costoPersonalExtra,
    costoInsumos,
    costoFijoProrrateado: costoFijoPorUnidad,
    costoTotal: costoDirectoTotal,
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
