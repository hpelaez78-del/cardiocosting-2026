const numero = (valor) => Number(valor) || 0;

const METODOS_ADMINISTRATIVOS = ['nomina_sede', 'nomina_distribuida'];

const esMetodoAdministrativo = (metodo) =>
  METODOS_ADMINISTRATIVOS.includes(String(metodo || '').toLowerCase());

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
 * Distribuye el costo de un cargo administrativo entre sus sedes:
 *   - Una sola sede: 100 % a esa sede, aunque no tenga volumen.
 *   - Varias sedes: por volumen entre las sedes seleccionadas.
 *   - Si las sedes seleccionadas no tienen volumen, reparte por partes iguales
 *     para no perder el costo.
 */
const distribuirCostoEntreSedes = (costoTotal, sedesSeleccionadas = []) => {
  const total = Math.max(0, numero(costoTotal));
  const lista = (Array.isArray(sedesSeleccionadas) ? sedesSeleccionadas : [])
    .map((sede) => ({
      id: String(sede.id),
      volumen: Math.max(0, numero(sede.volumen)),
    }))
    .filter((sede) => sede.id);

  if (lista.length === 0) {
    return new Map();
  }

  if (lista.length === 1) {
    return new Map([[lista[0].id, total]]);
  }

  const totalVolumen = lista.reduce((suma, sede) => suma + sede.volumen, 0);
  const base = totalVolumen > 0
    ? lista
    : lista.map((sede) => ({ ...sede, volumen: 1 }));

  return distribuirNominaPorVolumen(total, base);
};

const obtenerBaseNominaAdministrativa = async (
  client,
  { sedeId = null, volumenSimulado = null } = {}
) => {
  const [rolesRes, scopeRes, sedesRes] = await Promise.all([
    client.query(`
      SELECT
        p.id,
        p.cargo,
        p.sueldo_base,
        p.porcentaje_provisiones,
        p.sede_id,
        c.metodo_costo
      FROM personal_cargos p
      JOIN categorias_personal c ON c.id = p.categoria_id
      WHERE c.metodo_costo IN ('nomina_sede', 'nomina_distribuida')
      ORDER BY p.cargo ASC, p.id ASC;
    `),
    client.query(`
      SELECT ps.rol_id, ps.sede_id
      FROM personal_cargos_sedes ps
      JOIN personal_cargos p ON p.id = ps.rol_id
      JOIN categorias_personal c ON c.id = p.categoria_id
      WHERE c.metodo_costo IN ('nomina_sede', 'nomina_distribuida');
    `),
    client.query(`
      SELECT
        id,
        nombre,
        GREATEST(COALESCE(volumen_mensual_esperado, 0), 0) AS volumen
      FROM sedes
      ORDER BY id ASC;
    `),
  ]);

  const sedes = sedesRes.rows.map((sede) => ({
    id: String(sede.id),
    nombre: sede.nombre,
    volumen: numero(sede.volumen),
  }));

  if (sedeId !== null && volumenSimulado !== null && volumenSimulado !== undefined) {
    const idSimulado = String(sedeId);
    const volumen = Math.max(0, numero(volumenSimulado));
    const indice = sedes.findIndex((sede) => sede.id === idSimulado);

    if (indice >= 0) {
      sedes[indice] = { ...sedes[indice], volumen };
    } else {
      sedes.push({ id: idSimulado, nombre: `Sede #${idSimulado}`, volumen });
    }
  }

  const sedesPorRol = new Map();
  for (const fila of scopeRes.rows) {
    const rolId = String(fila.rol_id);
    if (!sedesPorRol.has(rolId)) sedesPorRol.set(rolId, []);
    sedesPorRol.get(rolId).push(String(fila.sede_id));
  }

  const porSede = new Map(
    sedes.map((sede) => [sede.id, { asignada: 0, distribuida: 0, total: 0 }])
  );
  const roles = [];
  const rolesSinSede = [];
  let totalAsignada = 0;
  let totalDistribuida = 0;

  for (const rol of rolesRes.rows) {
    const rolId = String(rol.id);
    const metodo = String(rol.metodo_costo || '').toLowerCase();
    let seleccionadas = sedesPorRol.get(rolId) || [];

    // Compatibilidad con cargos anteriores: si no hay alcance explícito pero
    // conservan la sede histórica, se usa esa sede.
    if (seleccionadas.length === 0 && metodo === 'nomina_sede' && rol.sede_id) {
      seleccionadas = [String(rol.sede_id)];
    }

    const sedesSeleccionadas = sedes.filter((sede) =>
      seleccionadas.includes(sede.id)
    );

    if (sedesSeleccionadas.length === 0) {
      rolesSinSede.push({ id: rol.id, cargo: rol.cargo });
      continue;
    }

    const costoMensual =
      numero(rol.sueldo_base) * (1 + numero(rol.porcentaje_provisiones) / 100);
    const distribucion = distribuirCostoEntreSedes(
      costoMensual,
      sedesSeleccionadas
    );
    const esAsignado = sedesSeleccionadas.length === 1;

    const desglose = sedesSeleccionadas.map((sede) => {
      const valor = numero(distribucion.get(sede.id));
      return {
        id: sede.id,
        nombre: sede.nombre,
        volumen: sede.volumen,
        porcentaje: costoMensual > 0 ? valor / costoMensual : 0,
        valor,
      };
    });

    roles.push({
      id: rol.id,
      cargo: rol.cargo,
      metodoCosto: metodo,
      sueldoBase: numero(rol.sueldo_base),
      provisionesPct: numero(rol.porcentaje_provisiones),
      costoMensual,
      esAsignado,
      sedes: desglose,
    });

    if (esAsignado) {
      totalAsignada += costoMensual;
    } else {
      totalDistribuida += costoMensual;
    }

    for (const sede of desglose) {
      const actual = porSede.get(sede.id) || {
        asignada: 0,
        distribuida: 0,
        total: 0,
      };

      if (esAsignado) {
        actual.asignada += sede.valor;
      } else {
        actual.distribuida += sede.valor;
      }
      actual.total += sede.valor;
      porSede.set(sede.id, actual);
    }
  }

  return {
    roles,
    rolesSinSede,
    porSede,
    totalAsignada,
    totalDistribuida,
    volumenTotal: sedes.reduce((suma, sede) => suma + sede.volumen, 0),
    sedes,
  };
};

/**
 * Calcula la nómina administrativa por sede usando el alcance de sedes de cada
 * cargo. Un cargo con una sede se asigna completo a esa sede; un cargo con
 * varias sedes se reparte por volumen solo entre las seleccionadas.
 */
const obtenerNominaAdministrativaPorSede = async (
  client,
  { sedeId = null, volumenSimulado = null } = {}
) => {
  const base = await obtenerBaseNominaAdministrativa(client, {
    sedeId,
    volumenSimulado,
  });

  return {
    totalDistribuida: base.totalDistribuida,
    totalAsignada: base.totalAsignada,
    volumenTotal: base.volumenTotal,
    porSede: base.porSede,
  };
};

/**
 * Devuelve el detalle de la nómina administrativa de una sede:
 *   - Cargos con una sola sede: se muestran como asignados directamente.
 *   - Cargos con varias sedes: se muestran con el porcentaje que corresponde
 *     a la sede, calculado sobre las sedes seleccionadas del cargo.
 */
const obtenerDetalleNominaAdministrativaSede = async (client, sedeId) => {
  const sedeRes = await client.query(
    `SELECT
       id,
       nombre,
       COALESCE(nomina_admin, 0)::numeric AS base_admin
     FROM sedes
     WHERE id = $1;`,
    [sedeId]
  );

  if (sedeRes.rows.length === 0) {
    return null;
  }

  const sede = sedeRes.rows[0];
  const base = await obtenerBaseNominaAdministrativa(client);
  const sedeBase = base.sedes.find((item) => item.id === String(sede.id)) || {
    id: String(sede.id),
    volumen: 0,
  };
  const poolTotal = base.totalDistribuida;
  const rolesDistribuidos = [];
  const rolesAsignados = [];
  let totalDistribuido = 0;
  let totalAsignado = 0;

  for (const rol of base.roles) {
    const desglose = rol.sedes.find((item) => item.id === String(sede.id));
    if (!desglose) continue;

    if (rol.esAsignado) {
      rolesAsignados.push({
        id: rol.id,
        cargo: rol.cargo,
        sueldoBase: rol.sueldoBase,
        provisionesPct: rol.provisionesPct,
        costoMensual: rol.costoMensual,
        porcentajePool: poolTotal > 0 ? rol.costoMensual / poolTotal : 0,
        porcentajeDistribucion: 1,
        valorAsignado: desglose.valor,
      });
      totalAsignado += desglose.valor;
    } else {
      rolesDistribuidos.push({
        id: rol.id,
        cargo: rol.cargo,
        sueldoBase: rol.sueldoBase,
        provisionesPct: rol.provisionesPct,
        costoMensual: rol.costoMensual,
        porcentajePool: poolTotal > 0 ? rol.costoMensual / poolTotal : 0,
        porcentajeDistribucion:
          rol.costoMensual > 0 ? desglose.valor / rol.costoMensual : 0,
        valorAsignado: desglose.valor,
      });
      totalDistribuido += desglose.valor;
    }
  }

  rolesDistribuidos.sort(
    (a, b) => b.costoMensual - a.costoMensual || String(a.cargo).localeCompare(String(b.cargo))
  );
  rolesAsignados.sort(
    (a, b) => b.costoMensual - a.costoMensual || String(a.cargo).localeCompare(String(b.cargo))
  );

  const adicionalesRes = await client.query(
    `SELECT ca.id, ca.nombre, ca.valor_mensual
     FROM sedes_costos_adicionales ca
     WHERE ca.sede_id = $1
       AND ca.rubro_id = 'nomina_administrativa'
     ORDER BY ca.id ASC;`,
    [sedeId]
  );

  const adicionales = adicionalesRes.rows.map((item) => ({
    id: item.id,
    nombre: item.nombre,
    valorMensual: numero(item.valor_mensual),
  }));

  const totalAdicional = adicionales.reduce(
    (suma, item) => suma + item.valorMensual,
    0
  );
  const baseAdmin = numero(sede.base_admin);
  const volumenSede = numero(sedeBase.volumen);

  return {
    sedeId: sede.id,
    nombreSede: sede.nombre,
    volumenSede,
    volumenTotal: base.volumenTotal,
    porcentajeDistribucion: poolTotal > 0 ? totalDistribuido / poolTotal : 0,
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
  distribuirCostoEntreSedes,
  esMetodoAdministrativo,
  obtenerNominaAdministrativaPorSede,
  obtenerDetalleNominaAdministrativaSede,
};
