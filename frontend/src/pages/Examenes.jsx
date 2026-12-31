import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import api from '../api/axiosConfig';
import AyudaPantalla from '../components/AyudaPantalla';
import MonedaInput from '../components/MonedaInput';
import { useAuth } from '../context/AuthContext';
import { formatearMoneda, formatearNumero } from '../utils/formato';

const claveHonorario = (rolId, sedeId) => `${rolId}|${sedeId}`;

const sedesDeRol = (rol) =>
  Array.isArray(rol?.sedes)
    ? rol.sedes.map((sede) => (typeof sede === 'string' ? { id: sede, nombre: sede } : sede))
    : [];

const examenVacio = () => ({
  id: '',
  codigo_cups: '',
  nombre: '',
  insumos_costo: 0,
  depreciacion_costo: 0,
  volumen_global: 0,
  tarifas: [],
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
    (rol) => String(rol.metodo_costo || '').toLowerCase() === 'minutos'
  );
  const rolesHonorarios = rolesTodos.filter(
    (rol) => String(rol.metodo_costo || '').toLowerCase() === 'fijo_examen'
  );

  const rolesDirectosAsignados = rolesDirectos.filter((rol) =>
    Object.prototype.hasOwnProperty.call(rolesExamen, rol.id)
  );
  const rolesDirectosDisponibles = rolesDirectos.filter(
    (rol) => !Object.prototype.hasOwnProperty.call(rolesExamen, rol.id)
  );
  const rolesHonorariosAsignados = rolesHonorarios.filter((rol) =>
    sedesDeRol(rol).some((sede) =>
      Object.prototype.hasOwnProperty.call(
        honorariosExamen,
        claveHonorario(rol.id, sede.id)
      )
    )
  );
  const rolesHonorariosDisponibles = rolesHonorarios.filter(
    (rol) =>
      sedesDeRol(rol).length > 0 &&
      !sedesDeRol(rol).some((sede) =>
        Object.prototype.hasOwnProperty.call(
          honorariosExamen,
          claveHonorario(rol.id, sede.id)
        )
      )
  );
  const totalHonorariosExamen = Object.values(honorariosExamen).reduce(
    (suma, valor) => suma + (Number(valor) || 0),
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
      console.error('No se pudieron cargar los roles de personal:', err);
      setError('No se pudieron cargar los roles de personal. Recarga la página para intentarlo de nuevo.');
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
    const rol = rolesHonorarios.find((item) => item.id === id);
    const sedes = sedesDeRol(rol);
    if (sedes.length === 0) return;

    setHonorariosExamen((actual) => {
      const copia = { ...actual };
      for (const sede of sedes) {
        const clave = claveHonorario(id, sede.id);
        if (!Object.prototype.hasOwnProperty.call(copia, clave)) {
          copia[clave] = '';
        }
      }
      return copia;
    });
  };

  const quitarHonorario = (id) => {
    setHonorariosExamen((actual) => {
      const copia = { ...actual };
      Object.keys(copia).forEach((clave) => {
        if (clave.startsWith(`${id}|`)) {
          delete copia[clave];
        }
      });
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
            .flatMap((rol) =>
              sedesDeRol(rol).map((sede) => ({
                rol_id: rol.id,
                sede_id: sede.id,
                costo_fijo:
                  Number(honorariosExamen[claveHonorario(rol.id, sede.id)]) || 0,
              }))
            )
            .filter((item) => item.costo_fijo > 0);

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
      insumos_costo: examen.insumos_costo ?? 0,
      depreciacion_costo: examen.depreciacion_costo ?? 0,
      volumen_global: examen.volumen_global ?? 0,
      tarifas: Array.isArray(examen.tarifas) ? examen.tarifas : [],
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
      if (Number(rol.costo_fijo) > 0 && rol.sede_id) {
        mapaHonorarios[claveHonorario(rol.rol_id, rol.sede_id)] = rol.costo_fijo;
      }
    });
    setHonorariosExamen(mapaHonorarios);
  };

  const handleDelete = async (examen) => {
    const confirmar = window.confirm(
      `¿Eliminar el examen "${examen.nombre}"? Se eliminarán también sus insumos, tarifas, volúmenes, asignaciones de personal y equipos.`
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

  const tarifasFormulario = Array.isArray(form.tarifas) ? form.tarifas : [];

  return (
    <div className="max-w-7xl">
      <div className="mb-6">
        <p className="text-sm uppercase tracking-[0.2em] text-sky-700">Catálogo</p>
        <h1 className="text-3xl font-bold text-slate-900">Exámenes y parámetros de costo</h1>
      </div>

      <AyudaPantalla titulo="Ayuda · Paso 3: Exámenes">
        <p>
          Define el catálogo de exámenes y las personas que participan en cada uno. La pantalla ya no captura
          manualmente insumos, depreciación, tarifas ni volúmenes: esos datos se alimentan de sus módulos.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>ID, CUPS y nombre:</strong> datos maestros del examen.</li>
          <li><strong>Personal directo:</strong> elige el rol desde Personal y escribe los minutos por examen. El costo por minuto se toma de Personal.</li>
          <li><strong>Honorarios:</strong> elige el rol de honorarios y escribe su costo fijo por examen y por sede.</li>
          <li><strong>Insumos:</strong> se toman de <Link to="/insumos" className="font-semibold text-sky-700 underline">Insumos</Link>.</li>
          <li><strong>Depreciación:</strong> se toma de <Link to="/equipos" className="font-semibold text-sky-700 underline">Equipos</Link>.</li>
          <li><strong>Tarifas:</strong> se toman de <Link to="/convenios" className="font-semibold text-sky-700 underline">Convenios</Link>.</li>
          <li><strong>Volumen global:</strong> se calcula con los volúmenes de <Link to="/volumenes" className="font-semibold text-sky-700 underline">Volúmenes</Link>.</li>
        </ul>
        <p>
          Los roles base médico y asistencial ya no tienen campos especiales: se seleccionan como cualquier otro cargo.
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

          <div className="grid gap-3 md:col-span-4 md:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-slate-400">Insumos</p>
              <p className="mt-1 text-lg font-bold text-slate-900">{formatearMoneda(form.insumos_costo)}</p>
              <Link to="/insumos" className="mt-1 inline-block text-[11px] font-semibold text-sky-700 hover:underline">Administrar en Insumos</Link>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-slate-400">Depreciación</p>
              <p className="mt-1 text-lg font-bold text-slate-900">{formatearMoneda(form.depreciacion_costo)}</p>
              <Link to="/equipos" className="mt-1 inline-block text-[11px] font-semibold text-sky-700 hover:underline">Administrar en Equipos</Link>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-slate-400">Volumen global</p>
              <p className="mt-1 text-lg font-bold text-slate-900">{formatearNumero(form.volumen_global, 0)}</p>
              <Link to="/volumenes" className="mt-1 inline-block text-[11px] font-semibold text-sky-700 hover:underline">Administrar en Volúmenes</Link>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-slate-400">Tarifas</p>
              {tarifasFormulario.length === 0 ? (
                <p className="mt-1 text-xs text-slate-500">Sin tarifas configuradas.</p>
              ) : (
                <div className="mt-1 space-y-1 text-xs text-slate-700">
                  {tarifasFormulario.map((tarifa) => (
                    <div key={tarifa.convenio_id} className="flex justify-between gap-2">
                      <span className="truncate">{tarifa.convenio}</span>
                      <span className="whitespace-nowrap font-semibold">{formatearMoneda(tarifa.tarifa)}</span>
                    </div>
                  ))}
                </div>
              )}
              <Link to="/convenios" className="mt-1 inline-block text-[11px] font-semibold text-sky-700 hover:underline">Administrar en Convenios</Link>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 md:col-span-4">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
              Roles directos · minutos por examen
            </p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Elige un rol de Personal y escribe cuántos <strong>minutos</strong> dedica a este examen. El costo por minuto
              se toma de Personal. Los roles médico y asistencial se eligen igual que los demás.
            </p>

            {rolesCargados && (
              <>
                {rolesDirectos.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">
                    No hay roles directos. Créalos en <Link to="/personal" className="font-semibold text-sky-700 underline">Personal</Link>.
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
                        <p className="text-xs text-slate-500">Ningún rol directo asociado a este examen.</p>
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
              </>
            )}
          </div>

          <div className="rounded-xl border border-cyan-200 bg-cyan-50/60 p-3 md:col-span-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-cyan-800">
                  Honorarios fijos por examen y sede
                </p>
                <p className="mt-1 text-xs leading-5 text-cyan-800">
                  Elige el rol de honorarios desde Personal y escribe su <strong>costo fijo en pesos (COP)</strong> por examen y por sede.
                </p>
              </div>
              <p className="rounded-lg bg-white px-3 py-2 text-xs font-semibold text-cyan-900 ring-1 ring-cyan-200">
                Total honorarios fijos: {formatearMoneda(totalHonorariosExamen)}
              </p>
            </div>

            {rolesCargados && rolesHonorarios.length === 0 && (
              <p className="mt-3 rounded-lg border border-cyan-200 bg-white p-3 text-xs text-slate-600">
                No hay roles de honorarios. Créalos en <Link to="/personal" className="font-semibold text-cyan-700 underline">Personal</Link> con tipo <strong>Honorarios</strong>.
              </p>
            )}

            {rolesCargados && rolesHonorarios.length > 0 && rolesHonorariosDisponibles.length === 0 && rolesHonorariosAsignados.length === 0 && (
              <p className="mt-3 rounded-lg border border-cyan-200 bg-white p-3 text-xs text-slate-600">
                Los roles de honorarios no tienen sedes asignadas. Asígnales sedes en <Link to="/personal" className="font-semibold text-cyan-700 underline">Personal</Link>.
              </p>
            )}

            {rolesCargados && rolesHonorarios.length > 0 && (
              <>
                <label className="mt-3 flex flex-col gap-1 md:w-96">
                  <span className="text-xs font-medium text-slate-600">Agregar honorario</span>
                  <select
                    value=""
                    onChange={(event) => agregarHonorario(event.target.value)}
                    disabled={rolesHonorariosDisponibles.length === 0}
                    aria-label="Agregar rol de honorarios al examen"
                    title="Selecciona un rol de honorarios para asociarlo a este examen y luego escribe su costo fijo por sede."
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

                <div className="mt-3 space-y-3">
                  {rolesHonorariosAsignados.length === 0 ? (
                    <p className="text-xs text-slate-600">Ningún honorario asociado a este examen.</p>
                  ) : (
                    rolesHonorariosAsignados.map((rol) => {
                      const sedesRol = sedesDeRol(rol);
                      return (
                        <div key={rol.id} className="rounded-xl border border-cyan-200 bg-white p-3">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-slate-800">{rol.cargo || rol.id}</p>
                              <p className="text-[10px] uppercase tracking-[0.12em] text-cyan-700">Honorarios por sede</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => quitarHonorario(rol.id)}
                              title="Quitar este honorario del examen en todas sus sedes."
                              aria-label={`Quitar ${rol.cargo || rol.id}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-2 py-1.5 text-xs text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Quitar
                            </button>
                          </div>

                          {sedesRol.length === 0 ? (
                            <p className="mt-2 text-xs text-rose-600">
                              Este rol no tiene sedes asignadas en Personal.
                            </p>
                          ) : (
                            <div className="mt-3 grid gap-2 md:grid-cols-2">
                              {sedesRol.map((sede) => {
                                const clave = claveHonorario(rol.id, sede.id);
                                return (
                                  <label key={clave} className="flex flex-col gap-1">
                                    <span className="text-xs font-medium text-slate-500">{sede.nombre}</span>
                                    <MonedaInput
                                      title={`Costo fijo del rol ${rol.cargo || rol.id} en ${sede.nombre} para este examen.`}
                                      aria-label={`Costo fijo de ${rol.cargo || rol.id} en ${sede.nombre}`}
                                      placeholder="0,00"
                                      value={honorariosExamen[clave] ?? ''}
                                      onChange={(valor) =>
                                        setHonorariosExamen((actual) => ({
                                          ...actual,
                                          [clave]: valor,
                                        }))
                                      }
                                      className="w-full rounded border border-cyan-200 bg-cyan-50/40 p-2 text-slate-800"
                                    />
                                  </label>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </div>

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
              <th className="px-3 py-3 text-right">Insumos</th>
              <th className="px-3 py-3 text-right">Depreciación</th>
              <th className="px-3 py-3 text-right">Vol. global</th>
              <th className="px-3 py-3 text-right">Tarifas</th>
              <th className="px-3 py-3 text-right">Personal</th>
              {esAdministrador && <th className="px-3 py-3 text-center">Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {examenes.map((examen) => {
              const totalPersonal =
                (Array.isArray(examen.roles) ? examen.roles.length : 0) +
                (Array.isArray(examen.honorarios) ? examen.honorarios.length : 0);
              const totalTarifas = Array.isArray(examen.tarifas) ? examen.tarifas.length : 0;
              return (
                <tr key={examen.id} className="border-t border-slate-200 hover:bg-slate-50/70">
                  <td className="px-3 py-3 font-mono text-xs text-slate-500">{examen.id}</td>
                  <td className="px-3 py-3 font-medium text-slate-900">{examen.nombre}</td>
                  <td className="px-3 py-3">{examen.codigo_cups || '-'}</td>
                  <td className="px-3 py-3 text-right">{formatearMoneda(examen.insumos_costo)}</td>
                  <td className="px-3 py-3 text-right">{formatearMoneda(examen.depreciacion_costo)}</td>
                  <td className="px-3 py-3 text-right">{formatearNumero(examen.volumen_global, 0)}</td>
                  <td className="px-3 py-3 text-right">{totalTarifas ? `${totalTarifas} convenios` : 'Sin tarifas'}</td>
                  <td className="px-3 py-3 text-right">{totalPersonal}</td>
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
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
