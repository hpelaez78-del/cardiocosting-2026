/**
 * Obtiene los minutos de roles adicionales por examen (distintos de medico y asistencial).
 * Devuelve un Map: examen_id -> [{ rolId, minutos }, ...].
 */
const obtenerMapaMinutosRoles = async (client) => {
  const result = await client.query(`
    SELECT examen_id, rol_id, minutos
    FROM examen_roles_minutos
    WHERE LOWER(rol_id) NOT IN ('medico', 'asistencial');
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

/**
 * Construye el desglose de mano de obra de un examen:
 * - Costo de los roles base medico y asistencial.
 * - Costo de los roles adicionales con minutos asignados.
 * - Totales separados por tipo de vinculación (directo/honorarios).
 */
const construirDetallePersonal = ({
  examen,
  rolesMap = {},
  rolesInfo = {},
  minutosRoles = [],
}) => {
  const items = [];
  let baseDirecto = 0;
  let baseHonorarios = 0;
  let extraDirecto = 0;
  let extraHonorarios = 0;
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

    if (base.minutos <= 0) {
      continue;
    }

    const info = rolesInfo[base.id] || {};
    const tipoVinculacion = normalizarTipoVinculacion(info.tipo_vinculacion);

    if (tipoVinculacion === 'honorarios') {
      baseHonorarios += costo;
    } else {
      baseDirecto += costo;
    }

    items.push({
      rolId: base.id,
      cargo: info.cargo || base.id,
      tipoVinculacion,
      minutos: base.minutos,
      costoMinuto,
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
    const tipoVinculacion = normalizarTipoVinculacion(info.tipo_vinculacion);
    const costoMinuto = Number(rolesMap[rolId]) || 0;
    const costo = minutos * costoMinuto;

    if (tipoVinculacion === 'honorarios') {
      extraHonorarios += costo;
    } else {
      extraDirecto += costo;
    }

    items.push({
      rolId,
      cargo: info.cargo || rolId,
      tipoVinculacion,
      minutos,
      costoMinuto,
      costo,
    });
  }

  const costoPersonalExtra = extraDirecto + extraHonorarios;

  return {
    costoPersonalDirecto: baseDirecto + extraDirecto,
    costoPersonalHonorarios: baseHonorarios + extraHonorarios,
    costoPersonalExtra,
    costoPersonalExtraDirecto: extraDirecto,
    costoPersonalExtraHonorarios: extraHonorarios,
    costoPersonalMedico,
    costoPersonalAsistencial,
    detallePersonal: items,
  };
};

module.exports = {
  obtenerMapaMinutosRoles,
  calcularCostoPersonalExtra,
  construirDetallePersonal,
  normalizarTipoVinculacion,
};
