import { useEffect, useState } from 'react';
import api from '../../api/axiosConfig';
import { useAuth } from '../../context/AuthContext';

const GRUPOS = [
  'Personal',
  'Costos directos',
  'Infraestructura',
  'Administrativo',
  'Financiero',
  'Otros',
];

const nuevoRubro = () => ({
  nombre: '',
  grupo: 'Otros',
  activo: true,
  orden: 0,
});

export default function ConfiguracionRubrosCostos() {
  const { tienePermiso } = useAuth();
  const puedeEditar = tienePermiso('catalogos.editar');
  const [rubros, setRubros] = useState([]);
  const [nuevo, setNuevo] = useState(nuevoRubro);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  const cargar = async () => {
    setLoading(true);
    try {
      const res = await api.get('/rubros-costos');
      setRubros(Array.isArray(res?.data) ? res.data : []);
      setError('');
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudieron cargar los rubros.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  const actualizar = (id, campo, valor) => {
    setRubros((actual) =>
      actual.map((item) => (item.id === id ? { ...item, [campo]: valor } : item))
    );
  };

  const crear = async (event) => {
    event.preventDefault();
    setCreating(true);
    setError('');
    setMensaje('');

    try {
      await api.post('/rubros-costos', {
        nombre: nuevo.nombre,
        grupo: nuevo.grupo,
        activo: nuevo.activo,
        orden: Number(nuevo.orden) || 0,
      });
      setNuevo(nuevoRubro());
      setMensaje('Rubro creado correctamente.');
      await cargar();
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo crear el rubro.');
    } finally {
      setCreating(false);
    }
  };

  const guardar = async (rubro) => {
    setSavingId(rubro.id);
    setError('');
    setMensaje('');

    try {
      await api.put(`/rubros-costos/${encodeURIComponent(rubro.id)}`, {
        nombre: rubro.nombre,
        grupo: rubro.grupo,
        activo: Boolean(rubro.activo),
        orden: Number(rubro.orden) || 0,
      });
      setMensaje('Rubro actualizado correctamente.');
      await cargar();
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo actualizar el rubro.');
    } finally {
      setSavingId(null);
    }
  };

  const eliminar = async (rubro) => {
    if (!window.confirm(`¿Eliminar el rubro "${rubro.nombre}"?`)) {
      return;
    }
    setError('');
    setMensaje('');

    try {
      await api.delete(`/rubros-costos/${encodeURIComponent(rubro.id)}`);
      setMensaje('Rubro eliminado correctamente.');
      await cargar();
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo eliminar el rubro.');
    }
  };

  if (loading) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-slate-600">Cargando rubros...</div>;
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-xl font-bold text-slate-900">Rubros de costos</h2>
      <p className="mt-2 max-w-4xl text-sm leading-6 text-slate-600">
        Catálogo de clasificaciones para discriminar los costos. Cada costo adicional de una sede debe seleccionar un rubro.
        Los rubros del sistema se usan para clasificar los costos base y no se pueden eliminar.
      </p>

      {error && <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
      {mensaje && <div className="mt-4 rounded-xl border border-lime-200 bg-lime-50 p-3 text-sm text-lime-800">{mensaje}</div>}

      {puedeEditar && (
        <form onSubmit={crear} className="mt-5 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-[1fr_1fr_220px_100px_100px_auto]">
          <label className="flex flex-col gap-1 md:col-span-2">
            <span className="text-xs font-medium text-slate-500">Nombre</span>
            <input
              value={nuevo.nombre}
              onChange={(event) => setNuevo({ ...nuevo, nombre: event.target.value })}
              placeholder="Ej. Telefonía"
              aria-label="Nombre del nuevo rubro"
              className="rounded border border-slate-200 bg-white p-2 text-slate-800"
              required
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-500">Grupo</span>
            <select
              value={nuevo.grupo}
              onChange={(event) => setNuevo({ ...nuevo, grupo: event.target.value })}
              aria-label="Grupo del nuevo rubro"
              className="rounded border border-slate-200 bg-white p-2 text-slate-800"
            >
              {GRUPOS.map((grupo) => (
                <option key={grupo} value={grupo}>{grupo}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-500">Orden</span>
            <input
              type="number"
              min="0"
              max="9999"
              step="1"
              value={nuevo.orden}
              onChange={(event) => setNuevo({ ...nuevo, orden: event.target.value })}
              aria-label="Orden del nuevo rubro"
              className="rounded border border-slate-200 bg-white p-2 text-slate-800"
            />
          </label>
          <label className="flex items-end gap-2 pb-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={nuevo.activo}
              onChange={(event) => setNuevo({ ...nuevo, activo: event.target.checked })}
              aria-label="Rubro activo"
            />
            Activo
          </label>
          <div className="flex items-end">
            <button type="submit" disabled={creating} className="rounded bg-lime-600 px-4 py-2 font-medium text-white disabled:opacity-60">
              {creating ? 'Creando...' : 'Crear rubro'}
            </button>
          </div>
        </form>
      )}

      <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200">
        <table className="min-w-full text-left text-sm text-slate-700">
          <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
            <tr>
              <th className="p-3">ID</th>
              <th className="p-3">Nombre</th>
              <th className="p-3">Grupo</th>
              <th className="p-3">Orden</th>
              <th className="p-3">Activo</th>
              <th className="p-3">Acción</th>
            </tr>
          </thead>
          <tbody>
            {rubros.map((rubro) => (
              <tr key={rubro.id} className="border-t border-slate-200">
                <td className="p-3 font-mono text-xs text-slate-500">
                  {rubro.id}
                  {rubro.es_sistema && <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-[9px] font-semibold uppercase text-slate-500">Sistema</span>}
                </td>
                <td className="p-3">
                  <input
                    value={rubro.nombre ?? ''}
                    onChange={(event) => actualizar(rubro.id, 'nombre', event.target.value)}
                    aria-label={`Nombre de ${rubro.nombre}`}
                    disabled={!puedeEditar}
                    className="w-56 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:opacity-60"
                  />
                </td>
                <td className="p-3">
                  <select
                    value={rubro.grupo ?? 'Otros'}
                    onChange={(event) => actualizar(rubro.id, 'grupo', event.target.value)}
                    aria-label={`Grupo de ${rubro.nombre}`}
                    disabled={!puedeEditar}
                    className="w-44 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:opacity-60"
                  >
                    {GRUPOS.map((grupo) => (
                      <option key={grupo} value={grupo}>{grupo}</option>
                    ))}
                  </select>
                </td>
                <td className="p-3">
                  <input
                    type="number"
                    min="0"
                    max="9999"
                    step="1"
                    value={rubro.orden ?? 0}
                    onChange={(event) => actualizar(rubro.id, 'orden', event.target.value)}
                    aria-label={`Orden de ${rubro.nombre}`}
                    disabled={!puedeEditar}
                    className="w-20 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:opacity-60"
                  />
                </td>
                <td className="p-3">
                  <input
                    type="checkbox"
                    checked={Boolean(rubro.activo)}
                    onChange={(event) => actualizar(rubro.id, 'activo', event.target.checked)}
                    aria-label={`Activo ${rubro.nombre}`}
                    disabled={!puedeEditar}
                  />
                </td>
                <td className="p-3">
                  {puedeEditar ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => guardar(rubro)}
                        disabled={savingId === rubro.id}
                        className="rounded bg-lime-600 px-3 py-2 font-medium text-white disabled:opacity-50"
                      >
                        {savingId === rubro.id ? 'Guardando...' : 'Guardar'}
                      </button>
                      {!rubro.es_sistema && (
                        <button
                          type="button"
                          onClick={() => eliminar(rubro)}
                          className="rounded border border-rose-200 bg-rose-50 px-3 py-2 font-medium text-rose-700 hover:bg-rose-100"
                        >
                          Eliminar
                        </button>
                      )}
                    </div>
                  ) : (
                    <span className="text-xs text-slate-500">Solo lectura</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[11px] leading-4 text-slate-400">
        No se puede eliminar un rubro que esté asignado a un costo adicional. Puedes desactivarlo para que no aparezca en nuevos registros.
      </p>
    </div>
  );
}
