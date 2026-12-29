import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AyudaPantalla from '../components/AyudaPantalla';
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
        nombre: sede.nombre,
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
      <AyudaPantalla titulo="Ayuda · Paso 1: Sedes">
        <p>
          Registra las sedes y sus costos fijos mensuales. El volumen de la sede se administra en el paso 6 (Volúmenes) y aquí solo se muestra.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>ID:</strong> identifica la sede en todo el sistema; no se puede cambiar después de crearla.</li>
          <li><strong>Nombre:</strong> es el nombre visible en selectores, reportes y simulaciones.</li>
          <li><strong>Arriendo:</strong> valor mensual del alquiler de la sede.</li>
          <li><strong>Servicios:</strong> servicios públicos y otros gastos recurrentes de operación.</li>
          <li><strong>Nómina administrativa:</strong> costo mensual del personal administrativo de la sede.</li>
          <li><strong>Mantenimiento:</strong> mantenimiento, reparaciones y otros costos fijos.</li>
          <li><strong>Volumen inicial:</strong> volumen mensual esperado al crear la sede; después se ajusta por examen en Volúmenes.</li>
        </ul>
        <p>
          Para editar una sede existente, modifica su nombre o sus costos fijos en la fila y pulsa <strong>Guardar</strong>. Los cambios quedan registrados en Auditoría.
        </p>
      </AyudaPantalla>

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
          <input value={newSede.id} onChange={(event) => setNewSede({ ...newSede, id: event.target.value })} placeholder="ID" aria-label="ID de la sede" title="Identificador único de la sede; no se cambia después de crearla." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" required />
          <input value={newSede.nombre} onChange={(event) => setNewSede({ ...newSede, nombre: event.target.value })} placeholder="Nombre sede" aria-label="Nombre de la sede" title="Nombre visible de la sede en toda la aplicación." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 md:col-span-2 xl:col-span-1" required />
          <input type="number" min="0" value={newSede.arriendo} onChange={(event) => setNewSede({ ...newSede, arriendo: event.target.value })} placeholder="Arriendo" aria-label="Arriendo mensual" title="Alquiler mensual de la sede." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <input type="number" min="0" value={newSede.servicios} onChange={(event) => setNewSede({ ...newSede, servicios: event.target.value })} placeholder="Servicios" aria-label="Servicios públicos" title="Servicios públicos y gastos recurrentes de operación." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <input type="number" min="0" value={newSede.admin} onChange={(event) => setNewSede({ ...newSede, admin: event.target.value })} placeholder="Admin" aria-label="Nómina administrativa" title="Costo mensual de la nómina administrativa de la sede." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <input type="number" min="0" value={newSede.mtto} onChange={(event) => setNewSede({ ...newSede, mtto: event.target.value })} placeholder="Mantenimiento" aria-label="Mantenimiento y otros" title="Mantenimiento, reparaciones y otros costos fijos." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <input type="number" min="1" step="1" value={newSede.volumen} onChange={(event) => setNewSede({ ...newSede, volumen: event.target.value })} placeholder="Volumen" aria-label="Volumen mensual esperado" title="Volumen mensual esperado; luego se ajusta por examen en Volúmenes." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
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
                <td className="p-3 align-top">
                  {esAdministrador ? (
                    <input
                      value={sede.nombre ?? ''}
                      onChange={(event) => updateField(sede.id, 'nombre', event.target.value)}
                      aria-label={`Nombre de ${sede.id}`}
                      title="Nombre visible de la sede en toda la aplicación."
                      className="w-48 rounded border border-slate-200 bg-slate-50 p-2 font-semibold text-slate-900"
                    />
                  ) : (
                    <span className="font-semibold text-slate-900">{sede.nombre}</span>
                  )}
                  <div className="mt-1 text-[10px] font-normal uppercase tracking-[0.12em] text-slate-400">
                    ID: {sede.id}
                  </div>
                </td>
                <td className="p-3"><input aria-label={`Arriendo de ${sede.nombre}`} title="Alquiler mensual de la sede." disabled={!esAdministrador} value={sede.arriendo ?? 0} onChange={(event) => updateField(sede.id, 'arriendo', event.target.value)} className="w-32 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60" /></td>
                <td className="p-3"><input aria-label={`Servicios de ${sede.nombre}`} title="Servicios públicos y gastos recurrentes de operación." disabled={!esAdministrador} value={sede.servicios ?? 0} onChange={(event) => updateField(sede.id, 'servicios', event.target.value)} className="w-32 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60" /></td>
                <td className="p-3"><input aria-label={`Admin de ${sede.nombre}`} title="Costo mensual de la nómina administrativa de la sede." disabled={!esAdministrador} value={sede.admin ?? 0} onChange={(event) => updateField(sede.id, 'admin', event.target.value)} className="w-32 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60" /></td>
                <td className="p-3"><input aria-label={`Mantenimiento de ${sede.nombre}`} title="Mantenimiento, reparaciones y otros costos fijos." disabled={!esAdministrador} value={sede.mtto ?? 0} onChange={(event) => updateField(sede.id, 'mtto', event.target.value)} className="w-32 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60" /></td>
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
