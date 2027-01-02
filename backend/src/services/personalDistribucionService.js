const { obtenerHorasMesDirectos } = require('./catalogosService');
const { obtenerFormulas } = require('./formulaService');
const { calcularCostoMinuto } = require('./costEngine');
const {
  obtenerVolumenesExplicitos,
  aplicarVolumenesSede,
} = require('./volumenesService');
const {
  distribuirCostoEntreSedes,
  esMetodoAdministrativo,
} = require('./nominaAdminService');

const numero = (valor) => Number(valor) || 0;

const construirSedes = (sedes, valores, total, detalles = null) =>
  sedes
    .map((sede) => {
      const valor = numero(valores.get(String(sede.id)));
      const detalle = detalles?.get(String(sede.id));
      return {
        id: sede.id,
        nombre: sede.nombre,
        volumen: sede.volumen,
        valor,
        porcentaje: total > 0 ? valor / total : 0,
        ...(detalle ? { directo: detalle.directo, indirecto: detalle.indirecto } : {}),
      };
    })
    .sort((a, b) => b.valor - a.valor || String(a.id).localeCompare(String(b.id)));

const obtenerDistribucionPersonalPorSede = async (client, rolId) => {
  const rolRes = await client.query(
    `SELECT
       p.id,
       p.cargo,
       p.categoria_id,
       c.nombre AS categoria_nombre,
       c.metodo_costo,
       p.sueldo_base,
       p.porcentaje_provisiones,
       p.horas_mes,
       p.sede_id,
       s.nombre AS sede_nombre
     FROM personal_cargos p
     JOIN categorias_personal c ON c.id = p.categoria_id
     LEFT JOIN sedes s ON s.id = p.sede_id
     WHERE p.id = $1;`,
    [rolId]
  );

  if (rolRes.rows.length === 0) {
    return null;
  }

  const rol = rolRes.rows[0];
  const metodo = String(rol.metodo_costo || '').toLowerCase();
  const salarioMensual =
    numero(rol.sueldo_base) * (1 + numero(rol.porcentaje_provisiones) / 100);

  const sedesRes = await client.query(`
    SELECT
      id,
      nombre,
      GREATEST(COALESCE(volumen_mensual_esperado, 0), 0)::numeric AS volumen
    FROM sedes
    ORDER BY id ASC;
  `);
  const sedes = sedesRes.rows.map((sede) => ({
    id: String(sede.id),
    nombre: sede.nombre,
    volumen: numero(sede.volumen),
  }));

  const rolInfo = {
    id: rol.id,
    cargo: rol.cargo,
    categoriaId: rol.categoria_id,
    categoriaNombre: rol.categoria_nombre,
    metodoCosto: metodo,
    salarioMensual,
    costoMinuto: null,
    horasMes: null,
    sedeId: rol.sede_id,
    sedeNombre: rol.sede_nombre,
  };

  if (esMetodoAdministrativo(metodo)) {
    const scopeRes = await client.query(
      'SELECT sede_id FROM personal_cargos_sedes WHERE rol_id = $1;',
      [rol.id]
    );
    let seleccionadas = [...new Set(scopeRes.rows.map((fila) => String(fila.sede_id)))];

    // Compatibilidad con roles anteriores que conservan la sede histórica.
    if (seleccionadas.length === 0 && metodo === 'nomina_sede' && rol.sede_id) {
      seleccionadas = [String(rol.sede_id)];
    }

    const sedesSeleccionadas = sedes.filter((sede) => seleccionadas.includes(sede.id));
    const distribucion = distribuirCostoEntreSedes(salarioMensual, sedesSeleccionadas);
    const valores = new Map(
      sedes.map((sede) => [sede.id, numero(distribucion.get(sede.id))])
    );
    const total = sedesSeleccionadas.length > 0 ? salarioMensual : 0;

    let nota;
    if (sedesSeleccionadas.length === 0) {
      nota = 'El cargo no tiene sedes asignadas.';
    } else if (sedesSeleccionadas.length === 1) {
      nota = `Nómina asignada 100 % a la sede ${sedesSeleccionadas[0].nombre || sedesSeleccionadas[0].id}.`;
    } else {
      nota = 'La nómina del cargo se distribuye por volumen entre las sedes asignadas.';
    }

    return {
      rol: rolInfo,
      tipoValor: 'nomina',
      total,
      sedes: construirSedes(sedes, valores, total),
      nota,
    };
  }

  if (metodo !== 'minutos' && metodo !== 'fijo_examen') {
    return {
      rol: rolInfo,
      tipoValor: 'sin_distribucion',
      total: 0,
      sedes: construirSedes(sedes, new Map(), 0),
      nota: 'Este método de costo no tiene una distribución por sede.',
    };
  }

  const examenesRes = await client.query(`
    SELECT
      e.id,
      COALESCE((
        SELECT SUM(v.volumen_mes)
        FROM volumenes_sede_examen v
        WHERE v.examen_id = e.id
      ), 0) AS volumen_mes_proyectado
    FROM examenes e
    ORDER BY e.id ASC;
  `);
  const examenes = examenesRes.rows;
  const volumenesPorSede = new Map();

  for (const sede of sedes) {
    const explicitos = await obtenerVolumenesExplicitos(client, sede.id);
    const { filas } = aplicarVolumenesSede(examenes, explicitos, sede.volumen);
    volumenesPorSede.set(
      String(sede.id),
      new Map(filas.map((examen) => [String(examen.id), numero(examen.vol_mes)]))
    );
  }

  const valores = new Map(sedes.map((sede) => [sede.id, 0]));
  let nota = '';

  if (metodo === 'minutos') {
    const horasDirectos = await obtenerHorasMesDirectos(client);
    const formulas = await obtenerFormulas();
    const costoMinuto = calcularCostoMinuto(
      rol.sueldo_base,
      rol.porcentaje_provisiones,
      horasDirectos,
      formulas
    );
    rolInfo.costoMinuto = costoMinuto;
    rolInfo.horasMes = horasDirectos;

    const minutosRes = await client.query(
      `SELECT examen_id, minutos
       FROM examen_roles_minutos
       WHERE rol_id = $1;`,
      [rol.id]
    );
    const minutosPorExamen = new Map(
      minutosRes.rows.map((fila) => [String(fila.examen_id), numero(fila.minutos)])
    );

    const sedesAsignadasRes = await client.query(
      'SELECT sede_id FROM personal_cargos_sedes WHERE rol_id = $1;',
      [rol.id]
    );
    const sedesAsignadas = new Set(
      sedesAsignadasRes.rows.map((fila) => String(fila.sede_id))
    );

    const directoPorSede = new Map(sedes.map((sede) => [sede.id, 0]));

    for (const sede of sedes) {
      if (!sedesAsignadas.has(String(sede.id))) continue;
      let directo = 0;
      const volumenesSede = volumenesPorSede.get(sede.id) || new Map();
      for (const examen of examenes) {
        const minutos = numero(minutosPorExamen.get(String(examen.id)));
        const volumen = numero(volumenesSede.get(String(examen.id)));
        directo += minutos * costoMinuto * volumen;
      }
      directoPorSede.set(sede.id, directo);
    }

    const directoTotal = Array.from(directoPorSede.values()).reduce(
      (suma, valor) => suma + valor,
      0
    );
    const costoMensual =
      numero(rol.sueldo_base) * (1 + numero(rol.porcentaje_provisiones) / 100);
    const indirectoTotal = Math.max(costoMensual - directoTotal, 0);
    const sobreasignado = directoTotal > costoMensual + 0.005;
    const detalles = new Map(sedes.map((sede) => [sede.id, { directo: 0, indirecto: 0 }]));

    if (indirectoTotal > 0 && sedesAsignadas.size > 0) {
      let pesos = Array.from(sedesAsignadas).map((sedeId) =>
        directoTotal > 0 ? numero(directoPorSede.get(sedeId)) : 0
      );

      if (directoTotal <= 0) {
        pesos = Array.from(sedesAsignadas).map((sedeId) => {
          const sede = sedes.find((item) => String(item.id) === sedeId);
          return numero(sede?.volumen);
        });
      }

      const totalPesos = pesos.reduce((suma, valor) => suma + valor, 0);
      const pesosFinales = totalPesos > 0 ? pesos : pesos.map(() => 1);
      const totalPesosFinal = pesosFinales.reduce((suma, valor) => suma + valor, 0);

      Array.from(sedesAsignadas).forEach((sedeId, indice) => {
        const indirecto = indirectoTotal * (pesosFinales[indice] / totalPesosFinal);
        const actual = detalles.get(sedeId) || { directo: 0, indirecto: 0 };
        actual.indirecto = indirecto;
      });
    }

    for (const sede of sedes) {
      const directo = numero(directoPorSede.get(sede.id));
      const detalle = detalles.get(sede.id) || { directo: 0, indirecto: 0 };
      detalle.directo = directo;
      valores.set(sede.id, directo + numero(detalle.indirecto));
    }

    const total = Array.from(valores.values()).reduce((suma, valor) => suma + valor, 0);
    nota =
      sobreasignado
        ? 'El costo directo calculado con minutos y volumen supera el costo mensual del cargo. Revisa los minutos o el volumen asignado.'
        : directoTotal > 0
          ? 'El costo directo se calcula con minutos y volumen de los exámenes de las sedes asignadas. El resto del costo mensual se registra como indirecto en esas sedes.'
          : indirectoTotal > 0
            ? 'El cargo no tiene minutos en exámenes; su costo se registra como indirecto en las sedes asignadas.'
            : 'Este cargo no tiene costo directo ni indirecto distribuible.';

    return {
      rol: rolInfo,
      tipoValor: 'costo_examen',
      total,
      sedes: construirSedes(sedes, valores, total, detalles),
      nota,
    };
  }

  const honorariosRes = await client.query(
    `SELECT sede_id, examen_id, costo_fijo
     FROM examen_honorarios
     WHERE rol_id = $1;`,
    [rol.id]
  );
  const costoFijoPorSedeExamen = new Map();
  for (const fila of honorariosRes.rows) {
    const sedeId = String(fila.sede_id);
    if (!costoFijoPorSedeExamen.has(sedeId)) {
      costoFijoPorSedeExamen.set(sedeId, new Map());
    }
    costoFijoPorSedeExamen.get(sedeId).set(
      String(fila.examen_id),
      numero(fila.costo_fijo)
    );
  }

  const detallesHonorario = new Map(sedes.map((sede) => [sede.id, { directo: 0, indirecto: 0 }]));
  for (const sede of sedes) {
    const costoFijoPorExamen = costoFijoPorSedeExamen.get(String(sede.id)) || new Map();
    let valorSede = 0;
    const volumenesSede = volumenesPorSede.get(sede.id) || new Map();
    for (const examen of examenes) {
      valorSede +=
        numero(costoFijoPorExamen.get(String(examen.id))) *
        numero(volumenesSede.get(String(examen.id)));
    }
    valores.set(sede.id, valorSede);
    detallesHonorario.set(sede.id, { directo: valorSede, indirecto: 0 });
  }

  const total = Array.from(valores.values()).reduce((suma, valor) => suma + valor, 0);
  nota =
    total > 0
      ? 'Los honorarios por sede se calculan con el costo fijo de cada examen y el volumen mensual de la sede.'
      : 'Este cargo no tiene honorarios fijos configurados por examen y sede.';

  return {
    rol: rolInfo,
    tipoValor: 'costo_examen',
    total,
    sedes: construirSedes(sedes, valores, total, detallesHonorario),
    nota,
  };
};

module.exports = { obtenerDistribucionPersonalPorSede };
