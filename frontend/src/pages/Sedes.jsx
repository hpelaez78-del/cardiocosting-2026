import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axiosConfig';
import { ROLES } from '../auth/roles';
import { useAuth } from '../context/AuthContext';
import { useSedeContext } from '../context/SedeContext';

const nuevaSedeVacia = () => ({
  id: '',
  nombre: '',
  arriendo: 0,
  servicios: 0,
  admin: 0,
  mtto: 0,
  volumen: 1,
});

export default function Sedes() {
  const [sedes, setSedes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState('');
  const [newSede, setNewSede] = useState(nuevaSedeVacia);
  const [creating, setCreating] = useState(false);
  const { puede } = useAuth();
  const { setSedes: setSedesContext } = useSedeContext();

  const esAdministrador = puede(ROLES.ADMINISTRADOR);

  const fetchSedes = useCallback(async () => {
    setLoading(true);

    try {
      const res = await api.get('/sedes');
      const list = Array.isArray(res?.data) ? res.data : [];
      setSedes(list);
      setSedesContext(list);
      setError('');
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudieron cargar las sedes.');
    } finally {
      setLoading(false);
    }
  }, [setSedesContext]);

  useEffect(() => {
    fetchSedes();
  }, [fetchSedes]);

  const handleCreate = async (event) => {
    event.preventDefault();
    setCreating(true);
    setError('');

    try {
      await api.post('/sedes', {
        id: newSede.id,
        nombre: newSede.nombre,
        arriendo: Number(newSede.arriendo) || 0,
        servicios: Number(newSede.servicios) || 0,
        admin: Number(newSede.admin) || 0,
        mtto: Number(newSede.mtto) || 0,
        volumen: Number(newSede.volumen) || 1,
      });
      setNewSede(nuevaSedeVacia());
      await fetchSedes();
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo crear la sede.');
    } finally {
      setCreating(false);
    }
  };

  const handleSave = async (sede) => {
    setSavingId(sede.id);
    setError('');

    try {
      if (!esAdministrador) {
        return;
      }

      await api.put(`/sedes/${sede.id}`, {
        arriendo: Number(sede.arriendo) || 0,
        servicios: Number(sede.servicios) || 0,
        admin: Number(sede.admin) || 0,
        mtto: Number(sede.mtto) || 0,
      });

      await fetchSedes();
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo actualizar la sede.');
    } finally {
      setSavingId(null);
    }
  };

  const updateField = (id, field, value) => {
    setSedes((current) =>
      current.map((sede) => (sede.id === id ? { ...sede, [field]: value } : sede))
    );
  };

  if (loading) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-slate-600">Cargando sedes...</div>;
  }

  return (
    <div className="max-w-7xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-lime-700">Configuración</p>
          <h1 className="text-3xl font-bold text-slate-900">Sedes y Costos Fijos</h1>
        </div>
        <Link to="/volumenes" className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:border-slate-300">
          Volúmenes por examen
        </Link>
      </div>

      {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      {!esAdministrador && (
        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
          Tu rol no permite modificar los costos fijos de las sedes.{' '}
          {puede(ROLES.COORDINADOR_SEDE) && 'Los volúmenes por examen se editan en la sección Volúmenes.'}
        </div>
      )}

      {esAdministrador && (
        <form onSubmit={handleCreate} className="mb-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-4 xl:grid-cols-8">
          <input value={newSede.id} onChange={(event) => setNewSede({ ...newSede, id: event.target.value })} placeholder="ID" aria-label="ID de la sede" className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" required />
          <input value={newSede.nombre} onChange={(event) => setNewSede({ ...newSede, nombre: event.target.value })} placeholder="Nombre sede" aria-label="Nombre de la sede" className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 md:col-span-2 xl:col-span-1" required />
          <input type="number" min="0" value={newSede.arriendo} onChange={(event) => setNewSede({ ...newSede, arriendo: event.target.value })} placeholder="Arriendo" aria-label="Arriendo mensual" className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <input type="number" min="0" value={newSede.servicios} onChange={(event) => setNewSede({ ...newSede, servicios: event.target.value })} placeholder="Servicios" aria-label="Servicios públicos" className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <input type="number" min="0" value={newSede.admin} onChange={(event) => setNewSede({ ...newSede, admin: event.target.value })} placeholder="Admin" aria-label="Nómina administrativa" className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <input type="number" min="0" value={newSede.mtto} onChange={(event) => setNewSede({ ...newSede, mtto: event.target.value })} placeholder="Mantenimiento" aria-label="Mantenimiento y otros" className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <input type="number" min="1" step="1" value={newSede.volumen} onChange={(event) => setNewSede({ ...newSede, volumen: event.target.value })} placeholder="Volumen" aria-label="Volumen mensual esperado" className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <button type="submit" disabled={creating} className="rounded bg-lime-600 px-3 py-2 font-medium text-white disabled:opacity-60">
            {creating ? 'Creando...' : 'Adicionar sede'}
          </button>
        </form>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full text-left text-sm text-slate-700">
          <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
            <tr>
              <th className="p-3">Sede</th>
              <th className="p-3">Arriendo</th>
              <th className="p-3">Servicios</th>
              <th className="p-3">Admin</th>
              <th className="p-3">Mantenimiento</th>
              <th className="p-3">Volumen total</th>
              <th className="p-3">Acción</th>
            </tr>
          </thead>
          <tbody>
            {sedes.map((sede) => (
              <tr key={sede.id} className="border-t border-slate-200">
                <td className="p-3 font-semibold text-slate-900">{sede.nombre}</td>
                <td className="p-3"><input aria-label={`Arriendo de ${sede.nombre}`} disabled={!esAdministrador} value={sede.arriendo ?? 0} onChange={(event) => updateField(sede.id, 'arriendo', event.target.value)} className="w-32 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60" /></td>
                <td className="p-3"><input aria-label={`Servicios de ${sede.nombre}`} disabled={!esAdministrador} value={sede.servicios ?? 0} onChange={(event) => updateField(sede.id, 'servicios', event.target.value)} className="w-32 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60" /></td>
                <td className="p-3"><input aria-label={`Admin de ${sede.nombre}`} disabled={!esAdministrador} value={sede.admin ?? 0} onChange={(event) => updateField(sede.id, 'admin', event.target.value)} className="w-32 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60" /></td>
                <td className="p-3"><input aria-label={`Mantenimiento de ${sede.nombre}`} disabled={!esAdministrador} value={sede.mtto ?? 0} onChange={(event) => updateField(sede.id, 'mtto', event.target.value)} className="w-32 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60" /></td>
                <td className="p-3 text-slate-700">{Number(sede.volumen || 0).toLocaleString('es-CO')}</td>
                <td className="p-3">
                  {esAdministrador ? (
                    <button onClick={() => handleSave(sede)} disabled={savingId === sede.id} className="rounded bg-lime-600 px-3 py-2 font-medium text-white disabled:opacity-50">
                      {savingId === sede.id ? 'Guardando...' : 'Guardar'}
                    </button>
                  ) : (
                    <span className="text-xs text-slate-500">Solo lectura</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
