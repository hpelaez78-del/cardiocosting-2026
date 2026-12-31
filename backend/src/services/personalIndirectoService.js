const { calcularCostoMinuto } = require('./costEngine');
const { obtenerFormulas } = require('./formulaService');
const { obtenerHorasMesDirectos } = require('./catalogosService');
const {
  obtenerVolumenesExplicitos,
  aplicarVolumenesSede,
} = require('./volumenesService');

const numero = (valor) => Number(valor) || 0;

/**
 * Calcula el costo directo por sede de todos los cargos directos y el costo
 * indirecto restante. El indirecto se reparte entre las sedes asignadas según
 * la participación del costo directo de cada sede; si el cargo no tiene horas
 * de examen asignadas, se usa el volumen de la sede.
 */
const obtenerCostosPersonalDirecto = async (client) => {
  const [rolesRes, sedesRes, examenesRes, sedesRolRes, minutosRes, formulas, horasDirectos] =
    await Promise.all([
      client.query(`
        SELECT
          p.id,
          p.cargo,
          p.sueldo_base,
          p.porcentaje_provisiones
        FROM personal_cargos p
        JOIN categorias_personal c ON c.id = p.categoria_id
        WHERE c.metodo_costo = 'minutos';
      `),
      client.query(`
        SELECT
          id,
          nombre,
          GREATEST(COALESCE(volumen_mensual_esperado, 0), 0) AS volumen
        FROM sedes
        ORDER BY id ASC;
      `),
      client.query(`
        SELECT
          e.id,
          COALESCE((
            SELECT SUM(v.volumen_mes)
            FROM volumenes_sede_examen v
            WHERE v.examen_id = e.id
          ), 0) AS volumen_mes_proyectado
        FROM examenes e
        ORDER BY e.id ASC;
      `),
      client.query(`
        SELECT rol_id, sede_id
        FROM personal_cargos_sedes
        ORDER BY rol_id, sede_id;
      `),
      client.query(`
        SELECT erm.rol_id, erm.examen_id, erm.minutos
        FROM examen_roles_minutos erm
        JOIN personal_cargos p ON p.id = erm.rol_id
        JOIN categorias_personal c ON c.id = p.categoria_id
        WHERE c.metodo_costo = 'minutos';
      `),
      obtenerFormulas(),
      obtenerHorasMesDirectos(client),
    ]);

  const sedes = sedesRes.rows.map((sede) => ({
    id: String(sede.id),
    nombre: sede.nombre,
    volumen: numero(sede.volumen),
  }));
  const examenes = examenesRes.rows;

  const sedesPorRol = new Map();
  for (const fila of sedesRolRes.rows) {
    const rolId = String(fila.rol_id);
    if (!sedesPorRol.has(rolId)) sedesPorRol.set(rolId, []);
    sedesPorRol.get(rolId).push(String(fila.sede_id));
  }

  const minutosPorRol = new Map();
  for (const fila of minutosRes.rows) {
    const rolId = String(fila.rol_id);
    if (!minutosPorRol.has(rolId)) minutosPorRol.set(rolId, []);
    minutosPorRol.get(rolId).push({
      examenId: String(fila.examen_id),
      minutos: numero(fila.minutos),
    });
  }

  const volumenesPorSede = new Map();
  for (const sede of sedes) {
    const explicitos = await obtenerVolumenesExplicitos(client, sede.id);
    const { filas } = aplicarVolumenesSede(examenes, explicitos, sede.volumen);
    volumenesPorSede.set(
      sede.id,
      new Map(filas.map((examen) => [String(examen.id), numero(examen.vol_mes)]))
    );
  }

  const porSede = new Map(
    sedes.map((sede) => [sede.id, { directo: 0, indirecto: 0 }])
  );
  const porRol = new Map();
  const advertencias = [];

  for (const rol of rolesRes.rows) {
    const rolId = String(rol.id);
    const costoMensual =
      numero(rol.sueldo_base) * (1 + numero(rol.porcentaje_provisiones) / 100);
    const costoMinuto = calcularCostoMinuto(
      rol.sueldo_base,
      rol.porcentaje_provisiones,
      horasDirectos,
      formulas
    );
    const sedesAsignadas = sedesPorRol.get(rolId) || [];
    const minutos = minutosPorRol.get(rolId) || [];

    const directoPorSede = new Map(sedesAsignadas.map((sedeId) => [sedeId, 0]));

    for (const sedeId of sedesAsignadas) {
      const volumenes = volumenesPorSede.get(sedeId) || new Map();
      let directo = 0;
      for (const fila of minutos) {
        const volumen = numero(volumenes.get(fila.examenId));
        directo += fila.minutos * costoMinuto * volumen;
      }
      directoPorSede.set(sedeId, directo + numero(directoPorSede.get(sedeId)));
    }

    const directoTotal = Array.from(directoPorSede.values()).reduce(
      (suma, valor) => suma + valor,
      0
    );
    const indirectoTotal = Math.max(costoMensual - directoTotal, 0);
    const sobreasignado = directoTotal > costoMensual + 0.005;

    if (sedesAsignadas.length === 0) {
      advertencias.push({
        rolId,
        cargo: rol.cargo,
        tipo: 'sin_sede',
        mensaje: 'El cargo directo no tiene sedes asignadas.',
      });
    }

    if (sobreasignado) {
      advertencias.push({
        rolId,
        cargo: rol.cargo,
        tipo: 'sobreasignado',
        mensaje: `El costo directo (${directoTotal.toFixed(2)}) supera el costo mensual del cargo (${costoMensual.toFixed(2)}).`,
        directoTotal,
        costoMensual,
      });
    }

    if (sedesAsignadas.length > 0 && indirectoTotal > 0) {
      let pesos;
      if (directoTotal > 0) {
        pesos = sedesAsignadas.map((sedeId) => directoPorSede.get(sedeId) || 0);
      } else {
        pesos = sedesAsignadas.map((sedeId) => {
          const sede = sedes.find((item) => item.id === sedeId);
          return numero(sede?.volumen);
        });
      }

      const totalPesos = pesos.reduce((suma, valor) => suma + valor, 0);
      const pesosFinales =
        totalPesos > 0
          ? pesos
          : sedesAsignadas.map(() => 1);
      const totalPesosFinal = pesosFinales.reduce((suma, valor) => suma + valor, 0);

      sedesAsignadas.forEach((sedeId, indice) => {
        const participacion = totalPesosFinal > 0
          ? pesosFinales[indice] / totalPesosFinal
          : 0;
        const actual = porSede.get(sedeId) || { directo: 0, indirecto: 0 };
        actual.indirecto += indirectoTotal * participacion;
      });
    }

    for (const [sedeId, directo] of directoPorSede.entries()) {
      const actual = porSede.get(sedeId) || { directo: 0, indirecto: 0 };
      actual.directo += directo;
    }

    porRol.set(rolId, {
      rolId,
      cargo: rol.cargo,
      costoMensual,
      costoMinuto,
      directoTotal,
      indirectoTotal,
      sobreasignado,
      sedes: Array.from(directoPorSede.entries()).map(([sedeId, directo]) => ({
        sedeId,
        directo,
        indirecto: 0,
      })),
    });
  }

  return {
    porSede,
    porRol,
    advertencias,
  };
};

module.exports = { obtenerCostosPersonalDirecto };
