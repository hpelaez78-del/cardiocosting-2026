import { useEffect, useState } from 'react';
import api from '../api/axiosConfig';
import AyudaPantalla from '../components/AyudaPantalla';
import { useSedeContext } from '../context/SedeContext';
import useConvenioSeleccionado from '../hooks/useConvenioSeleccionado';

const formatCOP = (value) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

export default function EvaluadorSede() {
  const { sedes, selectedSede, setSelectedSede } = useSedeContext();
  const [convenios, setConvenios] = useState([]);
  const [selectedConvenioId, setSelectedConvenioId] = useConvenioSeleccionado();
  const [evaluacion, setEvaluacion] = useState(null);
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

  return (
    <div className="max-w-7xl">
      <AyudaPantalla titulo="Ayuda · Paso 7: Evaluador">
        <p>
          Compara la tarifa del convenio con el costo real de cada examen y su margen. Este es el paso previo a la simulación.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Sede:</strong> sede evaluada. El costo fijo se prorratea según su volumen.</li>
          <li><strong>Convenio:</strong> tarifa con la que se valora cada examen.</li>
          <li><strong>Tarifa convenio:</strong> precio acordado para el examen en el convenio seleccionado.</li>
          <li><strong>Costo total:</strong> mano de obra + insumos + depreciación + costo fijo unitario, incluidos los costos fijos adicionales de la sede.</li>
          <li><strong>Utilidad:</strong> tarifa menos costo total.</li>
          <li><strong>Margen %:</strong> utilidad dividida por la tarifa. Un margen negativo indica que la tarifa no cubre el costo.</li>
        </ul>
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

      {loading ? (
        <p className="text-slate-600">Calculando estructura de costos...</p>
      ) : evaluacion?.evaluacion?.length ? (
        <div className="overflow-hidden rounded-lg bg-white shadow">
          <div className="border-b border-slate-200 px-4 py-3 text-xs text-slate-500">
            Convenio aplicado: <span className="font-semibold text-slate-700">{evaluacion.convenioNombre || 'Tarifa SOAT de referencia'}</span>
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
              {evaluacion.evaluacion.map((item) => (
                <tr key={item.examenId} className="border-b hover:bg-gray-50">
                  <td className="p-3 font-medium">{item.nombre}</td>
                  <td className="p-3">{formatCOP(item.tarifaConvenio)}</td>
                  <td className="p-3 text-red-600">{formatCOP(item.costoTotal)}</td>
                  <td className={`p-3 font-bold ${Number(item.utilidad || 0) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {formatCOP(item.utilidad)}
                  </td>
                  <td className="p-3">
                    <span className={`rounded px-2 py-1 text-xs font-semibold ${Number(item.utilidad || 0) >= 0 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                      {item.margenPct === null || item.margenPct === undefined
                        ? '—'
                        : `${Number(item.margenPct).toFixed(1)}%`}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-gray-500">Seleccione una sede para ver el análisis de costos.</p>
      )}
    </div>
  );
}
