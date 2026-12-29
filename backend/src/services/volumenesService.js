const { distribuirVolumenSedeEntero } = require('./costEngine');

/**
 * Devuelve un Map con los volúmenes explícitos por examen de una sede.
 * Devuelve null si la sede todavía no tiene ninguna fila explícita.
 */
const obtenerVolumenesExplicitos = async (client, sedeId) => {
  const result = await client.query(
    `SELECT examen_id, volumen_mes
     FROM volumenes_sede_examen
     WHERE sede_id = $1;`,
    [sedeId]
  );

  if (result.rows.length === 0) {
    return null;
  }

  return result.rows.reduce((mapa, fila) => {
    mapa.set(String(fila.examen_id), Number(fila.volumen_mes) || 0);
    return mapa;
  }, new Map());
};

/**
 * Aplica a cada examen su volumen mensual de la sede.
 * - Si hay volúmenes explícitos, se usan y un examen sin fila queda en 0.
 * - Si no, se reparte el volumen de la sede según los volúmenes globales de los exámenes.
 */
const aplicarVolumenesSede = (examenes, explicitos, volumenSede) => {
  const lista = Array.isArray(examenes) ? examenes : [];

  if (explicitos) {
    const filas = lista.map((examen) => ({
      ...examen,
      vol_mes: explicitos.get(String(examen.id)) ?? 0,
    }));

    return {
      filas,
      total: filas.reduce((suma, examen) => suma + (Number(examen.vol_mes) || 0), 0),
    };
  }

  const filas = distribuirVolumenSedeEntero(lista, volumenSede);

  return {
    filas,
    total: filas.reduce((suma, examen) => suma + (Number(examen.vol_mes) || 0), 0),
  };
};

/**
 * Construye la lista de exámenes con pesos: los volúmenes explícitos si existen,
 * o los globales si la sede aún no tiene configuración explícita.
 */
const construirPesosVolumen = (examenes, explicitos) => {
  const lista = Array.isArray(examenes) ? examenes : [];

  return lista.map((examen) => ({
    ...examen,
    vol_mes: explicitos
      ? explicitos.get(String(examen.id)) ?? 0
      : Number(examen.vol_mes ?? examen.volumen_mes_proyectado ?? 0) || 0,
  }));
};

module.exports = {
  obtenerVolumenesExplicitos,
  aplicarVolumenesSede,
  construirPesosVolumen,
};
