const numero = (valor) => Number(valor) || 0;

/**
 * Reparte un monto entre sedes proporcionalmente a su volumen, trabajando en
 * centavos para que la suma de las partes sea exactamente el total.
 * Si no hay volumen total, todas las sedes reciben 0.
 */
const distribuirNominaPorVolumen = (totalNomina, sedes = []) => {
  const total = Math.max(0, numero(totalNomina));
  const lista = (Array.isArray(sedes) ? sedes : []).map((sede) => ({
    id: String(sede.id),
    volumen: Math.max(0, numero(sede.volumen)),
  }));
  const resultado = new Map(lista.map((sede) => [sede.id, 0]));
  const totalVolumen = lista.reduce((suma, sede) => suma + sede.volumen, 0);

  if (total <= 0 || totalVolumen <= 0) {
    return resultado;
  }

  const totalCentavos = Math.round(total * 100);
  const exactos = lista.map((sede) => (totalCentavos * sede.volumen) / totalVolumen);
  const centavos = exactos.map((valor) => Math.floor(valor));
  let sobrante = totalCentavos - centavos.reduce((suma, valor) => suma + valor, 0);

  // Método de restos mayores: los centavos sobrantes se asignan a las sedes
  // con mayor fracción, garantizando que la suma sea el total exacto.
  const orden = exactos
    .map((valor, indice) => ({ indice, resto: valor - Math.floor(valor) }))
    .sort((a, b) => b.resto - a.resto || a.indice - b.indice);

  let posicion = 0;
  while (sobrante > 0 && orden.length > 0) {
    centavos[orden[posicion % orden.length].indice] += 1;
    sobrante -= 1;
    posicion += 1;
  }

  lista.forEach((sede, indice) => {
    resultado.set(sede.id, centavos[indice] / 100);
  });

  return resultado;
};

/**
 * Calcula la nómina administrativa por sede:
 *   - Nómina asignada: roles con método "nomina_sede" (compatibilidad).
 *   - Nómina distribuida: pool de roles "nomina_distribuida" repartido por
 *     volumen entre todas las sedes.
 * Para simular un cambio de volumen de una sede se pasa sedeId y
 * volumenSimulado; el resto de sedes conserva su volumen actual.
 */
const obtenerNominaAdministrativaPorSede = async (
  client,
  { sedeId = null, volumenSimulado = null } = {}
) => {
  const poolRes = await client.query(`
    SELECT COALESCE(
      SUM(p.sueldo_base * (1 + COALESCE(p.porcentaje_provisiones, 0) / 100)),
      0
    ) AS total
    FROM personal_cargos p
    JOIN categorias_personal c ON c.id = p.categoria_id
    WHERE c.metodo_costo = 'nomina_distribuida';
  `);

  const volumenesRes = await client.query(`
    SELECT id, GREATEST(COALESCE(volumen_mensual_esperado, 0), 0) AS volumen
    FROM sedes
    ORDER BY id ASC;
  `);

  const volumenes = volumenesRes.rows.map((sede) => ({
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

  const asignadasRes = await client.query(`
    SELECT p.sede_id, COALESCE(
      SUM(p.sueldo_base * (1 + COALESCE(p.porcentaje_provisiones, 0) / 100)),
      0
    ) AS asignada
    FROM personal_cargos p
    JOIN categorias_personal c ON c.id = p.categoria_id
    WHERE c.metodo_costo = 'nomina_sede'
      AND p.sede_id IS NOT NULL
    GROUP BY p.sede_id;
  `);

  const asignadas = new Map(
    asignadasRes.rows.map((fila) => [String(fila.sede_id), numero(fila.asignada)])
  );
  const totalDistribuida = numero(poolRes.rows[0]?.total);
  const distribucion = distribuirNominaPorVolumen(totalDistribuida, volumenes);
  const porSede = new Map();

  for (const sede of volumenes) {
    const asignada = asignadas.get(sede.id) || 0;
    const distribuida = distribucion.get(sede.id) || 0;
    porSede.set(sede.id, {
      asignada,
      distribuida,
      total: asignada + distribuida,
    });
  }

  return {
    totalDistribuida,
    volumenTotal: volumenes.reduce((suma, sede) => suma + sede.volumen, 0),
    porSede,
  };
};

/**
 * Devuelve el detalle de la nómina administrativa de una sede:
 *   - Roles globales con método "nomina_distribuida", su costo mensual, su
 *     participación en el pool y el valor que le corresponde a la sede.
 *   - Roles con método "nomina_sede" asignados directamente (compatibilidad).
 *   - Costos adicionales clasificados en el rubro "Nómina administrativa".
 */
const obtenerDetalleNominaAdministrativaSede = async (client, sedeId) => {
  const sedeRes = await client.query(
    `SELECT
       id,
       nombre,
       COALESCE(nomina_admin, 0)::numeric AS base_admin,
       GREATEST(COALESCE(volumen_mensual_esperado, 0), 0)::numeric AS volumen
     FROM sedes
     WHERE id = $1;`,
    [sedeId]
  );

  if (sedeRes.rows.length === 0) {
    return null;
  }

  const sede = sedeRes.rows[0];
  const volumenesRes = await client.query(`
    SELECT id, GREATEST(COALESCE(volumen_mensual_esperado, 0), 0)::numeric AS volumen
    FROM sedes
    ORDER BY id ASC;
  `);
  const volumenes = volumenesRes.rows.map((fila) => ({
    id: String(fila.id),
    volumen: numero(fila.volumen),
  }));
  const volumenTotal = volumenes.reduce((suma, fila) => suma + fila.volumen, 0);
  const volumenSede = numero(sede.volumen);
  const porcentajeDistribucion = volumenTotal > 0 ? volumenSede / volumenTotal : 0;

  const rolesDistribuidosRes = await client.query(`
    SELECT
      p.id,
      p.cargo,
      p.sueldo_base,
      p.porcentaje_provisiones,
      (p.sueldo_base * (1 + COALESCE(p.porcentaje_provisiones, 0) / 100))::numeric AS costo_mensual
    FROM personal_cargos p
    JOIN categorias_personal c ON c.id = p.categoria_id
    WHERE c.metodo_costo = 'nomina_distribuida'
    ORDER BY p.sueldo_base DESC, p.cargo ASC;
  `);

  const rolesAsignadosRes = await client.query(
    `SELECT
       p.id,
       p.cargo,
       p.sueldo_base,
       p.porcentaje_provisiones,
       (p.sueldo_base * (1 + COALESCE(p.porcentaje_provisiones, 0) / 100))::numeric AS costo_mensual
     FROM personal_cargos p
     JOIN categorias_personal c ON c.id = p.categoria_id
     WHERE c.metodo_costo = 'nomina_sede'
       AND p.sede_id = $1
     ORDER BY p.sueldo_base DESC, p.cargo ASC;`,
    [sedeId]
  );

  const adicionalesRes = await client.query(
    `SELECT ca.id, ca.nombre, ca.valor_mensual
     FROM sedes_costos_adicionales ca
     WHERE ca.sede_id = $1
       AND ca.rubro_id = 'nomina_administrativa'
     ORDER BY ca.id ASC;`,
    [sedeId]
  );

  const poolTotal = rolesDistribuidosRes.rows.reduce(
    (suma, rol) => suma + numero(rol.costo_mensual),
    0
  );
  const distribucionSede = distribuirNominaPorVolumen(poolTotal, volumenes);
  const totalDistribuido = numero(distribucionSede.get(String(sedeId)));
  const asignaciones = distribuirNominaPorVolumen(
    totalDistribuido,
    rolesDistribuidosRes.rows.map((rol) => ({
      id: String(rol.id),
      volumen: numero(rol.costo_mensual),
    }))
  );

  const rolesDistribuidos = rolesDistribuidosRes.rows.map((rol) => {
    const costoMensual = numero(rol.costo_mensual);
    return {
      id: rol.id,
      cargo: rol.cargo,
      sueldoBase: numero(rol.sueldo_base),
      provisionesPct: numero(rol.porcentaje_provisiones),
      costoMensual,
      porcentajePool: poolTotal > 0 ? costoMensual / poolTotal : 0,
      porcentajeDistribucion,
      valorAsignado: numero(asignaciones.get(String(rol.id))),
    };
  });

  const rolesAsignados = rolesAsignadosRes.rows.map((rol) => ({
    id: rol.id,
    cargo: rol.cargo,
    sueldoBase: numero(rol.sueldo_base),
    provisionesPct: numero(rol.porcentaje_provisiones),
    costoMensual: numero(rol.costo_mensual),
    porcentajePool: poolTotal > 0 ? numero(rol.costo_mensual) / poolTotal : 0,
    porcentajeDistribucion: 1,
    valorAsignado: numero(rol.costo_mensual),
  }));

  const adicionales = adicionalesRes.rows.map((item) => ({
    id: item.id,
    nombre: item.nombre,
    valorMensual: numero(item.valor_mensual),
  }));

  const totalAsignado = rolesAsignados.reduce((suma, rol) => suma + rol.valorAsignado, 0);
  const totalAdicional = adicionales.reduce((suma, item) => suma + item.valorMensual, 0);
  const baseAdmin = numero(sede.base_admin);

  return {
    sedeId: sede.id,
    nombreSede: sede.nombre,
    volumenSede,
    volumenTotal,
    porcentajeDistribucion,
    poolTotal,
    baseAdmin,
    totalDistribuido,
    totalAsignado,
    totalAdicional,
    totalNomina: baseAdmin + totalDistribuido + totalAsignado + totalAdicional,
    rolesDistribuidos,
    rolesAsignados,
    adicionales,
  };
};

module.exports = {
  distribuirNominaPorVolumen,
  obtenerNominaAdministrativaPorSede,
  obtenerDetalleNominaAdministrativaSede,
};
