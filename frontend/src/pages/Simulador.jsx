import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import api from '../api/axiosConfig';
import AyudaPantalla from '../components/AyudaPantalla';
import { useAuth } from '../context/AuthContext';
import { useSedeContext } from '../context/SedeContext';
import useConvenioSeleccionado from '../hooks/useConvenioSeleccionado';

const formatCOP = (value) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

export default function Simulador() {
  const { sedes, selectedSede, setSelectedSede } = useSedeContext();
  const [convenios, setConvenios] = useState([]);
  const [insumosDetalle, setInsumosDetalle] = useState([]);
  const [selectedConvenioId, setSelectedConvenioId] = useConvenioSeleccionado();
  const [expandedExamenes, setExpandedExamenes] = useState({});
  const [evaluacion, setEvaluacion] = useState([]);
  const [incremento, setIncremento] = useState(0);
  const [volumen, setVolumen] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [nombreEscenario, setNombreEscenario] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState('');
  const [historial, setHistorial] = useState([]);
  const [errorHistorial, setErrorHistorial] = useState('');
  const { tienePermiso } = useAuth();
  const puedeGuardar = tienePermiso('simulador.guardar');

  useEffect(() => {
    const cargarConvenios = async () => {
      try {
        const res = await api.get('/referencias');
        const items = Array.isArray(res?.data?.convenios) ? res.data.convenios : [];
        setConvenios(items);

        const generalConvenioId = items.find(
          (item) => String(item.nombre_eps || '').trim().toLowerCase() === 'general'
        )?.id;

        setSelectedConvenioId((actual) => {
          if (actual && items.some((item) => String(item.id) === String(actual))) {
            return actual;
          }

          if (generalConvenioId) {
            return String(generalConvenioId);
          }

          return items[0] ? String(items[0].id) : '';
        });
      } catch (err) {
        console.error('No se pudieron cargar los convenios:', err);
      }
    };

    const cargarInsumos = async () => {
      try {
        const res = await api.get('/insumos');
        setInsumosDetalle(Array.isArray(res?.data) ? res.data : []);
      } catch (err) {
        console.error('No se pudieron cargar los insumos:', err);
      }
    };

    cargarConvenios();
    if (tienePermiso('insumos.ver')) {
      cargarInsumos();
    }
  }, [setSelectedConvenioId, tienePermiso]);

  const fetchData = useCallback(async () => {
    if (!selectedSede) {
      return;
    }

    try {
      const query = selectedConvenioId ? `?convenioId=${encodeURIComponent(selectedConvenioId)}` : '';
      const evaluacionRes = await api.get(`/evaluador/sede/${selectedSede}${query}`);
      const rows = Array.isArray(evaluacionRes?.data?.evaluacion) ? evaluacionRes.data.evaluacion : [];
      setEvaluacion(rows);
      setError('');
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo cargar el simulador.');
    } finally {
      setLoading(false);
    }
  }, [selectedSede, selectedConvenioId]);

  useEffect(() => {
    if (!selectedSede && sedes.length > 0) {
      setSelectedSede(sedes[0].id);
      return;
    }

    if (selectedSede) {
      fetchData();
    }
  }, [selectedSede, sedes, fetchData, setSelectedSede]);

  const cargarHistorial = useCallback(async () => {
    if (!selectedSede) {
      return;
    }

    try {
      const res = await api.get(
        `/simulaciones?sedeId=${encodeURIComponent(selectedSede)}&limit=20`
      );
      setHistorial(Array.isArray(res?.data) ? res.data : []);
      setErrorHistorial('');
    } catch (err) {
      setErrorHistorial(err?.response?.data?.error || 'No se pudo cargar el historial de escenarios.');
    }
  }, [selectedSede]);

  useEffect(() => {
    cargarHistorial();
  }, [cargarHistorial]);

  const filas = useMemo(
    () =>
      evaluacion.map((item) => {
        const factorVolumen = Math.max(0, 1 + volumen / 100);
        const tarifaSimulada = Number(item.tarifaConvenio || 0) * (1 + incremento / 100);
        const costoFijoBase = Number(item.costoFijoProrrateado || 0);
        const costoFijoSimulado = factorVolumen > 0 ? costoFijoBase / factorVolumen : 0;
        const costoTotalSimulado = Number(item.costoTotal || 0) - costoFijoBase + costoFijoSimulado;
        const margen = tarifaSimulada - costoTotalSimulado;
        const volumenAfectado = Number(item.vol_mes || 0) * factorVolumen;
        const balance = margen * volumenAfectado;

        return {
          ...item,
          tarifaSimulada,
          costoFijoSimulado,
          costoTotalSimulado,
          margen,
          volumenAfectado,
          balance,
        };
      }),
    [evaluacion, incremento, volumen]
  );

  const totalBalance = filas.reduce((sum, item) => sum + Number(item.balance || 0), 0);

  const guardarEscenario = async () => {
    if (!puedeGuardar) {
      return;
    }

    const nombre = nombreEscenario.trim();

    if (!nombre) {
      setError('Escribe un nombre para guardar el escenario.');
      return;
    }

    setGuardando(true);
    setError('');
    setMensaje('');

    try {
      await api.post('/simulaciones', {
        nombre,
        sedeId: selectedSede,
        convenioId: selectedConvenioId ? Number(selectedConvenioId) : null,
        incremento,
        volumen,
        filas: filas.map((item) => ({
          examenId: item.examenId,
          nombre: item.nombre,
          tarifaConvenio: Number(item.tarifaConvenio) || 0,
          tarifaSimulada: Number(item.tarifaSimulada) || 0,
          costoTotalSimulado: Number(item.costoTotalSimulado) || 0,
          margen: Number(item.margen) || 0,
          volumenAfectado: Number(item.volumenAfectado) || 0,
          balance: Number(item.balance) || 0,
        })),
      });

      setMensaje('Escenario guardado correctamente.');
      setNombreEscenario('');
      await cargarHistorial();
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo guardar el escenario.');
    } finally {
      setGuardando(false);
    }
  };

  const cargarEscenario = (item) => {
    const parametros = item.parametros || {};
    setIncremento(Number(parametros.incremento ?? item.incremento_porcentaje) || 0);
    setVolumen(Number(parametros.volumen) || 0);

    if (item.convenio_id) {
      const existe = convenios.some((convenio) => String(convenio.id) === String(item.convenio_id));

      if (existe) {
        setSelectedConvenioId(String(item.convenio_id));
      }
    }

    setMensaje(`Escenario "${item.nombre_escenario}" cargado.`);
    setError('');
  };

  const toggleExamen = (id) => {
    setExpandedExamenes((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  if (loading) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-slate-600">Cargando simulador...</div>;
  }

  return (
    <div className="max-w-7xl">
      <AyudaPantalla titulo="Ayuda · Paso 8: Simulador">
        <p>
          Prueba escenarios de tarifa y volumen sobre una sede y un convenio. Los escenarios se pueden guardar y recuperar del historial.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Sede:</strong> sede cuyo modelo de costos se va a simular.</li>
          <li><strong>Convenio:</strong> tarifa base del escenario.</li>
          <li><strong>Incremento tarifario %:</strong> porcentaje de ajuste sobre las tarifas del convenio.</li>
          <li><strong>Variación de volumen %:</strong> cambia el volumen de la sede y recalcula el costo fijo unitario; el costo fijo incluye los costos adicionales configurados en la sede.</li>
          <li><strong>Nombre del escenario:</strong> etiqueta con la que se guarda en el historial.</li>
        </ul>
        <p>
          El balance proyectado es la utilidad total del escenario. Un valor negativo indica que el escenario no es rentable. La variación de volumen también puede diluir o concentrar el costo fijo.
        </p>
      </AyudaPantalla>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-sky-700">Simulación</p>
          <h1 className="text-3xl font-bold text-slate-900">Proyección de Escenarios</h1>
        </div>
        <div className={`rounded-xl border px-4 py-3 text-right shadow-sm ${totalBalance >= 0 ? 'border-lime-200 bg-lime-50 text-lime-800' : 'border-rose-200 bg-rose-50 text-rose-800'}`}>
          <div className={`text-xs uppercase tracking-[0.2em] ${totalBalance >= 0 ? 'text-lime-700' : 'text-rose-700'}`}>Balance proyectado</div>
          <div className="text-2xl font-bold">{formatCOP(totalBalance)}</div>
        </div>
      </div>

      {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
      {mensaje && <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{mensaje}</div>}

      <div className="mb-6 grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-4">
        <div>
          <label className="mb-2 block text-sm text-slate-600" htmlFor="simulador-sede">Sede</label>
          <select id="simulador-sede" value={selectedSede} onChange={(event) => setSelectedSede(event.target.value)} title="Sede cuyo modelo de costos se simula." className="w-full rounded border border-slate-200 bg-slate-50 p-2 text-slate-800">
            {sedes.map((sede) => (
              <option key={sede.id} value={sede.id}>{sede.nombre}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-2 block text-sm text-slate-600" htmlFor="simulador-convenio">Convenio</label>
          <select
            id="simulador-convenio"
            value={selectedConvenioId}
            onChange={(event) => setSelectedConvenioId(event.target.value)}
            title="Convenio base del escenario."
            className="w-full rounded border border-slate-200 bg-slate-50 p-2 text-slate-800"
          >
            {convenios.length === 0 ? <option value="">Cargando...</option> : null}
            {convenios.map((convenio) => (
              <option key={convenio.id} value={convenio.id}>{convenio.nombre_eps}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-2 block text-sm text-slate-600" htmlFor="simulador-incremento">Incremento tarifario %</label>
          <input id="simulador-incremento" type="number" value={incremento} onChange={(event) => setIncremento(Number(event.target.value) || 0)} title="Porcentaje de ajuste sobre las tarifas del convenio." className="w-full rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
        </div>
        <div>
          <label className="mb-2 block text-sm text-slate-600" htmlFor="simulador-volumen">Variación de volumen %</label>
          <input id="simulador-volumen" type="number" value={volumen} onChange={(event) => setVolumen(Number(event.target.value) || 0)} title="Cambia el volumen de la sede y recalcula su costo fijo unitario." className="w-full rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
        </div>
      </div>

      <p className="mb-4 text-xs text-slate-600">
        La variación de volumen recalcula el costo fijo unitario de la sede; no solo escala la cantidad de exámenes.
      </p>

      {puedeGuardar && (
        <div className="mb-6 flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="min-w-[240px] flex-1">
            <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor="simulador-nombre">
              Nombre del escenario
            </label>
            <input
              id="simulador-nombre"
              value={nombreEscenario}
              onChange={(event) => setNombreEscenario(event.target.value)}
              placeholder="Ej. Incremento tarifario 2027"
              title="Nombre con el que se guarda el escenario en el historial."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-100"
            />
          </div>
          <button
            type="button"
            onClick={guardarEscenario}
            disabled={guardando}
            className="rounded-xl bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-500 disabled:opacity-60"
          >
            {guardando ? 'Guardando...' : 'Guardar escenario'}
          </button>
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full text-left text-sm text-slate-700">
          <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
            <tr>
              <th className="p-3">Examen</th>
              <th className="p-3">Tarifa base</th>
              <th className="p-3">Tarifa simulada</th>
              <th className="p-3">Costo total simulado</th>
              <th className="p-3">Margen</th>
              <th className="p-3">Balance</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((item) => {
              const detalleInsumos = insumosDetalle.filter((insumo) => insumo.examen_id === item.examenId);
              const subtotalInsumos = detalleInsumos.reduce((sum, insumo) => sum + Number(insumo.cantidad || 0) * Number(insumo.valor_unitario || 0), 0);

              return (
                <Fragment key={item.examenId}>
                  <tr className="border-t border-slate-200">
                    <td className="p-3 text-slate-900">
                      <div className="flex items-center gap-2">
                        <span>{item.nombre}</span>
                        {detalleInsumos.length > 0 && (
                          <button
                            type="button"
                            onClick={() => toggleExamen(item.examenId)}
                            className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-600 transition hover:border-slate-300 hover:bg-slate-200"
                          >
                            {expandedExamenes[item.examenId] ? 'Ocultar' : 'Insumos'}
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="p-3 text-slate-500">{formatCOP(item.tarifaConvenio)}</td>
                    <td className="p-3 text-sky-700">{formatCOP(item.tarifaSimulada)}</td>
                    <td className="p-3 text-rose-600">{formatCOP(item.costoTotalSimulado)}</td>
                    <td className={`p-3 font-semibold ${Number(item.margen || 0) >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {formatCOP(item.margen)}
                    </td>
                    <td className="p-3 font-semibold text-slate-900">{formatCOP(item.balance)}</td>
                  </tr>

                  {detalleInsumos.length > 0 && expandedExamenes[item.examenId] && (
                    <tr className="border-b border-slate-200 bg-slate-50">
                      <td colSpan={6} className="p-3">
                        <div className="rounded-xl border border-slate-200 bg-white p-3">
                          <div className="mb-2 flex items-center justify-between">
                            <span className="text-[10px] uppercase tracking-[0.2em] text-slate-500">Detalle de insumos</span>
                            <span className="text-xs text-slate-600">Subtotal: {formatCOP(subtotalInsumos)}</span>
                          </div>
                          <div className="space-y-1.5 text-xs text-slate-600">
                            {detalleInsumos.map((insumo) => (
                              <div key={insumo.id} className="flex items-center justify-between gap-3 rounded bg-slate-50 px-2 py-1">
                                <span>{insumo.nombre_insumo}</span>
                                <span className="text-slate-500">{Number(insumo.cantidad || 0)} × {formatCOP(insumo.valor_unitario)}</span>
                              </div>
                            ))}
                          </div>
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

      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Historial</p>
            <h2 className="text-lg font-bold text-slate-900">Escenarios guardados</h2>
          </div>
          <span className="text-xs text-slate-500">Últimos 20 de la sede seleccionada</span>
        </div>

        {errorHistorial && <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{errorHistorial}</div>}

        {historial.length === 0 ? (
          <p className="text-sm text-slate-500">Aún no hay escenarios guardados para esta sede.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm text-slate-700">
              <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
                <tr>
                  <th className="px-3 py-3">Nombre</th>
                  <th className="px-3 py-3">Fecha</th>
                  <th className="px-3 py-3">Usuario</th>
                  <th className="px-3 py-3 text-right">Incremento</th>
                  <th className="px-3 py-3 text-right">Volumen</th>
                  <th className="px-3 py-3">Convenio</th>
                  <th className="px-3 py-3 text-right">Balance</th>
                  <th className="px-3 py-3 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {historial.map((item) => (
                  <tr key={item.id} className="border-t border-slate-200">
                    <td className="px-3 py-3 font-medium text-slate-900">{item.nombre_escenario}</td>
                    <td className="px-3 py-3 text-slate-500">{new Date(item.created_at).toLocaleString('es-CO')}</td>
                    <td className="px-3 py-3 text-slate-500">{item.usuario_nombre || item.usuario_email || '-'}</td>
                    <td className="px-3 py-3 text-right">{Number(item.incremento_porcentaje || 0)}%</td>
                    <td className="px-3 py-3 text-right">{Number(item.parametros?.volumen ?? 0)}%</td>
                    <td className="px-3 py-3 text-slate-500">{item.convenio_nombre || '-'}</td>
                    <td className="px-3 py-3 text-right font-semibold text-slate-900">{formatCOP(item.total_balance)}</td>
                    <td className="px-3 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => cargarEscenario(item)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                      >
                        Cargar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
