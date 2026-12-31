const { obtenerHorasMesDirectos } = require('./catalogosService');
const { obtenerFormulas } = require('./formulaService');
const { calcularCostoMinuto } = require('./costEngine');
const {
  obtenerVolumenesExplicitos,
  aplicarVolumenesSede,
} = require('./volumenesService');
const { distribuirNominaPorVolumen } = require('./nominaAdminService');

const numero = (valor) => Number(valor) || 0;

const construirSedes = (sedes, valores, total) =>
  sedes
    .map((sede) => {
      const valor = numero(valores.get(String(sede.id)));
      return {
        id: sede.id,
        nombre: sede.nombre,
        volumen: sede.volumen,
        valor,
        porcentaje: total > 0 ? valor / total : 0,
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

  if (metodo === 'nomina_distribuida') {
    const distribucion = distribuirNominaPorVolumen(salarioMensual, sedes);
    const total = salarioMensual;
    return {
      rol: rolInfo,
      tipoValor: 'nomina',
      total,
      sedes: construirSedes(sedes, distribucion, total),
      nota: 'La nómina mensual del cargo se distribuye por volumen entre todas las sedes.',
    };
  }

  if (metodo === 'nomina_sede') {
    const valores = new Map(sedes.map((sede) => [sede.id, 0]));
    if (rol.sede_id) {
      valores.set(String(rol.sede_id), salarioMensual);
    }
    const total = rol.sede_id ? salarioMensual : 0;
    return {
      rol: rolInfo,
      tipoValor: 'nomina',
      total,
      sedes: construirSedes(sedes, valores, total),
      nota: rol.sede_id
        ? `Nómina asignada directamente a la sede ${rol.sede_nombre || rol.sede_id}.`
        : 'El cargo no tiene una sede asignada.',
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
    SELECT id, minutos_medico, minutos_asistencial, volumen_mes_proyectado
    FROM examenes
    ORDER BY id ASC;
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

    const minutosPorExamen = new Map();
    if (rol.id === 'medico' || rol.id === 'asistencial') {
      for (const examen of examenes) {
        minutosPorExamen.set(
          String(examen.id),
          numero(
            rol.id === 'medico'
              ? examen.minutos_medico
              : examen.minutos_asistencial
          )
        );
      }
    } else {
      const minutosRes = await client.query(
        `SELECT examen_id, minutos
         FROM examen_roles_minutos
         WHERE rol_id = $1;`,
        [rol.id]
      );
      for (const fila of minutosRes.rows) {
        minutosPorExamen.set(String(fila.examen_id), numero(fila.minutos));
      }
    }

    for (const sede of sedes) {
      let valorSede = 0;
      const volumenesSede = volumenesPorSede.get(sede.id) || new Map();
      for (const examen of examenes) {
        const minutos = numero(minutosPorExamen.get(String(examen.id)));
        const volumen = numero(volumenesSede.get(String(examen.id)));
        valorSede += minutos * costoMinuto * volumen;
      }
      valores.set(sede.id, valorSede);
    }

    const total = Array.from(valores.values()).reduce((suma, valor) => suma + valor, 0);
    nota =
      total > 0
        ? 'El costo por sede se calcula con los minutos asignados a cada examen y el volumen mensual de la sede.'
        : 'Este cargo no tiene minutos asignados a exámenes; por eso no tiene distribución por sede.';

    return {
      rol: rolInfo,
      tipoValor: 'costo_examen',
      total,
      sedes: construirSedes(sedes, valores, total),
      nota,
    };
  }

  const honorariosRes = await client.query(
    `SELECT examen_id, costo_fijo
     FROM examen_honorarios
     WHERE rol_id = $1;`,
    [rol.id]
  );
  const costoFijoPorExamen = new Map(
    honorariosRes.rows.map((fila) => [String(fila.examen_id), numero(fila.costo_fijo)])
  );

  for (const sede of sedes) {
    let valorSede = 0;
    const volumenesSede = volumenesPorSede.get(sede.id) || new Map();
    for (const examen of examenes) {
      valorSede +=
        numero(costoFijoPorExamen.get(String(examen.id))) *
        numero(volumenesSede.get(String(examen.id)));
    }
    valores.set(sede.id, valorSede);
  }

  const total = Array.from(valores.values()).reduce((suma, valor) => suma + valor, 0);
  nota =
    total > 0
      ? 'Los honorarios por sede se calculan con el costo fijo por examen y el volumen mensual de la sede.'
      : 'Este cargo no tiene honorarios fijos configurados por examen.';

  return {
    rol: rolInfo,
    tipoValor: 'costo_examen',
    total,
    sedes: construirSedes(sedes, valores, total),
    nota,
  };
};

module.exports = { obtenerDistribucionPersonalPorSede };
