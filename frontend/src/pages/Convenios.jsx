import { useCallback, useEffect, useState } from 'react';
import api from '../api/axiosConfig';
import AyudaPantalla from '../components/AyudaPantalla';
import MonedaInput from '../components/MonedaInput';
import { useAuth } from '../context/AuthContext';
import useConvenioSeleccionado from '../hooks/useConvenioSeleccionado';

export default function Convenios() {
  const [convenios, setConvenios] = useState([]);
  const [selectedConvenioId, setSelectedConvenioId] = useConvenioSeleccionado();
  const [tarifas, setTarifas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [newConvenio, setNewConvenio] = useState({ nombre_eps: '' });
  const [creating, setCreating] = useState(false);
  const { tienePermiso } = useAuth();
  const puedeEditar = tienePermiso('convenios.editar');

  const fetchConvenios = useCallback(async () => {
    setLoading(true);

    try {
      const res = await api.get('/convenios');
      const items = Array.isArray(res?.data) ? res.data : [];
      setConvenios(items);
      setSelectedConvenioId((actual) => {
        if (actual && items.some((item) => String(item.id) === String(actual))) {
          return actual;
        }

        return items[0] ? String(items[0].id) : '';
      });
      setError('');
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudieron cargar los convenios.');
    } finally {
      setLoading(false);
    }
  }, [setSelectedConvenioId]);

  const fetchTarifas = async (convenioId) => {
    if (!convenioId) return;

    try {
      const res = await api.get(`/convenios/${convenioId}/tarifas`);
      setTarifas(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudieron cargar las tarifas.');
    }
  };

  useEffect(() => {
    fetchConvenios();
  }, [fetchConvenios]);

  useEffect(() => {
    if (selectedConvenioId) {
      fetchTarifas(selectedConvenioId);
    }
  }, [selectedConvenioId]);

  const handleCreate = async (event) => {
    event.preventDefault();
    setCreating(true);
    setError('');

    try {
      const res = await api.post('/convenios', { nombre_eps: newConvenio.nombre_eps });
      const nuevoId = res?.data?.data?.id ?? res?.data?.id;
      if (nuevoId) {
        setSelectedConvenioId(String(nuevoId));
      }
      setNewConvenio({ nombre_eps: '' });
      await fetchConvenios();
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo crear el convenio.');
    } finally {
      setCreating(false);
    }
  };

  const handleTarifaChange = (index, value) => {
    setTarifas((current) =>
      current.map((item, idx) => (idx === index ? { ...item, tarifa_acordada: value } : item))
    );
  };

  const handleSave = async (tarifa) => {
    setSaving(true);
    setError('');

    try {
      await api.put('/convenios/tarifa', {
        convenio_id: Number(selectedConvenioId),
        examen_id: tarifa.examen_id,
        nueva_tarifa: Number(tarifa.tarifa_acordada) || 0,
      });
      await fetchTarifas(selectedConvenioId);
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo guardar la tarifa.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="max-w-6xl text-slate-600">Cargando convenios...</div>;

  return (
    <div className="max-w-6xl">
      <div className="mb-6">
        <p className="text-sm uppercase tracking-[0.2em] text-sky-700">Convenios</p>
        <h1 className="text-3xl font-bold text-slate-900">Matriz de Tarifas</h1>
      </div>

      <AyudaPantalla titulo="Ayuda · Paso 6: Convenios">
        <p>
          Define los convenios y la tarifa acordada para cada examen. Esta es la fuente de las tarifas que consulta
          Exámenes; el convenio <strong>General</strong> sirve como referencia cuando no hay una tarifa negociada.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Nombre del convenio:</strong> EPS o entidad con la que se negocia; se usa para identificarlo en todo el sistema.</li>
          <li><strong>Convenio:</strong> selecciona cuál vas a consultar o editar.</li>
          <li><strong>Tarifa acordada:</strong> valor que paga el convenio por cada examen.</li>
        </ul>
        <p>
          Guarda cada tarifa modificada. Las tarifas no se editan desde Exámenes. Los roles con permiso de edición de
          convenios pueden modificar tarifas.
        </p>
      </AyudaPantalla>

      {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      {!puedeEditar && (
        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
          Tu rol solo permite consultar las tarifas de convenios.
        </div>
      )}

      {puedeEditar && (
        <form onSubmit={handleCreate} className="mb-5 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:flex-row md:items-center">
          <input value={newConvenio.nombre_eps} onChange={(event) => setNewConvenio({ nombre_eps: event.target.value })} placeholder="Nombre del convenio" aria-label="Nombre del convenio" title="Nombre de la EPS o entidad del convenio." className="flex-1 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" required />
          <button type="submit" disabled={creating} className="rounded bg-lime-600 px-4 py-2 font-medium text-white disabled:opacity-60">
            {creating ? 'Creando...' : 'Adicionar convenio'}
          </button>
        </form>
      )}

      <div className="mb-5 flex items-center gap-3">
        <label className="text-sm font-medium text-slate-700" htmlFor="convenio-select">Convenio</label>
        <select id="convenio-select" value={selectedConvenioId} onChange={(event) => setSelectedConvenioId(event.target.value)} title="Convenio que se consulta o edita." className="rounded border border-slate-200 bg-white p-2 text-slate-800 shadow-sm">
          {convenios.map((item) => (
            <option key={item.id} value={item.id}>{item.nombre_eps}</option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full text-left text-sm text-slate-700">
          <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
            <tr>
              <th className="p-3">Examen</th>
              <th className="p-3">Código</th>
              <th className="p-3">Tarifa acordada</th>
              {puedeEditar && <th className="p-3">Guardar</th>}
            </tr>
          </thead>
          <tbody>
            {tarifas.map((item, index) => (
              <tr key={item.id ?? `${item.examen_id}-${index}`} className="border-t border-slate-200">
                <td className="p-3 text-slate-900">{item.examen}</td>
                <td className="p-3 text-slate-500">{item.codigo_cups || '-'}</td>
                <td className="p-3">
                  <MonedaInput
                    aria-label={`Tarifa de ${item.examen}`}
                    title="Valor que paga el convenio por este examen."
                    disabled={!puedeEditar}
                    value={item.tarifa_acordada ?? 0}
                    onChange={(valor) => handleTarifaChange(index, valor)}
                    className="w-40 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-70"
                  />
                </td>
                {puedeEditar && (
                  <td className="p-3">
                    <button disabled={saving} onClick={() => handleSave(item)} className="rounded bg-lime-600 px-3 py-2 font-medium text-white disabled:opacity-60">
                      {saving ? 'Guardando...' : 'Guardar'}
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
