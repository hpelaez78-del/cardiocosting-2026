import { Fragment, useEffect, useState } from 'react';
import api from '../api/axiosConfig';
import AyudaPantalla from '../components/AyudaPantalla';
import { useSedeContext } from '../context/SedeContext';
import useConvenioSeleccionado from '../hooks/useConvenioSeleccionado';
import { formatearMoneda, formatearNumero } from '../utils/formato';

export default function EvaluadorSede() {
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

  return (
    <div className="max-w-7xl">
      <AyudaPantalla titulo="Ayuda · Paso 9: Evaluador">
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
          <li><strong>Personal administrativo:</strong> su nómina se distribuye por volumen entre todas las sedes; no se asigna por minutos a los exámenes.</li>
          <li><strong>Utilidad:</strong> tarifa menos costo total.</li>
          <li><strong>Margen %:</strong> utilidad dividida por la tarifa. Un margen negativo indica que la tarifa no cubre el costo.</li>
        </ul>
        <p>
          El desglose muestra los componentes del costo; el costo total se calcula con las fórmulas configuradas en Configuración → Fórmulas de costos.
        </p>
      </AyudaPantalla>

      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-2xl font-bold text-slate-900">Evaluación Financiera por Sede</h1>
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
          {Array.isArray(evaluacion.costosFijosPorRubro) && evaluacion.costosFijosPorRubro.length > 0 && (
            <div className="mb-4 rounded-lg border border-slate-200 bg-white p-4 shadow">
              <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Costos fijos mensuales</p>
                  <h2 className="mt-1 text-lg font-bold text-slate-900">Detalle por rubro de la sede</h2>
                </div>
                <div className="text-right text-xs text-slate-500">
                  <p>Nómina administrativa distribuida desde Personal: <strong className="text-slate-700">{formatearMoneda(evaluacion.nominaAdminPersonal)}</strong></p>
                  <p className="mt-1">Indirectos de personal directo: <strong className="text-slate-700">{formatearMoneda(evaluacion.costosIndirectosPersonal)}</strong></p>
                  <p className="mt-1">Costos globales distribuidos: <strong className="text-slate-700">{formatearMoneda(evaluacion.costosGlobalesDistribuidos)}</strong></p>
                  <p className="mt-1">Total costos fijos: <strong className="text-slate-700">{formatearMoneda(evaluacion.costosFijosPorRubro.reduce((suma, rubro) => suma + (Number(rubro.valorMensual) || 0), 0))}</strong></p>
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

          <div className="overflow-x-auto rounded-lg bg-white shadow">
          <div className="border-b border-slate-200 px-4 py-3 text-xs text-slate-500">
            Convenio aplicado: <span className="font-semibold text-slate-700">{evaluacion.convenioNombre || 'Sin convenio'}</span>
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
        </>
      ) : (
        <p className="text-gray-500">Seleccione una sede para ver el análisis de costos.</p>
      )}
    </div>
  );
}
