/**
 * Obtiene los minutos de roles adicionales por examen (distintos de medico y asistencial).
 * Devuelve un Map: examen_id -> [{ rolId, minutos }, ...].
 */
const obtenerMapaMinutosRoles = async (client) => {
  const result = await client.query(`
    SELECT erm.examen_id, erm.rol_id, erm.minutos
    FROM examen_roles_minutos erm
    JOIN personal_cargos pc ON pc.id = erm.rol_id
    JOIN categorias_personal cp ON cp.id = pc.categoria_id
    WHERE LOWER(erm.rol_id) NOT IN ('medico', 'asistencial')
      AND cp.metodo_costo = 'minutos';
  `);

  return result.rows.reduce((mapa, fila) => {
    const clave = String(fila.examen_id);
    if (!mapa.has(clave)) {
      mapa.set(clave, []);
    }

    mapa.get(clave).push({
      rolId: String(fila.rol_id).toLowerCase(),
      minutos: Number(fila.minutos) || 0,
    });

    return mapa;
  }, new Map());
};

const obtenerMapaHonorarios = async (client) => {
  const result = await client.query(`
    SELECT eh.examen_id, eh.rol_id, eh.costo_fijo
    FROM examen_honorarios eh
    JOIN personal_cargos pc ON pc.id = eh.rol_id
    JOIN categorias_personal cp ON cp.id = pc.categoria_id
    WHERE cp.metodo_costo = 'fijo_examen';
  `);

  return result.rows.reduce((mapa, fila) => {
    const clave = String(fila.examen_id);
    if (!mapa.has(clave)) {
      mapa.set(clave, []);
    }

    mapa.get(clave).push({
      rolId: String(fila.rol_id).toLowerCase(),
      costoFijo: Number(fila.costo_fijo) || 0,
    });

    return mapa;
  }, new Map());
};

const calcularCostoPersonalExtra = (minutosRoles, rolesMap) => {
  if (!Array.isArray(minutosRoles)) {
    return 0;
  }

  return minutosRoles.reduce(
    (suma, fila) => suma + fila.minutos * (Number(rolesMap[fila.rolId]) || 0),
    0
  );
};

const normalizarTipoVinculacion = (tipo) =>
  String(tipo || '').trim().toLowerCase() === 'honorarios' ? 'honorarios' : 'directo';

const normalizarMetodoCosto = (info = {}) => {
  const metodo = String(info.metodo_costo || '').trim().toLowerCase();
  if (['minutos', 'fijo_examen', 'nomina_sede', 'nomina_distribuida'].includes(metodo)) {
    return metodo;
  }

  return normalizarTipoVinculacion(info.tipo_vinculacion) === 'honorarios'
    ? 'fijo_examen'
    : 'minutos';
};

const tipoDesdeMetodo = (metodo) => {
  if (metodo === 'fijo_examen') return 'honorarios';
  if (metodo === 'nomina_sede' || metodo === 'nomina_distribuida') return 'administrativo';
  return 'directo';
};

/**
 * Construye el desglose de mano de obra de un examen:
 * - Personal directo: roles base y adicionales costeados por minutos.
 * - Personal por honorarios: costo fijo por examen, sin minutos.
 */
const construirDetallePersonal = ({
  examen,
  rolesMap = {},
  rolesInfo = {},
  minutosRoles = [],
  honorariosFijos = [],
}) => {
  const items = [];
  let baseDirecto = 0;
  let extraDirecto = 0;
  let honorariosFijosTotal = 0;
  let costoPersonalMedico = 0;
  let costoPersonalAsistencial = 0;

  const baseRoles = [
    {
      id: 'medico',
      minutos: Number(examen.min_medico ?? examen.minutos_medico ?? 0) || 0,
    },
    {
      id: 'asistencial',
      minutos: Number(examen.min_asis ?? examen.minutos_asistencial ?? 0) || 0,
    },
  ];

  for (const base of baseRoles) {
    const costoMinuto = Number(rolesMap[base.id]) || 0;
    const costo = base.minutos * costoMinuto;

    if (base.id === 'medico') {
      costoPersonalMedico = costo;
    } else {
      costoPersonalAsistencial = costo;
    }

    const info = rolesInfo[base.id] || {};
    const metodoCosto = normalizarMetodoCosto(info);
    const tipoVinculacion = tipoDesdeMetodo(metodoCosto);

    // Si el rol base es de honorarios, no se costea por minutos:
    // su valor fijo se toma de examen_honorarios. Si es administrativo,
    // su nómina se suma al costo fijo de la sede.
    if (metodoCosto !== 'minutos' || base.minutos <= 0) {
      continue;
    }

    baseDirecto += costo;

    items.push({
      rolId: base.id,
      cargo: info.cargo || base.id,
      categoria: info.categoria_nombre || null,
      tipoVinculacion,
      metodoCosto,
      minutos: base.minutos,
      costoMinuto,
      costoFijo: 0,
      costo,
    });
  }

  const filas = Array.isArray(minutosRoles) ? minutosRoles : [];

  for (const fila of filas) {
    const rolId = String(fila.rolId || '').trim().toLowerCase();
    const minutos = Number(fila.minutos) || 0;

    if (!rolId || minutos <= 0 || rolId === 'medico' || rolId === 'asistencial') {
      continue;
    }

    const info = rolesInfo[rolId] || {};
    const metodoCosto = normalizarMetodoCosto(info);
    const tipoVinculacion = tipoDesdeMetodo(metodoCosto);

    if (metodoCosto !== 'minutos') {
      continue;
    }

    const costoMinuto = Number(rolesMap[rolId]) || 0;
    const costo = minutos * costoMinuto;
    extraDirecto += costo;

    items.push({
      rolId,
      cargo: info.cargo || rolId,
      categoria: info.categoria_nombre || null,
      tipoVinculacion,
      metodoCosto,
      minutos,
      costoMinuto,
      costoFijo: 0,
      costo,
    });
  }

  const fijos = Array.isArray(honorariosFijos) ? honorariosFijos : [];

  for (const fila of fijos) {
    const rolId = String(fila.rolId || '').trim().toLowerCase();
    const costoFijo = Number(fila.costoFijo) || 0;

    if (!rolId || costoFijo <= 0) {
      continue;
    }

    const info = rolesInfo[rolId] || {};
    const metodoCosto = normalizarMetodoCosto(info);
    const tipoVinculacion = tipoDesdeMetodo(metodoCosto);

    if (metodoCosto !== 'fijo_examen') {
      continue;
    }

    honorariosFijosTotal += costoFijo;

    items.push({
      rolId,
      cargo: info.cargo || rolId,
      categoria: info.categoria_nombre || null,
      tipoVinculacion,
      metodoCosto,
      minutos: 0,
      costoMinuto: 0,
      costoFijo,
      costo: costoFijo,
    });
  }

  return {
    costoPersonalDirecto: baseDirecto + extraDirecto,
    costoPersonalHonorarios: honorariosFijosTotal,
    costoHonorariosFijos: honorariosFijosTotal,
    costoPersonalExtra: extraDirecto,
    costoPersonalExtraDirecto: extraDirecto,
    costoPersonalMedico,
    costoPersonalAsistencial,
    detallePersonal: items,
  };
};

module.exports = {
  obtenerMapaMinutosRoles,
  obtenerMapaHonorarios,
  calcularCostoPersonalExtra,
  construirDetallePersonal,
  normalizarTipoVinculacion,
  normalizarMetodoCosto,
};
