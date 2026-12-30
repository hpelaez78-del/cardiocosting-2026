import { useEffect, useState } from 'react';
import api from '../api/axiosConfig';
import AyudaPantalla from '../components/AyudaPantalla';
import { useAuth } from '../context/AuthContext';

const TIPOS_VINCULACION = [
  { value: 'directo', label: 'Directo' },
  { value: 'honorarios', label: 'Honorarios' },
];

const nuevoRolVacio = () => ({
  id: '',
  cargo: '',
  sueldo_base: 0,
  prov_pct: 52,
  horas_mes: 160,
  tipo_vinculacion: 'directo',
});

const formatCosto = (value) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const etiquetaTipo = (tipo) =>
  TIPOS_VINCULACION.find((item) => item.value === tipo)?.label || 'Directo (nómina)';

const provisionPorDefecto = (tipo) => (tipo === 'honorarios' ? 0 : 52);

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
        tipo_vinculacion: newRol.tipo_vinculacion,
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
        tipo_vinculacion: rol.tipo_vinculacion,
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

  const cambiarTipoNuevo = (tipo) => {
    setNewRol((current) => {
      const provisiones =
        current.prov_pct === provisionPorDefecto(current.tipo_vinculacion)
          ? provisionPorDefecto(tipo)
          : current.prov_pct;

      return { ...current, tipo_vinculacion: tipo, prov_pct: provisiones };
    });
  };

  const cambiarTipoRol = (id, tipo) => {
    setPersonal((current) =>
      current.map((item) => {
        if (item.id !== id) {
          return item;
        }

        const provisiones =
          Number(item.prov_pct) === provisionPorDefecto(item.tipo_vinculacion)
            ? provisionPorDefecto(tipo)
            : item.prov_pct;

        return { ...item, tipo_vinculacion: tipo, prov_pct: provisiones };
      })
    );
  };

  if (loading) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-slate-600">Cargando personal...</div>;
  }

  return (
    <div className="max-w-7xl">
      <AyudaPantalla titulo="Ayuda · Paso 2: Personal">
        <p>
          Define el costo mensual del personal directo y los roles de honorarios. El personal directo se costea por minuto a partir del sueldo, las provisiones y las horas; los honorarios tienen un costo fijo por examen.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Directo (nómina):</strong> personal vinculado laboralmente. Normalmente aplica provisiones (el valor inicial es 52%). Se costea por minutos en Exámenes.</li>
          <li><strong>Honorarios:</strong> personal contratado por honorarios. Su costo es un valor fijo por examen, que se configura en Exámenes → Honorarios fijos. No se calcula por minutos.</li>
          <li><strong>ID:</strong> identificador único del rol; no se modifica después de crearlo. Ejemplo: <code>medico_2</code>, <code>anestesiologo_1</code>.</li>
          <li><strong>Cargo / rol:</strong> nombre visible del perfil o contratista.</li>
          <li><strong>Sueldo base:</strong> valor mensual antes de provisiones, solo para personal directo.</li>
          <li><strong>% provisiones:</strong> porcentaje adicional para prestaciones y seguridad social del personal directo.</li>
          <li><strong>Horas/mes:</strong> horas laborales del personal directo; se usan para calcular su costo por minuto.</li>
        </ul>
        <p>
          <strong>El costo de personal de cada examen suma al personal directo y a los honorarios.</strong> El costo directo por minuto se calcula con la fórmula <code>costo_minuto</code>; los honorarios fijos se configuran por examen en el paso <strong>Exámenes</strong>.
        </p>
        <p>
          <strong>Para incluir más personal:</strong> crea el rol con el formulario superior y elige su tipo. Si es directo, completa sueldo, provisiones y horas y luego asígnale minutos en Exámenes. Si es de honorarios, después define su costo fijo por examen en Exámenes → Honorarios fijos.
        </p>
      </AyudaPantalla>

      <div className="mb-6">
        <p className="text-sm uppercase tracking-[0.2em] text-sky-700">Nómina y honorarios</p>
        <h1 className="text-3xl font-bold text-slate-900">Personal Directo y Honorarios</h1>
      </div>

      {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      {!esAdministrador && (
        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
          Tu rol solo permite consultar los costos de personal.
        </div>
      )}

      <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
        El costo de personal de cada examen suma <strong>personal directo</strong> (por minutos) y <strong>personal por honorarios</strong> (costo fijo por examen). Los directos se asignan por minutos en <strong>Exámenes → Roles directos</strong>; los honorarios se configuran en <strong>Exámenes → Honorarios fijos</strong>.
      </div>

      {esAdministrador && (
        <form onSubmit={handleCreate} className="mb-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-3 xl:grid-cols-7">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-500">ID</span>
            <input value={newRol.id} onChange={(event) => setNewRol({ ...newRol, id: event.target.value })} placeholder="Ej. anestesiologo_1" aria-label="ID del rol" title="Identificador único del rol. Ejemplo: medico_2 o anestesiologo_1; no se cambia después de crearlo." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" required />
          </label>
          <label className="flex flex-col gap-1 md:col-span-2 xl:col-span-1">
            <span className="text-xs font-medium text-slate-500">Cargo / rol</span>
            <input value={newRol.cargo} onChange={(event) => setNewRol({ ...newRol, cargo: event.target.value })} placeholder="Nombre visible" aria-label="Nombre del cargo" title="Nombre visible del rol o cargo." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" required />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-500">Tipo de vinculación</span>
            <select value={newRol.tipo_vinculacion} onChange={(event) => cambiarTipoNuevo(event.target.value)} aria-label="Tipo de vinculación" title="Directo: nómina y costo por minutos. Honorarios: costo fijo por examen." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800">
              {TIPOS_VINCULACION.map((tipo) => (
                <option key={tipo.value} value={tipo.value}>{tipo.label}</option>
              ))}
            </select>
          </label>
          {newRol.tipo_vinculacion === 'honorarios' ? (
            <div className="flex items-end rounded-xl border border-cyan-200 bg-cyan-50 p-3 text-xs leading-5 text-cyan-800 md:col-span-3 xl:col-span-3">
              El costo de honorarios es fijo por examen. Se configura en Exámenes → Honorarios fijos; no se calcula por minutos.
            </div>
          ) : (
            <>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-slate-500">Sueldo base</span>
                <input type="number" min="0" value={newRol.sueldo_base} onChange={(event) => setNewRol({ ...newRol, sueldo_base: event.target.value })} placeholder="Sueldo base" aria-label="Sueldo base" title="Valor mensual antes de provisiones." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-slate-500">Provisiones (%)</span>
                <input type="number" min="0" max="100" value={newRol.prov_pct} onChange={(event) => setNewRol({ ...newRol, prov_pct: event.target.value })} placeholder="% provisiones" aria-label="Porcentaje de provisiones" title="Porcentaje adicional para prestaciones y seguridad social." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-slate-500">Horas/mes</span>
                <input type="number" min="1" max="744" step="1" value={newRol.horas_mes} onChange={(event) => setNewRol({ ...newRol, horas_mes: event.target.value })} placeholder="Horas/mes" aria-label="Horas mensuales" title="Horas laborales del personal directo; se usan para calcular el costo por minuto." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
              </label>
            </>
          )}
          <div className="flex items-end">
            <button type="submit" disabled={creating} className="w-full rounded bg-lime-600 px-3 py-2 font-medium text-white disabled:opacity-60">
              {creating ? 'Creando...' : 'Adicionar personal'}
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full text-left text-sm text-slate-700">
          <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
            <tr>
              <th className="p-3">Cargo / rol</th>
              <th className="p-3">Tipo</th>
              <th className="p-3">Sueldo base</th>
              <th className="p-3">% provisiones</th>
              <th className="p-3">Horas/mes</th>
              <th className="p-3">Costo/hora</th>
              <th className="p-3">Costo/mín</th>
              <th className="p-3">Acción</th>
            </tr>
          </thead>
          <tbody>
            {personal.map((rol) => {
              const esHonorario = String(rol.tipo_vinculacion || '').toLowerCase() === 'honorarios';

              return (
                <tr key={rol.id} className="border-t border-slate-200">
                  <td className="p-3 font-semibold text-slate-900">{rol.cargo || rol.nombre}</td>
                  <td className="p-3">
                    <select
                      aria-label={`Tipo de vinculación de ${rol.cargo || rol.id}`}
                      title="Directo: nómina y costo por minutos. Honorarios: costo fijo por examen."
                      disabled={!esAdministrador}
                      value={rol.tipo_vinculacion || 'directo'}
                      onChange={(event) => cambiarTipoRol(rol.id, event.target.value)}
                      className="w-36 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {TIPOS_VINCULACION.map((tipo) => (
                        <option key={tipo.value} value={tipo.value}>{tipo.label}</option>
                      ))}
                    </select>
                  </td>

                  {esHonorario ? (
                    <td colSpan={5} className="p-3 text-xs text-slate-500">
                      Costo fijo por examen. Se configura en <strong>Exámenes → Honorarios fijos</strong>.
                    </td>
                  ) : (
                    <>
                      <td className="p-3">
                        <input
                          aria-label={`Sueldo base de ${rol.cargo || rol.id}`}
                          title="Valor mensual antes de provisiones."
                          disabled={!esAdministrador}
                          value={rol.sueldo_base ?? 0}
                          onChange={(event) => updateField(rol.id, 'sueldo_base', event.target.value)}
                          className="w-36 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                        />
                      </td>
                      <td className="p-3">
                        <input
                          aria-label={`Provisiones de ${rol.cargo || rol.id}`}
                          title="Porcentaje adicional para prestaciones y seguridad social."
                          disabled={!esAdministrador}
                          value={rol.prov_pct ?? 0}
                          onChange={(event) => updateField(rol.id, 'prov_pct', event.target.value)}
                          className="w-24 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                        />
                      </td>
                      <td className="p-3">
                        <input
                          aria-label={`Horas mensuales de ${rol.cargo || rol.id}`}
                          title="Horas laborales del personal directo; se usan para calcular el costo por minuto."
                          disabled={!esAdministrador}
                          value={rol.horas_mes ?? 1}
                          onChange={(event) => updateField(rol.id, 'horas_mes', event.target.value)}
                          className="w-24 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                        />
                      </td>
                      <td className="p-3 text-slate-600" title={`Costo por hora calculado con la fórmula costo_minuto. ${etiquetaTipo(rol.tipo_vinculacion)}.`}>
                        {rol.costo_hora === undefined || rol.costo_hora === null ? '—' : formatCosto(rol.costo_hora)}
                      </td>
                      <td className="p-3 text-slate-600" title="Costo por minuto calculado con la fórmula costo_minuto de Configuración.">
                        {rol.costo_minuto === undefined || rol.costo_minuto === null ? '—' : formatCosto(rol.costo_minuto)}
                      </td>
                    </>
                  )}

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
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
