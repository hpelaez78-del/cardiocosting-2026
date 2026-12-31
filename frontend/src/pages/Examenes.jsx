import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import api from '../api/axiosConfig';
import AyudaPantalla from '../components/AyudaPantalla';
import MonedaInput from '../components/MonedaInput';
import { useAuth } from '../context/AuthContext';
import { formatearMoneda } from '../utils/formato';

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
      String(rol.metodo_costo || '').toLowerCase() === 'minutos' &&
      !['medico', 'asistencial'].includes(String(rol.id).toLowerCase())
  );
  const rolesHonorarios = rolesTodos.filter(
    (rol) => String(rol.metodo_costo || '').toLowerCase() === 'fijo_examen'
  );
  const baseHonorarios = rolesTodos.filter(
    (rol) =>
      ['medico', 'asistencial'].includes(String(rol.id).toLowerCase()) &&
      String(rol.metodo_costo || '').toLowerCase() === 'fijo_examen'
  );
  const baseAdmin = rolesTodos.filter(
    (rol) =>
      ['medico', 'asistencial'].includes(String(rol.id).toLowerCase()) &&
      ['nomina_sede', 'nomina_distribuida'].includes(String(rol.metodo_costo || '').toLowerCase())
  );
  const rolesDirectosAsignados = rolesDirectos.filter((rol) =>
    Object.prototype.hasOwnProperty.call(rolesExamen, rol.id)
  );
  const rolesDirectosDisponibles = rolesDirectos.filter(
    (rol) => !Object.prototype.hasOwnProperty.call(rolesExamen, rol.id)
  );
  const rolesHonorariosAsignados = rolesHonorarios.filter((rol) =>
    Object.prototype.hasOwnProperty.call(honorariosExamen, rol.id)
  );
  const rolesHonorariosDisponibles = rolesHonorarios.filter(
    (rol) => !Object.prototype.hasOwnProperty.call(honorariosExamen, rol.id)
  );
  const totalHonorariosExamen = rolesHonorarios.reduce(
    (suma, rol) => suma + (Number(honorariosExamen[rol.id]) || 0),
    0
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

  const agregarRolDirecto = (id) => {
    if (!id) return;
    setRolesExamen((actual) => ({ ...actual, [id]: '' }));
  };

  const quitarRolDirecto = (id) => {
    setRolesExamen((actual) => {
      const copia = { ...actual };
      delete copia[id];
      return copia;
    });
  };

  const agregarHonorario = (id) => {
    if (!id) return;
    setHonorariosExamen((actual) => ({ ...actual, [id]: '' }));
  };

  const quitarHonorario = (id) => {
    setHonorariosExamen((actual) => {
      const copia = { ...actual };
      delete copia[id];
      return copia;
    });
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
      if (Number(rol.minutos) > 0) {
        mapaRoles[rol.rol_id] = rol.minutos;
      }
    });
    setRolesExamen(mapaRoles);

    const mapaHonorarios = {};
    (Array.isArray(examen.honorarios) ? examen.honorarios : []).forEach((rol) => {
      if (Number(rol.costo_fijo) > 0) {
        mapaHonorarios[rol.rol_id] = rol.costo_fijo;
      }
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
          <li><strong>Insumos directos:</strong> costo estimado de materiales; se usa solo cuando el examen no tiene detalle de insumos en el paso 4.</li>
          <li><strong>Depreciación de equipos:</strong> costo mensual prorrateado por uso.</li>
          <li><strong>Tarifa SOAT de referencia:</strong> valor orientativo; no sobrescribe las tarifas de los convenios.</li>
          <li><strong>Volumen global:</strong> se usa como mezcla para repartir el volumen de sedes sin volúmenes explícitos por examen.</li>
          <li><strong>Roles directos adicionales:</strong> elige un rol directo y escribe cuántos minutos dedica a este examen. Esos roles se crean en Personal.</li>
          <li><strong>Honorarios fijos:</strong> elige un rol de honorarios y escribe su costo fijo en pesos (COP) para este examen. No se calcula por minutos.</li>
        </ul>
        <p>
          Los valores de los roles directos se ingresan en <strong>minutos</strong>; los de honorarios en <strong>pesos</strong>. Primero crea los roles en Personal y luego asócialos aquí.
        </p>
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
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-500">ID del examen</span>
            <input value={form.id} disabled={Boolean(editingId)} onChange={(event) => cambiarCampo('id', event.target.value)} placeholder="Ej. consulta" aria-label="ID del examen" title="Identificador único del examen; no se cambia después de crearlo." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60" required />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-500">Código CUPS</span>
            <input value={form.codigo_cups} onChange={(event) => cambiarCampo('codigo_cups', event.target.value)} placeholder="Código" aria-label="Código CUPS" title="Código de referencia del procedimiento." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          </label>
          <label className="flex flex-col gap-1 md:col-span-2">
            <span className="text-xs font-medium text-slate-500">Nombre del examen</span>
            <input value={form.nombre} onChange={(event) => cambiarCampo('nombre', event.target.value)} placeholder="Nombre visible" aria-label="Nombre del examen" title="Nombre visible del examen." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" required />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-500">Minutos médicos</span>
            <input type="number" min="0" step="0.01" value={form.minutos_medico} onChange={(event) => cambiarCampo('minutos_medico', event.target.value)} aria-label="Minutos médicos" title="Minutos de tiempo médico por examen." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-500">Minutos asistenciales</span>
            <input type="number" min="0" step="0.01" value={form.minutos_asistencial} onChange={(event) => cambiarCampo('minutos_asistencial', event.target.value)} aria-label="Minutos asistenciales" title="Minutos de tiempo asistencial por examen." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          </label>

          {baseHonorarios.length > 0 && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800 md:col-span-4">
              Los roles base {baseHonorarios.map((rol) => rol.cargo || rol.id).join(', ')} están como honorarios: sus minutos base no se usan para costo; su valor fijo se configura en la sección <strong>Honorarios fijos por examen</strong>.
            </p>
          )}
          {baseAdmin.length > 0 && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800 md:col-span-4">
              Los roles base {baseAdmin.map((rol) => rol.cargo || rol.id).join(', ')} están como Administrativos: sus minutos base no se usan para costo; su nómina se suma al costo fijo de la sede seleccionada.
            </p>
          )}

          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-500">Insumos directos (COP)</span>
            <MonedaInput value={form.costo_insumos_directos} onChange={(valor) => cambiarCampo('costo_insumos_directos', valor)} aria-label="Costo de insumos directos" title="Costo estimado de materiales; se usa si el examen no tiene detalle de insumos en el paso 4." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-500">Depreciación equipos (COP)</span>
            <MonedaInput value={form.costo_depreciacion_equipos} onChange={(valor) => cambiarCampo('costo_depreciacion_equipos', valor)} aria-label="Depreciación de equipos" title="Costo mensual prorrateado por uso de equipos." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-500">Tarifa SOAT de referencia (COP)</span>
            <MonedaInput value={form.tarifa_soat_referencia} onChange={(valor) => cambiarCampo('tarifa_soat_referencia', valor)} aria-label="Tarifa SOAT de referencia" title="Tarifa de referencia; no sobrescribe las tarifas de los convenios." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-500">Volumen global mensual</span>
            <input type="number" min="0" step="1" value={form.volumen_mes_proyectado} onChange={(event) => cambiarCampo('volumen_mes_proyectado', event.target.value)} aria-label="Volumen mensual global" title="Volumen mensual de referencia; se usa como mezcla para repartir el volumen de las sedes." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          </label>

          {rolesCargados && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 md:col-span-4">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                Roles directos adicionales · minutos por examen
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Elige un rol directo y escribe cuántos <strong>minutos</strong> dedica a este examen. Los roles base medico y asistencial se configuran en los campos superiores y sus valores también están en minutos.
              </p>

              {rolesDirectos.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">
                  No hay roles directos adicionales. Créalos en <Link to="/personal" className="font-semibold text-sky-700 underline">Personal</Link>.
                </p>
              ) : (
                <>
                  <label className="mt-3 flex flex-col gap-1 md:w-96">
                    <span className="text-xs font-medium text-slate-600">Agregar rol directo</span>
                    <select
                      value=""
                      onChange={(event) => agregarRolDirecto(event.target.value)}
                      disabled={rolesDirectosDisponibles.length === 0}
                      aria-label="Agregar rol directo al examen"
                      title="Selecciona un rol directo para asociarlo a este examen y luego escribe sus minutos."
                      className="rounded border border-slate-200 bg-white p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <option value="">
                        {rolesDirectosDisponibles.length === 0 ? 'No hay más roles directos disponibles' : 'Selecciona un rol directo...'}
                      </option>
                      {rolesDirectosDisponibles.map((rol) => (
                        <option key={rol.id} value={rol.id}>{rol.cargo || rol.id}</option>
                      ))}
                    </select>
                  </label>

                  <div className="mt-3 space-y-2">
                    {rolesDirectosAsignados.length === 0 ? (
                      <p className="text-xs text-slate-500">Ningún rol directo adicional asociado a este examen.</p>
                    ) : (
                      rolesDirectosAsignados.map((rol) => (
                        <div key={rol.id} className="grid items-end gap-2 rounded-xl border border-slate-200 bg-white p-3 md:grid-cols-[1fr_220px_auto]">
                          <div>
                            <p className="text-sm font-semibold text-slate-800">{rol.cargo || rol.id}</p>
                            <p className="text-[10px] uppercase tracking-[0.12em] text-slate-400">Rol directo</p>
                          </div>
                          <label className="flex flex-col gap-1">
                            <span className="text-xs font-medium text-slate-500">Minutos por examen</span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              title={`Minutos que el rol directo ${rol.cargo || rol.id} dedica a este examen.`}
                              aria-label={`Minutos de ${rol.cargo || rol.id}`}
                              value={rolesExamen[rol.id] ?? ''}
                              onChange={(event) =>
                                setRolesExamen((actual) => ({ ...actual, [rol.id]: event.target.value }))
                              }
                              className="w-full rounded border border-slate-200 bg-slate-50 p-2 text-slate-800"
                            />
                          </label>
                          <button type="button" onClick={() => quitarRolDirecto(rol.id)} title="Quitar este rol directo del examen." aria-label={`Quitar ${rol.cargo || rol.id}`} className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-white p-2 text-rose-600 hover:bg-rose-50">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {rolesCargados && (
            <div className="rounded-xl border border-cyan-200 bg-cyan-50/60 p-3 md:col-span-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-cyan-800">
                    Honorarios fijos por examen
                  </p>
                  <p className="mt-1 text-xs leading-5 text-cyan-800">
                    Asocia cada rol de honorarios al examen y escribe su <strong>costo fijo en pesos (COP)</strong>. No se calcula por minutos.
                  </p>
                </div>
                <p className="rounded-lg bg-white px-3 py-2 text-xs font-semibold text-cyan-900 ring-1 ring-cyan-200">
                  Total honorarios fijos: {formatearMoneda(totalHonorariosExamen)}
                </p>
              </div>

              {rolesHonorarios.length === 0 ? (
                <p className="mt-3 rounded-lg border border-cyan-200 bg-white p-3 text-xs text-slate-600">
                  No hay roles de honorarios. Créalos en <Link to="/personal" className="font-semibold text-cyan-700 underline">Personal</Link> con tipo <strong>Honorarios</strong>.
                </p>
              ) : (
                <>
                  <label className="mt-3 flex flex-col gap-1 md:w-96">
                    <span className="text-xs font-medium text-slate-600">Agregar honorario</span>
                    <select
                      value=""
                      onChange={(event) => agregarHonorario(event.target.value)}
                      disabled={rolesHonorariosDisponibles.length === 0}
                      aria-label="Agregar rol de honorarios al examen"
                      title="Selecciona un rol de honorarios para asociarlo a este examen y luego escribe su costo fijo."
                      className="rounded border border-cyan-200 bg-white p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <option value="">
                        {rolesHonorariosDisponibles.length === 0 ? 'No hay más honorarios disponibles' : 'Selecciona un honorario...'}
                      </option>
                      {rolesHonorariosDisponibles.map((rol) => (
                        <option key={rol.id} value={rol.id}>{rol.cargo || rol.id}</option>
                      ))}
                    </select>
                  </label>

                  <div className="mt-3 space-y-2">
                    {rolesHonorariosAsignados.length === 0 ? (
                      <p className="text-xs text-slate-600">Ningún honorario asociado a este examen.</p>
                    ) : (
                      rolesHonorariosAsignados.map((rol) => (
                        <div key={rol.id} className="grid items-end gap-2 rounded-xl border border-cyan-200 bg-white p-3 md:grid-cols-[1fr_220px_auto]">
                          <div>
                            <p className="text-sm font-semibold text-slate-800">{rol.cargo || rol.id}</p>
                            <p className="text-[10px] uppercase tracking-[0.12em] text-cyan-700">Honorarios</p>
                          </div>
                          <label className="flex flex-col gap-1">
                            <span className="text-xs font-medium text-slate-500">Costo fijo por examen (COP)</span>
                            <MonedaInput
                              title={`Costo fijo del rol ${rol.cargo || rol.id} en este examen. No se calcula por minutos.`}
                              aria-label={`Costo fijo por examen de ${rol.cargo || rol.id}`}
                              placeholder="0,00"
                              value={honorariosExamen[rol.id] ?? ''}
                              onChange={(valor) =>
                                setHonorariosExamen((actual) => ({ ...actual, [rol.id]: valor }))
                              }
                              className="w-full rounded border border-cyan-200 bg-cyan-50/40 p-2 text-slate-800"
                            />
                          </label>
                          <button type="button" onClick={() => quitarHonorario(rol.id)} title="Quitar este honorario del examen." aria-label={`Quitar ${rol.cargo || rol.id}`} className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-white p-2 text-rose-600 hover:bg-rose-50">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}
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
                <td className="px-3 py-3 text-right">{formatearMoneda(examen.costo_insumos_directos)}</td>
                <td className="px-3 py-3 text-right">{formatearMoneda(examen.costo_depreciacion_equipos)}</td>
                <td className="px-3 py-3 text-right">{formatearMoneda(examen.tarifa_soat_referencia)}</td>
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
