import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import api from '../api/axiosConfig';
import AyudaPantalla from '../components/AyudaPantalla';
import { useAuth } from '../context/AuthContext';

const formatCOP = (value) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);

const examenVacio = () => ({
  id: '',
  codigo_cups: '',
  nombre: '',
  minutos_medico: 0,
  minutos_asistencial: 0,
  costo_insumos_directos: 0,
  costo_depreciacion_equipos: 0,
  tarifa_soat_referencia: 0,
  volumen_mes_proyectado: 0,
});

export default function Examenes() {
  const [examenes, setExamenes] = useState([]);
  const [form, setForm] = useState(examenVacio);
  const [rolesTodos, setRolesTodos] = useState([]);
  const [rolesCargados, setRolesCargados] = useState(false);
  const [rolesExamen, setRolesExamen] = useState({});
  const [honorariosExamen, setHonorariosExamen] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const { tienePermiso } = useAuth();
  const esAdministrador = tienePermiso('examenes.editar');
  const rolesDirectos = rolesTodos.filter(
    (rol) =>
      String(rol.tipo_vinculacion || '').toLowerCase() !== 'honorarios' &&
      !['medico', 'asistencial'].includes(String(rol.id).toLowerCase())
  );
  const rolesHonorarios = rolesTodos.filter(
    (rol) => String(rol.tipo_vinculacion || '').toLowerCase() === 'honorarios'
  );
  const baseHonorarios = rolesTodos.filter(
    (rol) =>
      ['medico', 'asistencial'].includes(String(rol.id).toLowerCase()) &&
      String(rol.tipo_vinculacion || '').toLowerCase() === 'honorarios'
  );

  const cargarExamenes = async () => {
    setLoading(true);

    try {
      const res = await api.get('/examenes');
      setExamenes(Array.isArray(res?.data) ? res.data : []);
      setError('');
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudieron cargar los exámenes.');
    } finally {
      setLoading(false);
    }
  };

  const cargarRolesPersonal = async () => {
    try {
      const res = await api.get('/referencias');
      const items = Array.isArray(res?.data?.rolesPersonal) ? res.data.rolesPersonal : [];
      setRolesTodos(items);
      setRolesCargados(true);
    } catch (err) {
      console.error('No se pudieron cargar los roles adicionales:', err);
    }
  };

  useEffect(() => {
    cargarExamenes();
    cargarRolesPersonal();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setForm(examenVacio());
    setRolesExamen({});
    setHonorariosExamen({});
  };

  const cambiarCampo = (campo, valor) => {
    setForm((actual) => ({ ...actual, [campo]: valor }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');

    try {
      const payload = {
        codigo_cups: form.codigo_cups,
        nombre: form.nombre,
        minutos_medico: Number(form.minutos_medico) || 0,
        minutos_asistencial: Number(form.minutos_asistencial) || 0,
        costo_insumos_directos: Number(form.costo_insumos_directos) || 0,
        costo_depreciacion_equipos: Number(form.costo_depreciacion_equipos) || 0,
        tarifa_soat_referencia: Number(form.tarifa_soat_referencia) || 0,
        volumen_mes_proyectado: Number(form.volumen_mes_proyectado) || 0,
      };

      let savedId = editingId;

      if (editingId) {
        await api.put(`/examenes/${encodeURIComponent(editingId)}`, payload);
      } else {
        const creado = await api.post('/examenes', { ...payload, id: form.id });
        savedId = creado?.data?.data?.id;
      }

      if (savedId && rolesCargados) {
        try {
          const roles = rolesDirectos
            .map((rol) => ({
              rol_id: rol.id,
              minutos: Number(rolesExamen[rol.id]) || 0,
            }))
            .filter((rol) => rol.minutos > 0);
          const honorarios = rolesHonorarios
            .map((rol) => ({
              rol_id: rol.id,
              costo_fijo: Number(honorariosExamen[rol.id]) || 0,
            }))
            .filter((rol) => rol.costo_fijo > 0);

          await api.put(`/examenes/${encodeURIComponent(savedId)}/roles`, {
            roles,
            honorarios,
          });
        } catch (rolesError) {
          if (!editingId) {
            setEditingId(savedId);
          }
          throw rolesError;
        }
      }

      resetForm();
      await cargarExamenes();
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo guardar el examen.');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (examen) => {
    setEditingId(examen.id);
    setForm({
      id: examen.id,
      codigo_cups: examen.codigo_cups || '',
      nombre: examen.nombre || '',
      minutos_medico: examen.minutos_medico ?? 0,
      minutos_asistencial: examen.minutos_asistencial ?? 0,
      costo_insumos_directos: examen.costo_insumos_directos ?? 0,
      costo_depreciacion_equipos: examen.costo_depreciacion_equipos ?? 0,
      tarifa_soat_referencia: examen.tarifa_soat_referencia ?? 0,
      volumen_mes_proyectado: examen.volumen_mes_proyectado ?? 0,
    });

    const mapaRoles = {};
    (Array.isArray(examen.roles) ? examen.roles : []).forEach((rol) => {
      mapaRoles[rol.rol_id] = rol.minutos ?? 0;
    });
    setRolesExamen(mapaRoles);

    const mapaHonorarios = {};
    (Array.isArray(examen.honorarios) ? examen.honorarios : []).forEach((rol) => {
      mapaHonorarios[rol.rol_id] = rol.costo_fijo ?? 0;
    });
    setHonorariosExamen(mapaHonorarios);
  };

  const handleDelete = async (examen) => {
    const confirmar = window.confirm(
      `¿Eliminar el examen "${examen.nombre}"? Se eliminarán también sus insumos, tarifas por convenio y volúmenes por sede.`
    );

    if (!confirmar) {
      return;
    }

    setError('');

    try {
      await api.delete(`/examenes/${encodeURIComponent(examen.id)}`);
      if (editingId === examen.id) {
        resetForm();
      }
      await cargarExamenes();
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo eliminar el examen.');
    }
  };

  if (loading) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-slate-600">Cargando exámenes...</div>;
  }

  return (
    <div className="max-w-7xl">
      <div className="mb-6">
        <p className="text-sm uppercase tracking-[0.2em] text-sky-700">Catálogo</p>
        <h1 className="text-3xl font-bold text-slate-900">Exámenes y parámetros de costo</h1>
      </div>

      <AyudaPantalla titulo="Ayuda · Paso 3: Exámenes">
        <p>
          Define el catálogo de exámenes y sus parámetros de costo. Estos datos alimentan el Evaluador, el Dashboard y el Simulador.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>ID:</strong> identificador del examen; no se cambia después de crearlo.</li>
          <li><strong>Código CUPS:</strong> código de referencia del procedimiento.</li>
          <li><strong>Nombre:</strong> nombre visible del examen.</li>
          <li><strong>Minutos médico / asistencial:</strong> tiempo base de cada rol directo en el examen.</li>
          <li><strong>Honorarios fijos:</strong> costo fijo por examen de los roles de honorarios. No usa minutos.</li>
          <li><strong>Insumos directos:</strong> costo estimado de materiales; se usa solo cuando el examen no tiene detalle de insumos en el paso 4.</li>
          <li><strong>Depreciación de equipos:</strong> costo mensual prorrateado por uso.</li>
          <li><strong>Tarifa SOAT de referencia:</strong> valor orientativo; no sobrescribe las tarifas de los convenios.</li>
          <li><strong>Volumen global:</strong> se usa como mezcla para repartir el volumen de sedes sin volúmenes explícitos por examen.</li>
          <li><strong>Roles directos adicionales:</strong> minutos de otros roles directos por examen; se suman al costo de mano de obra. Esos roles se crean en Personal.</li>
          <li><strong>Honorarios fijos:</strong> para cada rol de honorarios, escribe el valor fijo que cuesta en este examen. Se suma directo al costo de personal.</li>
        </ul>
        <p>
          Eliminar un examen borra también sus insumos, tarifas, volúmenes, minutos de roles directos y honorarios fijos.
        </p>
      </AyudaPantalla>

      {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      {!esAdministrador && (
        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
          Tu rol solo permite consultar los parámetros de los exámenes.
        </div>
      )}

      {esAdministrador && (
        <form onSubmit={handleSubmit} className="mb-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-4">
          <input value={form.id} disabled={Boolean(editingId)} onChange={(event) => cambiarCampo('id', event.target.value)} placeholder="ID" aria-label="ID del examen" title="Identificador único del examen; no se cambia después de crearlo." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60" required />
          <input value={form.codigo_cups} onChange={(event) => cambiarCampo('codigo_cups', event.target.value)} placeholder="Código CUPS" aria-label="Código CUPS" title="Código de referencia del procedimiento." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <input value={form.nombre} onChange={(event) => cambiarCampo('nombre', event.target.value)} placeholder="Nombre del examen" aria-label="Nombre del examen" title="Nombre visible del examen." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 md:col-span-2" required />
          <input type="number" min="0" step="0.01" value={form.minutos_medico} onChange={(event) => cambiarCampo('minutos_medico', event.target.value)} placeholder="Minutos médicos" aria-label="Minutos médicos" title="Minutos de tiempo médico por examen." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <input type="number" min="0" step="0.01" value={form.minutos_asistencial} onChange={(event) => cambiarCampo('minutos_asistencial', event.target.value)} placeholder="Minutos asistenciales" aria-label="Minutos asistenciales" title="Minutos de tiempo asistencial por examen." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />

          {baseHonorarios.length > 0 && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800 md:col-span-4">
              Los roles base {baseHonorarios.map((rol) => rol.cargo || rol.id).join(', ')} están como honorarios: sus minutos base no se usan para costo; su valor fijo se configura en la sección <strong>Honorarios fijos por examen</strong>.
            </p>
          )}
          <input type="number" min="0" step="0.01" value={form.costo_insumos_directos} onChange={(event) => cambiarCampo('costo_insumos_directos', event.target.value)} placeholder="Insumos directos" aria-label="Costo de insumos directos" title="Costo estimado de materiales; se usa si el examen no tiene detalle de insumos en el paso 4." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <input type="number" min="0" step="0.01" value={form.costo_depreciacion_equipos} onChange={(event) => cambiarCampo('costo_depreciacion_equipos', event.target.value)} placeholder="Depreciación equipos" aria-label="Depreciación de equipos" title="Costo mensual prorrateado por uso de equipos." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <input type="number" min="0" step="0.01" value={form.tarifa_soat_referencia} onChange={(event) => cambiarCampo('tarifa_soat_referencia', event.target.value)} placeholder="Tarifa SOAT referencia" aria-label="Tarifa SOAT de referencia" title="Tarifa de referencia; no sobrescribe las tarifas de los convenios." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <input type="number" min="0" step="1" value={form.volumen_mes_proyectado} onChange={(event) => cambiarCampo('volumen_mes_proyectado', event.target.value)} placeholder="Volumen global" aria-label="Volumen mensual global" title="Volumen mensual de referencia; se usa como mezcla para repartir el volumen de las sedes." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />

          {rolesDirectos.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 md:col-span-4">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                Roles directos adicionales · minutos por examen
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Estos tiempos se suman al costo de mano de obra del personal directo. Los roles base medico y asistencial se configuran en los campos de minutos superiores.
              </p>
              <div className="mt-3 grid gap-3 md:grid-cols-3">
                {rolesDirectos.map((rol) => (
                  <label key={rol.id} className="text-sm text-slate-700">
                    <span className="mb-1 block text-xs font-medium text-slate-600">{rol.cargo || rol.id}</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      title={`Minutos que el rol directo ${rol.cargo || rol.id} dedica a cada examen.`}
                      aria-label={`Minutos de ${rol.cargo || rol.id}`}
                      value={rolesExamen[rol.id] ?? ''}
                      onChange={(event) =>
                        setRolesExamen((actual) => ({ ...actual, [rol.id]: event.target.value }))
                      }
                      className="w-full rounded border border-slate-200 bg-white p-2 text-slate-800"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          {rolesHonorarios.length > 0 && (
            <div className="rounded-xl border border-cyan-200 bg-cyan-50/60 p-3 md:col-span-4">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-cyan-800">
                Honorarios fijos por examen
              </p>
              <p className="mt-1 text-xs leading-5 text-cyan-800">
                Escribe el costo fijo que cada rol de honorarios cuesta en este examen. No se usan minutos; este valor se suma directo al costo de personal.
              </p>
              <div className="mt-3 grid gap-3 md:grid-cols-3">
                {rolesHonorarios.map((rol) => (
                  <label key={rol.id} className="text-sm text-slate-700">
                    <span className="mb-1 flex flex-wrap items-center gap-2 text-xs font-medium text-slate-600">
                      <span>{rol.cargo || rol.id}</span>
                      <span className="rounded-full bg-cyan-50 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-cyan-700 ring-1 ring-cyan-200">
                        Honorarios
                      </span>
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      title={`Costo fijo del rol ${rol.cargo || rol.id} en este examen. No se calcula por minutos.`}
                      aria-label={`Costo fijo por examen de ${rol.cargo || rol.id}`}
                      placeholder="Costo fijo por examen"
                      value={honorariosExamen[rol.id] ?? ''}
                      onChange={(event) =>
                        setHonorariosExamen((actual) => ({ ...actual, [rol.id]: event.target.value }))
                      }
                      className="w-full rounded border border-cyan-200 bg-white p-2 text-slate-800"
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-2 md:col-span-2">
            <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded bg-lime-600 px-4 py-2 font-medium text-white disabled:opacity-60">
              <Plus className="h-4 w-4" />
              {saving ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Crear examen'}
            </button>
            {editingId && (
              <button type="button" onClick={resetForm} className="rounded border border-slate-200 bg-white px-4 py-2 font-medium text-slate-700 hover:bg-slate-50">
                Cancelar
              </button>
            )}
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full text-left text-sm text-slate-700">
          <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
            <tr>
              <th className="px-3 py-3">ID</th>
              <th className="px-3 py-3">Examen</th>
              <th className="px-3 py-3">CUPS</th>
              <th className="px-3 py-3 text-right">Min. médico</th>
              <th className="px-3 py-3 text-right">Min. asistencial</th>
              <th className="px-3 py-3 text-right">Insumos directos</th>
              <th className="px-3 py-3 text-right">Depreciación</th>
              <th className="px-3 py-3 text-right">Tarifa SOAT</th>
              <th className="px-3 py-3 text-right">Vol. global</th>
              {esAdministrador && <th className="px-3 py-3 text-center">Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {examenes.map((examen) => (
              <tr key={examen.id} className="border-t border-slate-200 hover:bg-slate-50/70">
                <td className="px-3 py-3 font-mono text-xs text-slate-500">{examen.id}</td>
                <td className="px-3 py-3 font-medium text-slate-900">{examen.nombre}</td>
                <td className="px-3 py-3">{examen.codigo_cups || '-'}</td>
                <td className="px-3 py-3 text-right">{Number(examen.minutos_medico || 0)}</td>
                <td className="px-3 py-3 text-right">{Number(examen.minutos_asistencial || 0)}</td>
                <td className="px-3 py-3 text-right">{formatCOP(examen.costo_insumos_directos)}</td>
                <td className="px-3 py-3 text-right">{formatCOP(examen.costo_depreciacion_equipos)}</td>
                <td className="px-3 py-3 text-right">{formatCOP(examen.tarifa_soat_referencia)}</td>
                <td className="px-3 py-3 text-right">{Number(examen.volumen_mes_proyectado || 0)}</td>
                {esAdministrador && (
                  <td className="px-3 py-3">
                    <div className="flex justify-center gap-2">
                      <button type="button" onClick={() => handleEdit(examen)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50">
                        <Pencil className="h-3.5 w-3.5" />
                        Editar
                      </button>
                      <button type="button" onClick={() => handleDelete(examen)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100">
                        <Trash2 className="h-3.5 w-3.5" />
                        Eliminar
                      </button>
                    </div>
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
