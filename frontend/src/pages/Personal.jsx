import { useEffect, useState } from 'react';
import api from '../api/axiosConfig';
import AyudaPantalla from '../components/AyudaPantalla';
import { useAuth } from '../context/AuthContext';

const nuevoRolVacio = () => ({
  id: '',
  cargo: '',
  sueldo_base: 0,
  prov_pct: 52,
  horas_mes: 160,
});

export default function Personal() {
  const [personal, setPersonal] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingId, setSavingId] = useState(null);
  const [newRol, setNewRol] = useState(nuevoRolVacio);
  const [creating, setCreating] = useState(false);
  const { tienePermiso } = useAuth();
  const esAdministrador = tienePermiso('personal.editar');

  const fetchPersonal = async () => {
    setLoading(true);

    try {
      const res = await api.get('/personal');
      setPersonal(Array.isArray(res?.data) ? res.data : []);
      setError('');
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo cargar el personal.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPersonal();
  }, []);

  const handleCreate = async (event) => {
    event.preventDefault();
    setCreating(true);
    setError('');

    try {
      await api.post('/personal', {
        id: newRol.id,
        cargo: newRol.cargo,
        sueldo_base: Number(newRol.sueldo_base) || 0,
        prov_pct: Number(newRol.prov_pct) || 0,
        horas_mes: Number(newRol.horas_mes) || 1,
      });
      setNewRol(nuevoRolVacio());
      await fetchPersonal();
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo crear el rol.');
    } finally {
      setCreating(false);
    }
  };

  const handleSave = async (rol) => {
    setSavingId(rol.id);
    setError('');

    try {
      await api.put(`/personal/${rol.id}`, {
        sueldo_base: Number(rol.sueldo_base) || 0,
        prov_pct: Number(rol.prov_pct) || 0,
        horas_mes: Number(rol.horas_mes) || 1,
      });
      await fetchPersonal();
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo actualizar el rol.');
    } finally {
      setSavingId(null);
    }
  };

  const updateField = (id, field, value) => {
    setPersonal((current) =>
      current.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  if (loading) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-slate-600">Cargando personal...</div>;
  }

  return (
    <div className="max-w-6xl">
      <AyudaPantalla titulo="Ayuda · Paso 2: Personal">
        <p>
          Define el costo mensual de cada rol. El sistema calcula el costo por minuto a partir del sueldo, las provisiones y las horas laborales.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>ID:</strong> identificador del rol; no se modifica después de crearlo.</li>
          <li><strong>Cargo / rol:</strong> nombre visible del perfil de personal.</li>
          <li><strong>Sueldo base:</strong> salario mensual sin provisiones.</li>
          <li><strong>% provisiones:</strong> porcentaje adicional para prestaciones y seguridad social.</li>
          <li><strong>Horas/mes:</strong> horas laborales efectivas al mes; se usan para calcular el costo por minuto.</li>
        </ul>
        <p>
          La fórmula por defecto del costo por minuto es: sueldo base × (1 + provisiones / 100) ÷ horas/mes ÷ 60; puedes cambiarla en Configuración → Fórmulas de costos. Los roles <strong>medico</strong> y <strong>asistencial</strong> usan los minutos base de cada examen; los roles adicionales se usan cuando les asignas minutos en Exámenes.
        </p>
        <p>
          Para actualizar un rol existente, edita su fila y pulsa <strong>Guardar</strong>.
        </p>
      </AyudaPantalla>

      <div className="mb-6">
        <p className="text-sm uppercase tracking-[0.2em] text-sky-700">Nómina</p>
        <h1 className="text-3xl font-bold text-slate-900">Personal y Costos por Rol</h1>
      </div>

      {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      {!esAdministrador && (
        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
          Tu rol solo permite consultar los costos de personal.
        </div>
      )}

      <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
        El cálculo usa los roles <strong>medico</strong> y <strong>asistencial</strong> con los minutos base de cada examen. Los roles adicionales que crees aquí se aplican cuando les asignas minutos por examen en la pantalla <strong>Exámenes</strong>.
      </div>

      {esAdministrador && (
        <form onSubmit={handleCreate} className="mb-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-3 xl:grid-cols-6">
          <input value={newRol.id} onChange={(event) => setNewRol({ ...newRol, id: event.target.value })} placeholder="ID" aria-label="ID del rol" title="Identificador único del rol; no se cambia después de crearlo." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" required />
          <input value={newRol.cargo} onChange={(event) => setNewRol({ ...newRol, cargo: event.target.value })} placeholder="Cargo / rol" aria-label="Nombre del cargo" title="Nombre visible del rol o cargo." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 md:col-span-2 xl:col-span-1" required />
          <input type="number" min="0" value={newRol.sueldo_base} onChange={(event) => setNewRol({ ...newRol, sueldo_base: event.target.value })} placeholder="Sueldo base" aria-label="Sueldo base" title="Salario mensual sin provisiones." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <input type="number" min="0" max="100" value={newRol.prov_pct} onChange={(event) => setNewRol({ ...newRol, prov_pct: event.target.value })} placeholder="% provisiones" aria-label="Porcentaje de provisiones" title="Porcentaje adicional para prestaciones y seguridad social." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <input type="number" min="1" max="744" step="1" value={newRol.horas_mes} onChange={(event) => setNewRol({ ...newRol, horas_mes: event.target.value })} placeholder="Horas/mes" aria-label="Horas mensuales" title="Horas laborales efectivas al mes; se usan para calcular el costo por minuto." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <button type="submit" disabled={creating} className="rounded bg-lime-600 px-3 py-2 font-medium text-white disabled:opacity-60">
            {creating ? 'Creando...' : 'Adicionar rol'}
          </button>
        </form>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full text-left text-sm text-slate-700">
          <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
            <tr>
              <th className="p-3">Rol</th>
              <th className="p-3">Sueldo base</th>
              <th className="p-3">% provisiones</th>
              <th className="p-3">Horas/mes</th>
              <th className="p-3">Acción</th>
            </tr>
          </thead>
          <tbody>
            {personal.map((rol) => (
              <tr key={rol.id} className="border-t border-slate-200">
                <td className="p-3 font-semibold text-slate-900">{rol.cargo || rol.nombre}</td>
                <td className="p-3"><input aria-label={`Sueldo de ${rol.cargo || rol.id}`} title="Salario mensual sin provisiones." disabled={!esAdministrador} value={rol.sueldo_base ?? 0} onChange={(event) => updateField(rol.id, 'sueldo_base', event.target.value)} className="w-36 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60" /></td>
                <td className="p-3"><input aria-label={`Provisiones de ${rol.cargo || rol.id}`} title="Porcentaje adicional para prestaciones y seguridad social." disabled={!esAdministrador} value={rol.prov_pct ?? 0} onChange={(event) => updateField(rol.id, 'prov_pct', event.target.value)} className="w-24 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60" /></td>
                <td className="p-3"><input aria-label={`Horas mensuales de ${rol.cargo || rol.id}`} title="Horas laborales efectivas al mes; se usan para calcular el costo por minuto." disabled={!esAdministrador} value={rol.horas_mes ?? 1} onChange={(event) => updateField(rol.id, 'horas_mes', event.target.value)} className="w-24 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60" /></td>
                <td className="p-3">
                  {esAdministrador ? (
                    <button onClick={() => handleSave(rol)} disabled={savingId === rol.id} className="rounded bg-lime-600 px-3 py-2 font-medium text-white disabled:opacity-50">
                      {savingId === rol.id ? 'Guardando...' : 'Guardar'}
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
