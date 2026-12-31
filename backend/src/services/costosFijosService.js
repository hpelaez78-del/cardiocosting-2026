const GRUPOS_BASE = {
  arrendamiento: 'Infraestructura',
  servicios_publicos: 'Infraestructura',
  nomina_administrativa: 'Personal',
  mantenimiento: 'Infraestructura',
};

const ORDEN_GRUPOS = [
  'Personal',
  'Costos directos',
  'Infraestructura',
  'Administrativo',
  'Financiero',
  'Otros',
];

/**
 * Construye el detalle mensual de costos fijos por rubro.
 *
 * Los cuatro costos base de la sede se mapean a rubros del sistema y los
 * costos adicionales usan el rubro que el usuario seleccionó al crearlos.
 * La nómina administrativa del personal (distribuida por volumen) se suma al
 * rubro "Nómina administrativa".
 */
const construirCostosFijosPorRubro = ({
  sede = {},
  adicionales = [],
  rubros = [],
}) => {
  const mapaRubros = new Map(
    rubros.map((rubro) => [String(rubro.id), rubro])
  );
  const totales = new Map();

  const asegurarRubro = (rubroId, valor, origen, metadatos = null) => {
    const monto = Number(valor) || 0;
    if (monto === 0) return;

    const rubro = mapaRubros.get(String(rubroId));
    const clave = String(rubroId);
    const actual = totales.get(clave) || {
      rubroId: clave,
      rubroNombre: rubro?.nombre || metadatos?.nombre || clave,
      grupo: rubro?.grupo || metadatos?.grupo || GRUPOS_BASE[clave] || 'Otros',
      orden: Number(rubro?.orden) || metadatos?.orden || 999,
      valorMensual: 0,
      origenes: [],
    };

    actual.valorMensual += monto;
    if (origen && !actual.origenes.includes(origen)) {
      actual.origenes.push(origen);
    }
    totales.set(clave, actual);
  };

  const adminTotal =
    Number(sede.admin ?? sede.nomina_admin ?? 0) +
    Number(sede.nomina_admin_personal ?? sede.nominaAdminPersonal ?? 0);

  asegurarRubro('arrendamiento', sede.arriendo ?? sede.arriendo_mensual, 'Costo base');
  asegurarRubro(
    'servicios_publicos',
    sede.servicios ?? sede.servicios_publicos,
    'Costo base'
  );
  asegurarRubro('nomina_administrativa', adminTotal, 'Costo base + Personal');
  asegurarRubro(
    'mantenimiento',
    sede.mtto ?? sede.mantenimiento_otros,
    'Costo base'
  );

  for (const adicional of adicionales) {
    asegurarRubro(adicional.rubro_id, adicional.valor_mensual, 'Costo adicional');
  }

  asegurarRubro(
    'indirectos_personal_directo',
    sede.indirectos_personal ?? sede.indirectosPersonal,
    'Personal directo indirecto',
    { nombre: 'Indirectos de personal directo', grupo: 'Personal', orden: 14 }
  );
  asegurarRubro(
    'costos_globales_distribuidos',
    sede.costos_globales ?? sede.costosGlobales,
    'Costos globales',
    { nombre: 'Costos globales distribuidos', grupo: 'Administrativo', orden: 30 }
  );

  return Array.from(totales.values()).sort((a, b) => {
    const grupoA = ORDEN_GRUPOS.indexOf(a.grupo);
    const grupoB = ORDEN_GRUPOS.indexOf(b.grupo);
    if (grupoA !== grupoB) return grupoA - grupoB;
    return a.orden - b.orden || a.rubroNombre.localeCompare(b.rubroNombre);
  });
};

const totalCostosFijosPorRubro = (rubros = []) =>
  rubros.reduce((suma, rubro) => suma + (Number(rubro.valorMensual) || 0), 0);

module.exports = {
  construirCostosFijosPorRubro,
  totalCostosFijosPorRubro,
};
