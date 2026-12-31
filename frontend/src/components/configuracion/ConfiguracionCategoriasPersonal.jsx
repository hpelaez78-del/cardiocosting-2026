import { useEffect, useState } from 'react';
import api from '../../api/axiosConfig';
import { useAuth } from '../../context/AuthContext';

const METODOS = [
  { value: 'minutos', label: 'Por minutos' },
  { value: 'fijo_examen', label: 'Fijo por examen' },
  { value: 'nomina_sede', label: 'Nómina de sede' },
  { value: 'nomina_distribuida', label: 'Nómina distribuida por volumen' },
];

const METODO_LABEL = Object.fromEntries(METODOS.map((item) => [item.value, item.label]));
const nuevaCategoria = () => ({
  nombre: '',
  metodo_costo: 'minutos',
  activo: true,
  orden: 0,
});

export default function ConfiguracionCategoriasPersonal() {
  const { tienePermiso } = useAuth();
  const puedeEditar = tienePermiso('catalogos.editar');
  const [categorias, setCategorias] = useState([]);
  const [nueva, setNueva] = useState(nuevaCategoria);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');

  const cargar = async () => {
    setLoading(true);
    try {
      const res = await api.get('/categorias-personal');
      setCategorias(Array.isArray(res?.data) ? res.data : []);
      setError('');
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudieron cargar las categorías.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  const actualizar = (id, campo, valor) => {
    setCategorias((actual) =>
      actual.map((item) => (item.id === id ? { ...item, [campo]: valor } : item))
    );
  };

  const crear = async (event) => {
    event.preventDefault();
    setCreating(true);
    setError('');
    setMensaje('');

    try {
      await api.post('/categorias-personal', {
        nombre: nueva.nombre,
        metodo_costo: nueva.metodo_costo,
        activo: nueva.activo,
        orden: Number(nueva.orden) || 0,
      });
      setNueva(nuevaCategoria());
      setMensaje('Categoría creada correctamente.');
      await cargar();
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo crear la categoría.');
    } finally {
      setCreating(false);
    }
  };

  const guardar = async (categoria) => {
    setSavingId(categoria.id);
    setError('');
    setMensaje('');

    try {
      await api.put(`/categorias-personal/${encodeURIComponent(categoria.id)}`, {
        nombre: categoria.nombre,
        metodo_costo: categoria.metodo_costo,
        activo: Boolean(categoria.activo),
        orden: Number(categoria.orden) || 0,
      });
      setMensaje('Categoría actualizada correctamente.');
      await cargar();
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo actualizar la categoría.');
    } finally {
      setSavingId(null);
    }
  };

  const eliminar = async (categoria) => {
    if (!window.confirm(`¿Eliminar la categoría "${categoria.nombre}"?`)) {
      return;
    }
    setError('');
    setMensaje('');

    try {
      await api.delete(`/categorias-personal/${encodeURIComponent(categoria.id)}`);
      setMensaje('Categoría eliminada correctamente.');
      await cargar();
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo eliminar la categoría.');
    }
  };

  if (loading) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-slate-600">Cargando categorías...</div>;
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-xl font-bold text-slate-900">Categorías de personal</h2>
      <p className="mt-2 max-w-4xl text-sm leading-6 text-slate-600">
        Clasifica al personal y define cómo se costea cada categoría. Directos, Honorarios y Administrativos son categorías
        del sistema; puedes crear las adicionales que necesites.
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5 text-slate-500">
        <li><strong>Por minutos:</strong> se costea con sueldo, provisiones y las horas mensuales globales; se asigna a exámenes por minutos.</li>
        <li><strong>Fijo por examen:</strong> se define un costo fijo por examen en Exámenes.</li>
        <li><strong>Nómina de sede:</strong> el sueldo con provisiones se suma a la nómina administrativa de la sede del rol.</li>
      </ul>

      {error && <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
      {mensaje && <div className="mt-4 rounded-xl border border-lime-200 bg-lime-50 p-3 text-sm text-lime-800">{mensaje}</div>}

      {puedeEditar && (
        <form onSubmit={crear} className="mt-5 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-[1fr_1fr_220px_100px_100px_auto]">
          <label className="flex flex-col gap-1 md:col-span-2">
            <span className="text-xs font-medium text-slate-500">Nombre</span>
            <input
              value={nueva.nombre}
              onChange={(event) => setNueva({ ...nueva, nombre: event.target.value })}
              placeholder="Ej. Técnicos"
              aria-label="Nombre de la nueva categoría"
              className="rounded border border-slate-200 bg-white p-2 text-slate-800"
              required
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-500">Método de costo</span>
            <select
              value={nueva.metodo_costo}
              onChange={(event) => setNueva({ ...nueva, metodo_costo: event.target.value })}
              aria-label="Método de costo de la nueva categoría"
              className="rounded border border-slate-200 bg-white p-2 text-slate-800"
            >
              {METODOS.map((metodo) => (
                <option key={metodo.value} value={metodo.value}>{metodo.label}</option>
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
              value={nueva.orden}
              onChange={(event) => setNueva({ ...nueva, orden: event.target.value })}
              aria-label="Orden de la nueva categoría"
              className="rounded border border-slate-200 bg-white p-2 text-slate-800"
            />
          </label>
          <label className="flex items-end gap-2 pb-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={nueva.activo}
              onChange={(event) => setNueva({ ...nueva, activo: event.target.checked })}
              aria-label="Categoría activa"
            />
            Activa
          </label>
          <div className="flex items-end">
            <button type="submit" disabled={creating} className="rounded bg-lime-600 px-4 py-2 font-medium text-white disabled:opacity-60">
              {creating ? 'Creando...' : 'Crear categoría'}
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
              <th className="p-3">Método de costo</th>
              <th className="p-3">Orden</th>
              <th className="p-3">Activa</th>
              <th className="p-3">Acción</th>
            </tr>
          </thead>
          <tbody>
            {categorias.map((categoria) => (
              <tr key={categoria.id} className="border-t border-slate-200">
                <td className="p-3 font-mono text-xs text-slate-500">
                  {categoria.id}
                  {categoria.es_sistema && <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-[9px] font-semibold uppercase text-slate-500">Sistema</span>}
                </td>
                <td className="p-3">
                  <input
                    value={categoria.nombre ?? ''}
                    onChange={(event) => actualizar(categoria.id, 'nombre', event.target.value)}
                    aria-label={`Nombre de ${categoria.nombre}`}
                    disabled={!puedeEditar}
                    className="w-56 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:opacity-60"
                  />
                </td>
                <td className="p-3">
                  <select
                    value={categoria.metodo_costo ?? 'minutos'}
                    onChange={(event) => actualizar(categoria.id, 'metodo_costo', event.target.value)}
                    aria-label={`Método de costo de ${categoria.nombre}`}
                    disabled={!puedeEditar}
                    className="w-44 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:opacity-60"
                  >
                    {METODOS.map((metodo) => (
                      <option key={metodo.value} value={metodo.value}>{metodo.label}</option>
                    ))}
                  </select>
                </td>
                <td className="p-3">
                  <input
                    type="number"
                    min="0"
                    max="9999"
                    step="1"
                    value={categoria.orden ?? 0}
                    onChange={(event) => actualizar(categoria.id, 'orden', event.target.value)}
                    aria-label={`Orden de ${categoria.nombre}`}
                    disabled={!puedeEditar}
                    className="w-20 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:opacity-60"
                  />
                </td>
                <td className="p-3">
                  <input
                    type="checkbox"
                    checked={Boolean(categoria.activo)}
                    onChange={(event) => actualizar(categoria.id, 'activo', event.target.checked)}
                    aria-label={`Activa ${categoria.nombre}`}
                    disabled={!puedeEditar}
                  />
                </td>
                <td className="p-3">
                  {puedeEditar ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => guardar(categoria)}
                        disabled={savingId === categoria.id}
                        className="rounded bg-lime-600 px-3 py-2 font-medium text-white disabled:opacity-50"
                      >
                        {savingId === categoria.id ? 'Guardando...' : 'Guardar'}
                      </button>
                      {!categoria.es_sistema && (
                        <button
                          type="button"
                          onClick={() => eliminar(categoria)}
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
        No se puede cambiar el método de una categoría que ya tiene personal asignado. {METODO_LABEL.minutos} usa las horas globales de Parámetros de costos.
      </p>
    </div>
  );
}
