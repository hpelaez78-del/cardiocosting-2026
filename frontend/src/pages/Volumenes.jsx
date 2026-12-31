import { useCallback, useEffect, useState } from 'react';
import api from '../api/axiosConfig';
import AyudaPantalla from '../components/AyudaPantalla';
import { useAuth } from '../context/AuthContext';
import { useSedeContext } from '../context/SedeContext';
import { formatearNumero } from '../utils/formato';

export default function Volumenes() {
  const { sedes, setSedes, selectedSede, setSelectedSede } = useSedeContext();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const { tienePermiso } = useAuth();
  const puedeEditar = tienePermiso('volumenes.editar');

  const cargarVolumenes = useCallback(async () => {
    if (!selectedSede) {
      return;
    }

    setLoading(true);

    try {
      const res = await api.get(`/volumenes/sede/${encodeURIComponent(selectedSede)}`);
      setData(res.data);
      setError('');
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudieron cargar los volúmenes de la sede.');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [selectedSede]);

  useEffect(() => {
    cargarVolumenes();
  }, [cargarVolumenes]);

  const cambiarVolumen = (examenId, valor) => {
    setData((actual) => ({
      ...actual,
      volumenes: actual.volumenes.map((item) =>
        item.examenId === examenId ? { ...item, volumenMes: valor } : item
      ),
    }));
  };

  const handleSave = async () => {
    if (!data || !puedeEditar) {
      return;
    }

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      await api.put(`/volumenes/sede/${encodeURIComponent(selectedSede)}`, {
        volumenes: data.volumenes.map((item) => ({
          examen_id: item.examenId,
          volumen_mes: Number(item.volumenMes) || 0,
        })),
      });

      setSuccess('Volúmenes guardados correctamente.');
      await cargarVolumenes();

      const sedesRes = await api.get('/referencias');
      setSedes(Array.isArray(sedesRes?.data?.sedes) ? sedesRes.data.sedes : []);
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudieron guardar los volúmenes.');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-slate-600">Cargando volúmenes...</div>;
  }

  const volumenes = Array.isArray(data?.volumenes) ? data.volumenes : [];
  const totalCalculado = volumenes.reduce((suma, item) => suma + (Number(item.volumenMes) || 0), 0);

  return (
    <div className="max-w-7xl">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-sky-700">Planeación</p>
          <h1 className="text-2xl font-bold text-slate-900">Volumen mensual por sede y examen</h1>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor="volumenes-sede">Sede</label>
          <select
            id="volumenes-sede"
            value={selectedSede}
            onChange={(event) => setSelectedSede(event.target.value)}
            title="Sede cuyo volumen mensual se edita."
            className="rounded-lg border border-slate-200 bg-white p-2 text-sm text-slate-800 shadow-sm"
          >
            {sedes.map((sede) => (
              <option key={sede.id} value={sede.id}>{sede.nombre}</option>
            ))}
          </select>
        </div>
      </div>

      <AyudaPantalla titulo="Ayuda · Paso 7: Volúmenes">
        <p>
          Distribuye el volumen mensual de la sede entre los exámenes. El total de la sede es la suma de los volúmenes por examen.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Sede:</strong> sede cuyo volumen se está editando; el selector superior también la cambia.</li>
          <li><strong>Volumen por examen:</strong> pacientes o procedimientos esperados al mes. Debe ser un número entero.</li>
          <li><strong>Origen explícito:</strong> existen volúmenes guardados para esta sede y se usan tal cual.</li>
          <li><strong>Origen distribuido:</strong> no hay volúmenes explícitos y el sistema reparte el volumen total de la sede según el volumen global de cada examen (mix).</li>
        </ul>
        <p>
          Al guardar se actualiza el volumen total de la sede y se recalcula el costo fijo por unidad. Si no hay volúmenes explícitos, se sigue usando la distribución proporcional.
        </p>
      </AyudaPantalla>

      {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
      {success && <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{success}</div>}

      <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
        {data?.origen === 'explicito'
          ? 'Esta sede ya tiene volúmenes explícitos por examen.'
          : 'Esta sede aún no tiene volúmenes explícitos. Se muestra un reparto proporcional inicial según el mix global de exámenes; al guardar quedará fijado para esta sede.'}
      </div>

      {!puedeEditar && (
        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
          Tu rol solo permite consultar los volúmenes.
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full text-left text-sm text-slate-700">
          <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
            <tr>
              <th className="px-4 py-3">Examen</th>
              <th className="px-4 py-3">Código</th>
              <th className="px-4 py-3 text-right">Volumen global</th>
              <th className="px-4 py-3 text-right">Volumen mensual</th>
              <th className="px-4 py-3 text-right">Participación</th>
            </tr>
          </thead>
          <tbody>
            {volumenes.map((item) => (
              <tr key={item.examenId} className="border-t border-slate-200">
                <td className="px-4 py-3 font-medium text-slate-900">{item.nombre}</td>
                <td className="px-4 py-3 text-slate-500">{item.codigoCups || '-'}</td>
                <td className="px-4 py-3 text-right text-slate-500">{Number(item.volumenGlobal || 0).toLocaleString('es-CO')}</td>
                <td className="px-4 py-3 text-right">
                  <input
                    type="number"
                    min="0"
                    step="1"
                    aria-label={`Volumen mensual de ${item.nombre}`}
                    title="Volumen mensual del examen en esta sede; debe ser un número entero."
                    disabled={!puedeEditar}
                    value={item.volumenMes}
                    onChange={(event) => cambiarVolumen(item.examenId, event.target.value)}
                    className="w-28 rounded border border-slate-200 bg-slate-50 p-2 text-right text-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                </td>
                <td className="px-4 py-3 text-right">
                  {totalCalculado > 0 ? `${formatearNumero(((Number(item.volumenMes) || 0) / totalCalculado) * 100, 1)}%` : '0,0%'}
                </td>
              </tr>
            ))}
            <tr className="border-t border-slate-300 bg-slate-50 font-semibold text-slate-900">
              <td className="px-4 py-3" colSpan={3}>Total sede</td>
              <td className="px-4 py-3 text-right">{totalCalculado.toLocaleString('es-CO')}</td>
              <td className="px-4 py-3 text-right">100%</td>
            </tr>
          </tbody>
        </table>
      </div>

      {puedeEditar && (
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="rounded-xl bg-lime-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-600 disabled:opacity-60"
          >
            {saving ? 'Guardando...' : 'Guardar volúmenes'}
          </button>
        </div>
      )}
    </div>
  );
}
