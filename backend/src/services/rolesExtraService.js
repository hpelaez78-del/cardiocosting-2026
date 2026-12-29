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

module.exports = {
  obtenerMapaMinutosRoles,
  calcularCostoPersonalExtra,
};
