import { Fragment, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import api from '../api/axiosConfig';
import AyudaPantalla from '../components/AyudaPantalla';
import { useSedeContext } from '../context/SedeContext';
import useConvenioSeleccionado from '../hooks/useConvenioSeleccionado';
import { exportarCsv, nombreArchivoReporte } from '../utils/exportar';
import { formatearMoneda, formatearNumero } from '../utils/formato';

const tarjetaBase = 'rounded-xl border border-slate-200 bg-white p-3 shadow-sm';

const TarjetaKpi = ({ titulo, valor, ayuda, color = 'text-slate-900' }) => (
  <div className={tarjetaBase} title={ayuda}>
    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">{titulo}</p>
    <p className={`mt-2 text-lg font-bold ${color}`}>{valor}</p>
    {ayuda && <p className="mt-1 text-[10px] leading-4 text-slate-500">{ayuda}</p>}
  </div>
);

const Barras = ({ titulo, items, formateador = formatearMoneda }) => {
  const maximo = Math.max(...items.map((item) => Number(item.valor) || 0), 0);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">{titulo}</p>
      {items.length === 0 || maximo <= 0 ? (
        <p className="mt-3 text-xs text-slate-500">Sin información para graficar.</p>
      ) : (
        <div className="mt-4 space-y-3">
          {items.map((item) => (
            <div key={item.label}>
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="font-medium text-slate-700">{item.label}</span>
                <span className="text-slate-600">{formateador(item.valor)}</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${item.color || 'bg-sky-500'}`}
                  style={{ width: `${Math.min(100, ((Number(item.valor) || 0) / maximo) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const MargenExamenes = ({ items }) => {
  const conMargen = items.filter((item) => item.tieneMargen);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Margen por examen</p>
      {conMargen.length === 0 ? (
        <p className="mt-3 text-xs text-slate-500">No hay tarifas configuradas para calcular el margen.</p>
      ) : (
        <div className="mt-4 space-y-3">
          {items.map((item) => {
            const margen = Number(item.margen) || 0;
            const tieneMargen = item.tieneMargen;
            const ancho = tieneMargen ? Math.min(100, Math.abs(margen)) : 0;
            const color = margen >= 0 ? 'bg-emerald-500' : 'bg-rose-500';

            return (
              <div key={item.id}>
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="font-medium text-slate-700">{item.nombre}</span>
                  <span className={`font-semibold ${margen >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {tieneMargen ? `${formatearNumero(margen, 1)}%` : '—'}
                  </span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div className={`h-full rounded-full ${color}`} style={{ width: `${ancho}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default function EvaluadorSede({ embebido = false, vista = 'todo' }) {
  const { sedes, selectedSede, setSelectedSede } = useSedeContext();
  const [convenios, setConvenios] = useState([]);
  const [selectedConvenioId, setSelectedConvenioId] = useConvenioSeleccionado();
  const [evaluacion, setEvaluacion] = useState(null);
  const [expandidos, setExpandidos] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const cargarConvenios = async () => {
      try {
        const res = await api.get('/referencias');
        const items = Array.isArray(res?.data?.convenios) ? res.data.convenios : [];
        setConvenios(items);

        const general = items.find(
          (item) => String(item.nombre_eps || '').trim().toLowerCase() === 'general'
        );

        setSelectedConvenioId((actual) => {
          if (actual && items.some((item) => String(item.id) === String(actual))) {
            return actual;
          }

          return general ? String(general.id) : items[0] ? String(items[0].id) : '';
        });
      } catch (err) {
        console.error('No se pudieron cargar los convenios:', err);
      }
    };

    cargarConvenios();
  }, [setSelectedConvenioId]);

  useEffect(() => {
    if (!selectedSede) {
      return undefined;
    }

    let activo = true;
    setLoading(true);

    const query = selectedConvenioId ? `?convenioId=${encodeURIComponent(selectedConvenioId)}` : '';

    api.get(`/evaluador/sede/${selectedSede}${query}`)
      .then((res) => {
        if (!activo) {
          return;
        }

        const rows = Array.isArray(res?.data?.evaluacion) ? res.data.evaluacion : [];
        setEvaluacion({ ...res.data, evaluacion: rows });
        setError('');
      })
      .catch((err) => {
        if (!activo) {
          return;
        }

        setError(err?.response?.data?.error || 'No se pudo evaluar la sede.');
        setEvaluacion({ evaluacion: [] });
      })
      .finally(() => {
        if (activo) {
          setLoading(false);
        }
      });

    return () => {
      activo = false;
    };
  }, [selectedSede, selectedConvenioId]);

  const toggleDetalle = (examenId) => {
    setExpandidos((actual) => ({ ...actual, [examenId]: !actual[examenId] }));
  };

  const filasEvaluacion = Array.isArray(evaluacion?.evaluacion) ? evaluacion.evaluacion : [];
  const totales = filasEvaluacion.reduce(
    (acumulado, item) => {
      const volumen = Number(item.vol_mes) || 0;
      acumulado.volumen += volumen;
      acumulado.ingreso += (Number(item.tarifaConvenio) || 0) * volumen;
      acumulado.costo += (Number(item.costoTotal) || 0) * volumen;
      acumulado.utilidad += (Number(item.utilidad) || 0) * volumen;
      return acumulado;
    },
    { volumen: 0, ingreso: 0, costo: 0, utilidad: 0 }
  );
  const margenConsolidado =
    totales.ingreso > 0 ? (totales.utilidad / totales.ingreso) * 100 : null;

  const composicion = [
    {
      label: 'Personal directo',
      valor: filasEvaluacion.reduce(
        (suma, item) => suma + (Number(item.costoPersonalDirecto) || 0) * (Number(item.vol_mes) || 0),
        0
      ),
      color: 'bg-sky-500',
    },
    {
      label: 'Honorarios',
      valor: filasEvaluacion.reduce(
        (suma, item) => suma + (Number(item.costoPersonalHonorarios) || 0) * (Number(item.vol_mes) || 0),
        0
      ),
      color: 'bg-cyan-500',
    },
    {
      label: 'Insumos',
      valor: filasEvaluacion.reduce(
        (suma, item) => suma + (Number(item.costoInsumos) || 0) * (Number(item.vol_mes) || 0),
        0
      ),
      color: 'bg-amber-500',
    },
    {
      label: 'Depreciación',
      valor: filasEvaluacion.reduce(
        (suma, item) => suma + (Number(item.costoDepreciacion) || 0) * (Number(item.vol_mes) || 0),
        0
      ),
      color: 'bg-violet-500',
    },
    {
      label: 'Costos fijos y administrativos',
      valor: filasEvaluacion.reduce(
        (suma, item) => suma + (Number(item.costoFijoProrrateado) || 0) * (Number(item.vol_mes) || 0),
        0
      ),
      color: 'bg-lime-500',
    },
  ];

  const volumenPorExamen = filasEvaluacion.map((item) => ({
    label: item.nombre || item.examenId,
    valor: Number(item.vol_mes) || 0,
    color: 'bg-indigo-500',
  }));

  const margenes = filasEvaluacion.map((item) => ({
    id: item.examenId,
    nombre: item.nombre || item.examenId,
    margen: Number(item.margenPct),
    tieneMargen: item.margenPct !== null && item.margenPct !== undefined,
  }));

  const mostrarFijos = vista === 'todo' || vista === 'sede';
  const mostrarExamenes = vista === 'todo' || vista === 'examen';
  const mostrarAnalitica = vista === 'analitica';

  const exportarExamenes = () => {
    exportarCsv(
      nombreArchivoReporte('examenes-sede', evaluacion?.nombreSede || selectedSede),
      filasEvaluacion.map((item) => ({
        Examen: item.nombre || item.examenId,
        'Tarifa convenio': Number(item.tarifaConvenio) || 0,
        'Costo total': Number(item.costoTotal) || 0,
        Utilidad: Number(item.utilidad) || 0,
        'Margen %': item.margenPct ?? '',
        Volumen: Number(item.vol_mes) || 0,
      }))
    );
  };

  const exportarFijos = () => {
    exportarCsv(
      nombreArchivoReporte('costos-fijos-sede', evaluacion?.nombreSede || selectedSede),
      (evaluacion?.costosFijosPorRubro || []).map((rubro) => ({
        Rubro: rubro.rubroNombre,
        Grupo: rubro.grupo,
        'Valor mensual': Number(rubro.valorMensual) || 0,
      }))
    );
  };

  return (
    <div className="max-w-7xl">
      {!embebido && (
        <AyudaPantalla titulo="Ayuda · Paso 9: Reportes y Analítica">
          <p>
            Compara la tarifa del convenio con el costo real de cada examen y su margen. Este es el paso previo a la simulación.
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li><strong>Sede:</strong> sede evaluada. El costo fijo se prorratea según su volumen.</li>
            <li><strong>Convenio:</strong> tarifa con la que se valora cada examen.</li>
            <li><strong>Tarifa convenio:</strong> precio acordado para el examen en el convenio seleccionado.</li>
            <li><strong>Costo total:</strong> mano de obra + insumos + depreciación + costo fijo unitario, incluidos los costos fijos adicionales, la nómina administrativa, los indirectos de personal directo y los costos globales distribuidos.</li>
            <li><strong>Costos fijos por rubro:</strong> muestra el detalle mensual de arrendamiento, servicios, nómina administrativa, mantenimiento y costos adicionales clasificados por rubro.</li>
            <li><strong>Desglose:</strong> pulsa <strong>Desglose</strong> en un examen para ver personal directo, honorarios, insumos, depreciación, costo fijo y el detalle de los roles que aportan minutos.</li>
            <li><strong>Personal directo:</strong> se cargan en Personal con sueldo y provisiones, y se asignan por minutos en Exámenes. El costo directo se calcula por las sedes donde participa el cargo; el tiempo restante se registra como costo indirecto de esas sedes.</li>
            <li><strong>Personal por honorarios:</strong> se carga en Personal y su costo es un valor fijo por examen y por sede, que se define en Exámenes → Honorarios fijos.</li>
            <li><strong>Personal administrativo:</strong> su nómina se asigna a una o varias sedes. Una sede recibe el 100 %; varias sedes se reparten por volumen solo entre las seleccionadas.</li>
            <li><strong>Utilidad:</strong> tarifa menos costo total.</li>
            <li><strong>Margen %:</strong> utilidad dividida por la tarifa. Un margen negativo indica que la tarifa no cubre el costo.</li>
          </ul>
          <p>
            El desglose muestra los componentes del costo; el costo total se calcula con las fórmulas configuradas en Configuración → Fórmulas de costos.
          </p>
        </AyudaPantalla>
      )}

      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        {!embebido && <h1 className="text-2xl font-bold text-slate-900">Evaluación Financiera por Sede</h1>}
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor="evaluador-sede">Sede</label>
            <select
              id="evaluador-sede"
              value={selectedSede}
              onChange={(event) => setSelectedSede(event.target.value)}
              title="Sede evaluada; el costo fijo se prorratea según su volumen."
              className="rounded-lg border border-slate-200 bg-white p-2 text-sm text-slate-800 shadow-sm"
            >
              {sedes.map((sede) => (
                <option key={sede.id} value={sede.id}>
                  {sede.nombre || `Sede #${sede.id}`}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor="evaluador-convenio">Convenio</label>
            <select
              id="evaluador-convenio"
              value={selectedConvenioId}
              onChange={(event) => setSelectedConvenioId(event.target.value)}
              title="Convenio cuya tarifa se compara con el costo real de cada examen."
              className="rounded-lg border border-slate-200 bg-white p-2 text-sm text-slate-800 shadow-sm"
            >
              {convenios.length === 0 ? <option value="">Cargando...</option> : null}
              {convenios.map((convenio) => (
                <option key={convenio.id} value={convenio.id}>{convenio.nombre_eps}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      {!loading && Array.isArray(evaluacion?.advertenciasPersonal) && evaluacion.advertenciasPersonal.length > 0 && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <p className="font-semibold">Advertencias de personal directo</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            {evaluacion.advertenciasPersonal.slice(0, 12).map((advertencia, indice) => (
              <li key={`${advertencia.rolId}-${indice}`}>
                <strong>{advertencia.cargo || advertencia.rolId}:</strong> {advertencia.mensaje}
              </li>
            ))}
          </ul>
          {evaluacion.advertenciasPersonal.length > 12 && (
            <p className="mt-1">Hay {evaluacion.advertenciasPersonal.length - 12} advertencia(s) adicional(es).</p>
          )}
        </div>
      )}

      {loading ? (
        <p className="text-slate-600">Calculando estructura de costos...</p>
      ) : evaluacion?.evaluacion?.length ? (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <TarjetaKpi
              titulo="Volumen mensual"
              valor={formatearNumero(totales.volumen)}
              ayuda="Volumen del convenio para la sede evaluada."
            />
            <TarjetaKpi
              titulo="Ingreso mensual"
              valor={formatearMoneda(totales.ingreso)}
              ayuda="Tarifa del convenio multiplicada por el volumen."
            />
            <TarjetaKpi
              titulo="Costo mensual"
              valor={formatearMoneda(totales.costo)}
              ayuda="Costo total de los exámenes de la sede."
              color="text-rose-700"
            />
            <TarjetaKpi
              titulo="Utilidad mensual"
              valor={formatearMoneda(totales.utilidad)}
              ayuda="Ingreso menos costo total."
              color={totales.utilidad >= 0 ? 'text-emerald-700' : 'text-rose-700'}
            />
            <TarjetaKpi
              titulo="Margen consolidado"
              valor={margenConsolidado === null ? '—' : `${formatearNumero(margenConsolidado, 2)} %`}
              ayuda="Utilidad dividida por el ingreso total."
              color={
                margenConsolidado === null
                  ? 'text-slate-900'
                  : margenConsolidado >= 0
                    ? 'text-emerald-700'
                    : 'text-rose-700'
              }
            />
          </div>

          {mostrarFijos && Array.isArray(evaluacion.costosFijosPorRubro) && evaluacion.costosFijosPorRubro.length > 0 && (
            <div className="mb-4 rounded-lg border border-slate-200 bg-white p-4 shadow">
              <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Costos fijos mensuales</p>
                  <h2 className="mt-1 text-lg font-bold text-slate-900">Detalle por rubro de la sede</h2>
                </div>
                <div className="text-right text-xs text-slate-500">
                  <p>Nómina administrativa total: <strong className="text-slate-700">{formatearMoneda(evaluacion.nominaAdminPersonal)}</strong></p>
                  <p className="mt-1">Nómina administrativa asignada a la sede: <strong className="text-slate-700">{formatearMoneda(evaluacion.nominaAdminAsignada)}</strong></p>
                  <p className="mt-1">Nómina administrativa compartida (distribuida): <strong className="text-slate-700">{formatearMoneda(evaluacion.nominaAdminDistribuida)}</strong></p>
                  <p className="mt-1">Indirectos de personal directo: <strong className="text-slate-700">{formatearMoneda(evaluacion.costosIndirectosPersonal)}</strong></p>
                  <p className="mt-1">Costos globales distribuidos: <strong className="text-slate-700">{formatearMoneda(evaluacion.costosGlobalesDistribuidos)}</strong></p>
                  <p className="mt-1">Total costos fijos: <strong className="text-slate-700">{formatearMoneda(evaluacion.costosFijosPorRubro.reduce((suma, rubro) => suma + (Number(rubro.valorMensual) || 0), 0))}</strong></p>
                  <button
                    type="button"
                    onClick={exportarFijos}
                    className="mt-2 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Exportar costos fijos
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-xs text-slate-600">
                  <thead>
                    <tr className="border-b border-slate-200 text-[10px] uppercase tracking-[0.12em] text-slate-500">
                      <th className="py-2 pr-3">Rubro</th>
                      <th className="py-2 pr-3">Grupo</th>
                      <th className="py-2 text-right">Valor mensual</th>
                    </tr>
                  </thead>
                  <tbody>
                    {evaluacion.costosFijosPorRubro.map((rubro) => (
                      <tr key={rubro.rubroId} className="border-b border-slate-100 last:border-0">
                        <td className="py-2 pr-3 font-medium text-slate-700">{rubro.rubroNombre}</td>
                        <td className="py-2 pr-3">{rubro.grupo}</td>
                        <td className="py-2 text-right font-semibold text-slate-700">{formatearMoneda(rubro.valorMensual)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {mostrarExamenes && (
          <div className="overflow-x-auto rounded-lg bg-white shadow">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 text-xs text-slate-500">
            <span>Convenio aplicado: <span className="font-semibold text-slate-700">{evaluacion.convenioNombre || 'Sin convenio'}</span></span>
            <button
              type="button"
              onClick={exportarExamenes}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar CSV
            </button>
          </div>
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b bg-gray-100 text-sm text-gray-600">
                <th className="p-3">Examen</th>
                <th className="p-3">Tarifa Convenio</th>
                <th className="p-3">Costo Total</th>
                <th className="p-3">Utilidad</th>
                <th className="p-3">Margen %</th>
              </tr>
            </thead>
            <tbody>
              {evaluacion.evaluacion.map((item) => {
                const detallePersonal = Array.isArray(item.detallePersonal) ? item.detallePersonal : [];

                return (
                  <Fragment key={item.examenId}>
                    <tr className="border-b hover:bg-gray-50">
                      <td className="p-3 font-medium">
                        <div className="flex flex-wrap items-center gap-2">
                          <span>{item.nombre}</span>
                          <button
                            type="button"
                            onClick={() => toggleDetalle(item.examenId)}
                            title="Ver de qué se compone el costo de este examen."
                            className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-600 transition hover:border-slate-300 hover:bg-slate-200"
                          >
                            {expandidos[item.examenId] ? 'Ocultar' : 'Desglose'}
                          </button>
                        </div>
                      </td>
                      <td className="p-3">{formatearMoneda(item.tarifaConvenio)}</td>
                      <td className="p-3 text-red-600">{formatearMoneda(item.costoTotal)}</td>
                      <td className={`p-3 font-bold ${Number(item.utilidad || 0) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {formatearMoneda(item.utilidad)}
                      </td>
                      <td className="p-3">
                        <span className={`rounded px-2 py-1 text-xs font-semibold ${Number(item.utilidad || 0) >= 0 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                          {item.margenPct === null || item.margenPct === undefined
                            ? '—'
                            : `${formatearNumero(item.margenPct, 1)}%`}
                        </span>
                      </td>
                    </tr>

                    {expandidos[item.examenId] && (
                      <tr className="border-b bg-slate-50">
                        <td colSpan={5} className="p-4">
                          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                            {[
                              { label: 'Personal directo', value: item.costoPersonalDirecto, help: 'Nómina: sueldo, provisiones y minutos.' },
                              { label: 'Honorarios fijos', value: item.costoPersonalHonorarios, help: 'Costo fijo por examen, sin minutos.' },
                              { label: 'Insumos', value: item.costoInsumos, help: 'Insumos detallados o costo directo de insumos.' },
                              { label: 'Depreciación', value: item.costoDepreciacion, help: 'Depreciación de equipos por uso en el examen.' },
                              { label: 'Costo fijo unitario', value: item.costoFijoProrrateado, help: 'Costos fijos de la sede divididos entre el volumen.' },
                            ].map((componente) => (
                              <div key={componente.label} className="rounded-xl border border-slate-200 bg-white p-3" title={componente.help}>
                                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">{componente.label}</p>
                                <p className="mt-1 text-sm font-semibold text-slate-800">{formatearMoneda(componente.value)}</p>
                                <p className="mt-1 text-[10px] leading-4 text-slate-500">{componente.help}</p>
                              </div>
                            ))}
                          </div>

                          <div className="mt-4 rounded-xl border border-slate-200 bg-white p-3">
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Detalle de personal</span>
                              <span className="text-xs text-slate-500">{detallePersonal.length} componente(s) de personal</span>
                            </div>

                            {detallePersonal.length === 0 ? (
                              <p className="text-xs text-slate-500">Este examen no tiene personal directo ni honorarios configurados.</p>
                            ) : (
                              <div className="overflow-x-auto">
                                <table className="min-w-full text-left text-xs text-slate-600">
                                  <thead>
                                    <tr className="border-b border-slate-200 text-[10px] uppercase tracking-[0.12em] text-slate-500">
                                      <th className="py-2 pr-3">Cargo / rol</th>
                                      <th className="py-2 pr-3">Categoría / método</th>
                                      <th className="py-2 pr-3 text-right">Minutos</th>
                                      <th className="py-2 pr-3 text-right">Costo/min</th>
                                      <th className="py-2 pr-3 text-right">Costo fijo</th>
                                      <th className="py-2 text-right">Costo</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {detallePersonal.map((rol) => {
                                      const esHonorario = rol.metodoCosto === 'fijo_examen' || rol.tipoVinculacion === 'honorarios';

                                      return (
                                        <tr key={`${rol.rolId}-${rol.metodoCosto || rol.tipoVinculacion}`} className="border-b border-slate-100 last:border-0">
                                          <td className="py-2 pr-3 font-medium text-slate-700">{rol.cargo || rol.rolId}</td>
                                          <td className="py-2 pr-3">
                                            <div className="flex flex-col gap-1">
                                              <span>{rol.categoria || '—'}</span>
                                              <span className={`w-fit rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase ring-1 ${esHonorario ? 'bg-cyan-50 text-cyan-700 ring-cyan-200' : 'bg-lime-50 text-lime-700 ring-lime-200'}`}>
                                                {esHonorario ? 'Honorario fijo' : 'Directo por minutos'}
                                              </span>
                                            </div>
                                          </td>
                                          <td className="py-2 pr-3 text-right">
                                            {esHonorario
                                              ? '—'
                                              : Number(rol.minutos || 0).toLocaleString('es-CO', { maximumFractionDigits: 2 })}
                                          </td>
                                          <td className="py-2 pr-3 text-right">
                                            {esHonorario ? '—' : formatearMoneda(rol.costoMinuto)}
                                          </td>
                                          <td className="py-2 pr-3 text-right">
                                            {esHonorario ? formatearMoneda(rol.costoFijo) : '—'}
                                          </td>
                                          <td className="py-2 text-right font-semibold text-slate-700">{formatearMoneda(rol.costo)}</td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>
                            )}

                            <p className="mt-3 text-[10px] leading-4 text-slate-500">
                              El costo total de la fila se calcula con las fórmulas configuradas. El desglose muestra los componentes que alimentan esas fórmulas.
                            </p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
          )}

          {mostrarAnalitica && (
            <div className="space-y-4">
              <div className="grid gap-4 xl:grid-cols-2">
                <Barras
                  titulo="Composición mensual del costo"
                  items={composicion}
                />
                <Barras
                  titulo="Volumen mensual por examen"
                  items={volumenPorExamen}
                  formateador={(valor) => formatearNumero(valor)}
                />
              </div>
              <MargenExamenes items={margenes} />
            </div>
          )}
        </>
      ) : (
        <p className="text-gray-500">Seleccione una sede para ver el análisis de costos.</p>
      )}
    </div>
  );
}
