import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import api from '../api/axiosConfig';
import AyudaPantalla from '../components/AyudaPantalla';
import MonedaInput from '../components/MonedaInput';
import DetalleCargoSedesModal from '../components/personal/DetalleCargoSedesModal';
import AsignarSedesModal from '../components/personal/AsignarSedesModal';
import { useAuth } from '../context/AuthContext';
import { formatearMoneda } from '../utils/formato';

const nuevoRolVacio = () => ({
  id: '',
  cargo: '',
  sueldo_base: 0,
  prov_pct: '',
  categoria_id: '',
  sede_id: '',
  sedes: [],
});

const ETIQUETAS_METODO = {
  minutos: 'Costo por minutos',
  fijo_examen: 'Costo fijo por examen',
  nomina_sede: 'Nómina de sede',
  nomina_distribuida: 'Nómina distribuida por volumen',
};

const ETIQUETAS_METODO_CORTO = {
  minutos: 'Minutos',
  fijo_examen: 'Fijo',
  nomina_sede: 'Nómina sede',
  nomina_distribuida: 'Distribuida',
};

const esMetodoAdministrativo = (metodo) =>
  metodo === 'nomina_sede' || metodo === 'nomina_distribuida';

const provisionPorDefecto = (metodo, valorPorDefecto) =>
  metodo === 'fijo_examen' ? 0 : Number(valorPorDefecto) || 0;

const idsSedesRol = (rol) =>
  Array.isArray(rol?.sedes)
    ? rol.sedes.map((sede) => (typeof sede === 'string' ? sede : sede.id))
    : [];

export default function Personal() {
  const [personal, setPersonal] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [sedes, setSedes] = useState([]);
  const [horasDirectos, setHorasDirectos] = useState(0);
  const [provisionesDefault, setProvisionesDefault] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [savingId, setSavingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [newRol, setNewRol] = useState(nuevoRolVacio);
  const [creating, setCreating] = useState(false);
  const [rolSedes, setRolSedes] = useState(null);
  const [rolSedesEdicion, setRolSedesEdicion] = useState(null);
  const [detalleSedes, setDetalleSedes] = useState(null);
  const [cargandoSedes, setCargandoSedes] = useState(false);
  const [errorSedes, setErrorSedes] = useState('');
  const { tienePermiso } = useAuth();
  const esAdministrador = tienePermiso('personal.editar');

  const fetchDatos = async () => {
    setLoading(true);

    try {
      const [personalRes, referenciasRes] = await Promise.all([
        api.get('/personal'),
        api.get('/referencias'),
      ]);
      const listaCategorias = Array.isArray(referenciasRes?.data?.categoriasPersonal)
        ? referenciasRes.data.categoriasPersonal
        : [];
      const listaSedes = Array.isArray(referenciasRes?.data?.sedes)
        ? referenciasRes.data.sedes
        : [];
      const horas = Number(referenciasRes?.data?.parametros?.horas_mes_directos);
      const provisiones = Number(referenciasRes?.data?.parametros?.provisiones_pct_default);

      setPersonal(Array.isArray(personalRes?.data) ? personalRes.data : []);
      setCategorias(listaCategorias);
      setSedes(listaSedes);
      setHorasDirectos(Number.isFinite(horas) && horas > 0 ? horas : 0);
      setProvisionesDefault(Number.isFinite(provisiones) ? provisiones : 0);
      setNewRol((actual) => {
        const categoriaId = actual.categoria_id || listaCategorias[0]?.id || '';
        const metodo = listaCategorias.find((categoria) => categoria.id === categoriaId)?.metodo_costo || 'minutos';
        const requiereSedes = metodo === 'minutos' || metodo === 'fijo_examen';
        const sedesActuales = Array.isArray(actual.sedes) ? actual.sedes : [];
        return {
          ...actual,
          categoria_id: categoriaId,
          prov_pct: actual.prov_pct === ''
            ? provisionPorDefecto(metodo, Number.isFinite(provisiones) ? provisiones : 0)
            : actual.prov_pct,
          sedes: requiereSedes && sedesActuales.length === 0
            ? listaSedes.map((sede) => sede.id)
            : sedesActuales,
        };
      });
      setError('');
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo cargar el personal.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDatos();
  }, []);

  const categoriaDe = (categoriaId) =>
    categorias.find((categoria) => categoria.id === categoriaId) || null;

  const metodoDe = (rol) => categoriaDe(rol.categoria_id)?.metodo_costo || rol.metodo_costo;
  const metodoNuevo = categoriaDe(newRol.categoria_id)?.metodo_costo || 'minutos';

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
        categoria_id: newRol.categoria_id,
        sede_id: metodoNuevo === 'nomina_sede' ? newRol.sede_id : null,
        sedes: metodoNuevo === 'minutos' || metodoNuevo === 'fijo_examen'
          ? newRol.sedes
          : [],
      });
      setNewRol((actual) => ({ ...nuevoRolVacio(), categoria_id: actual.categoria_id }));
      await fetchDatos();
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
      const metodo = metodoDe(rol);
      if (metodo === 'nomina_sede' && !rol.sede_id) {
        throw new Error('Debes seleccionar la sede del personal administrativo.');
      }

      await api.put(`/personal/${rol.id}`, {
        sueldo_base: Number(rol.sueldo_base) || 0,
        prov_pct: Number(rol.prov_pct) || 0,
        categoria_id: rol.categoria_id,
        sede_id: metodo === 'nomina_sede' ? rol.sede_id : null,
        sedes: metodo === 'minutos' || metodo === 'fijo_examen' ? idsSedesRol(rol) : [],
      });
      await fetchDatos();
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'No se pudo actualizar el rol.');
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (rol) => {
    const nombre = rol.cargo || rol.nombre || rol.id;
    const confirmar = window.confirm(
      `¿Eliminar el cargo "${nombre}"?\n\nSe eliminarán sus minutos y honorarios asignados en Exámenes. Esta acción no se puede deshacer y los costos se recalcularán.`
    );

    if (!confirmar) return;

    setDeletingId(rol.id);
    setError('');

    try {
      await api.delete(`/personal/${encodeURIComponent(rol.id)}`);
      if (String(rolSedes?.id) === String(rol.id)) {
        cerrarDetalleSedes();
      }
      await fetchDatos();
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo eliminar el cargo.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleSedesSaved = (rolId, sedesGuardadas) => {
    const lista = Array.isArray(sedesGuardadas) ? sedesGuardadas : [];
    setPersonal((current) =>
      current.map((item) => (item.id === rolId ? { ...item, sedes: lista } : item))
    );
  };

  const updateField = (id, field, value) => {
    setPersonal((current) =>
      current.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const cambiarCategoriaNuevo = (categoriaId) => {
    const nuevoMetodo = categoriaDe(categoriaId)?.metodo_costo || 'minutos';
    setNewRol((current) => {
      const metodoAnterior = categoriaDe(current.categoria_id)?.metodo_costo || 'minutos';
      const provisiones =
        Number(current.prov_pct) === provisionPorDefecto(metodoAnterior, provisionesDefault)
          ? provisionPorDefecto(nuevoMetodo, provisionesDefault)
          : current.prov_pct;
      const requiereSedes = nuevoMetodo === 'minutos' || nuevoMetodo === 'fijo_examen';
      const sedesActuales = Array.isArray(current.sedes) ? current.sedes : [];

      return {
        ...current,
        categoria_id: categoriaId,
        prov_pct: provisiones,
        sede_id: nuevoMetodo === 'nomina_sede' ? current.sede_id : '',
        sedes: requiereSedes
          ? (sedesActuales.length > 0 ? sedesActuales : sedes.map((sede) => sede.id))
          : [],
      };
    });
  };

  const abrirDetalleSedes = async (rol) => {
    setRolSedes(rol);
    setDetalleSedes(null);
    setErrorSedes('');
    setCargandoSedes(true);

    try {
      const res = await api.get(
        `/personal/${encodeURIComponent(rol.id)}/distribucion-sede`
      );
      setDetalleSedes(res.data);
    } catch (err) {
      setErrorSedes(
        err?.response?.data?.error || 'No se pudo cargar la distribución por sede.'
      );
    } finally {
      setCargandoSedes(false);
    }
  };

  const cerrarDetalleSedes = () => {
    setRolSedes(null);
    setDetalleSedes(null);
    setErrorSedes('');
    setCargandoSedes(false);
  };

  const cambiarCategoriaRol = (id, categoriaId) => {
    const nuevoMetodo = categoriaDe(categoriaId)?.metodo_costo || 'minutos';
    setPersonal((current) =>
      current.map((item) => {
        if (item.id !== id) {
          return item;
        }

        const metodoAnterior = metodoDe(item);
        const provisiones =
          Number(item.prov_pct) === provisionPorDefecto(metodoAnterior, provisionesDefault)
            ? provisionPorDefecto(nuevoMetodo, provisionesDefault)
            : item.prov_pct;
        const requiereSedes = nuevoMetodo === 'minutos' || nuevoMetodo === 'fijo_examen';
        const sedesActuales = Array.isArray(item.sedes) ? item.sedes : [];

        return {
          ...item,
          categoria_id: categoriaId,
          prov_pct: provisiones,
          sede_id: nuevoMetodo === 'nomina_sede' ? item.sede_id : '',
          sedes: requiereSedes
            ? (sedesActuales.length > 0 ? sedesActuales : sedes)
            : [],
        };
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
          Clasifica al personal por categoría y define su método de costo. La lista de categorías se administra en Configuración y puedes crear más cuando lo necesites.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Directos (método por minutos):</strong> sueldo base con provisiones. El costo por minuto usa las <strong>{horasDirectos} horas mensuales</strong> configuradas globalmente. Se les asignan minutos por examen.</li>
          <li><strong>Honorarios (método fijo por examen):</strong> su costo es un valor fijo por examen, configurado en Exámenes → Honorarios fijos. No se calcula por minutos.</li>
          <li><strong>Administrativos (nómina distribuida por volumen):</strong> su sueldo con provisiones forma un pool global que se reparte entre todas las sedes según su volumen. No requiere seleccionar una sede ni se asigna por minutos a exámenes.</li>
          <li><strong>Nómina de sede:</strong> método de compatibilidad para categorías anteriores; suma la nómina del rol a una sola sede.</li>
          <li><strong>Horas mensuales globales:</strong> se configuran en Configuración → Parámetros de costos. Valor actual: {horasDirectos} horas/mes.</li>
          <li><strong>Nómina administrativa:</strong> se calcula con los salarios del personal Administrativo. La nómina admin base manual fue reemplazada y se dejó en $0 para evitar duplicidad.</li>
          <li><strong>Sedes:</strong> los cargos directos y de honorarios pueden pertenecer a una o varias sedes. Se asignan con el botón <strong>Editar sedes</strong>.</li>
          <li><strong>Ver por sede:</strong> cada cargo tiene un botón que muestra cuánto representa en cada sede, en porcentaje y valor. En los cargos directos se separa el costo directo por minutos y el costo indirecto restante.</li>
          <li><strong>Eliminar:</strong> borra el cargo y sus asignaciones de minutos y honorarios en exámenes. Los costos y la nómina se recalculan; la acción no se puede deshacer.</li>
        </ul>
        <p>
          <strong>Para incluir más personal:</strong> crea el rol con el formulario superior y elige la categoría. Si es directo, completa sueldo y provisiones y luego asígnale minutos en Exámenes. Si es de honorarios, define su costo fijo por examen. Si es administrativo distribuido, no requiere sede; si usas el método Nómina de sede, selecciona la sede correspondiente.
        </p>
      </AyudaPantalla>

      <div className="mb-6">
        <p className="text-sm uppercase tracking-[0.2em] text-sky-700">Nómina y categorías</p>
        <h1 className="text-3xl font-bold text-slate-900">Personal, categorías y honorarios</h1>
      </div>

      {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      {!esAdministrador && (
        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
          Tu rol solo permite consultar los costos de personal.
        </div>
      )}

      <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
        El costo de personal de cada examen suma <strong>personal directo</strong> (por minutos en sus sedes) y <strong>honorarios fijos</strong> (por examen y sede). Los cargos directos también generan un costo indirecto por el tiempo no dedicado a exámenes. Los administrativos no se asignan por minutos: su nómina se distribuye por volumen entre todas las sedes. Las horas globales de directos son <strong>{horasDirectos} horas/mes</strong>.
      </div>

      {esAdministrador && (
        <form onSubmit={handleCreate} className="mb-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-3 xl:grid-cols-7">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-500">ID</span>
            <input value={newRol.id} onChange={(event) => setNewRol({ ...newRol, id: event.target.value })} placeholder="Ej. anestesiologo_1" aria-label="ID del rol" title="Identificador único del rol; no se cambia después de crearlo." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" required />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-500">Cargo / rol</span>
            <input value={newRol.cargo} onChange={(event) => setNewRol({ ...newRol, cargo: event.target.value })} placeholder="Nombre visible" aria-label="Nombre del cargo" title="Nombre visible del rol o cargo." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" required />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-500">Categoría</span>
            <select
              value={newRol.categoria_id}
              onChange={(event) => cambiarCategoriaNuevo(event.target.value)}
              aria-label="Categoría de personal"
              title="Categoría y método de costo. Las categorías se administran en Configuración."
              className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800"
              required
            >
              {categorias.map((categoria) => (
                <option key={categoria.id} value={categoria.id}>
                  {categoria.nombre} · {ETIQUETAS_METODO_CORTO[categoria.metodo_costo] || categoria.metodo_costo}
                </option>
              ))}
            </select>
          </label>

          {metodoNuevo === 'nomina_sede' && (
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-slate-500">Sede</span>
              <select
                value={newRol.sede_id}
                onChange={(event) => setNewRol({ ...newRol, sede_id: event.target.value })}
                aria-label="Sede del personal administrativo"
                title="Sede a la que se suma la nómina administrativa de este rol."
                className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800"
                required
              >
                <option value="">Selecciona una sede...</option>
                {sedes.map((sede) => (
                  <option key={sede.id} value={sede.id}>{sede.nombre}</option>
                ))}
              </select>
            </label>
          )}

          {metodoNuevo === 'nomina_distribuida' && (
            <div className="flex items-end rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs leading-5 text-sky-800 md:col-span-3 xl:col-span-3">
              La nómina de este rol se distribuye por volumen entre todas las sedes. No requiere sede.
            </div>
          )}

          {(metodoNuevo === 'minutos' || metodoNuevo === 'fijo_examen') && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 md:col-span-3 xl:col-span-7">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Sedes asignadas</p>
              <p className="mt-1 text-xs text-slate-500">
                Selecciona las sedes en las que participa este cargo. Puede ser más de una.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {sedes.map((sede) => {
                  const marcada = (newRol.sedes || []).includes(sede.id);
                  return (
                    <label key={sede.id} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={marcada}
                        onChange={() => setNewRol((actual) => {
                          const actuales = Array.isArray(actual.sedes) ? actual.sedes : [];
                          return {
                            ...actual,
                            sedes: marcada
                              ? actuales.filter((id) => id !== sede.id)
                              : [...actuales, sede.id],
                          };
                        })}
                      />
                      {sede.nombre}
                    </label>
                  );
                })}
              </div>
              {(newRol.sedes || []).length === 0 && (
                <p className="mt-2 text-xs text-rose-600">Debes seleccionar al menos una sede.</p>
              )}
            </div>
          )}

          {metodoNuevo === 'fijo_examen' ? (
            <div className="flex items-end rounded-xl border border-cyan-200 bg-cyan-50 p-3 text-xs leading-5 text-cyan-800 md:col-span-3 xl:col-span-3">
              El costo de honorarios es fijo por examen. Se configura en Exámenes → Honorarios fijos; no se calcula por minutos.
            </div>
          ) : (
            <>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-slate-500">Sueldo base</span>
                <MonedaInput
                  value={newRol.sueldo_base}
                  onChange={(valor) => setNewRol({ ...newRol, sueldo_base: valor })}
                  placeholder="0,00"
                  aria-label="Sueldo base"
                  title="Valor mensual antes de provisiones."
                  className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-slate-500">Provisiones (%)</span>
                <input type="number" min="0" max="100" step="0.01" value={newRol.prov_pct} onChange={(event) => setNewRol({ ...newRol, prov_pct: event.target.value })} placeholder="% provisiones" aria-label="Porcentaje de provisiones" title="Porcentaje adicional para prestaciones y seguridad social." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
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
              <th className="p-3">Categoría</th>
              <th className="p-3">Sede</th>
              <th className="p-3">Sueldo base</th>
              <th className="p-3">% provisiones</th>
              <th className="p-3">Costo</th>
              <th className="p-3">Acción</th>
            </tr>
          </thead>
          <tbody>
            {personal.map((rol) => {
              const metodo = metodoDe(rol) || 'minutos';
              const esHonorario = metodo === 'fijo_examen';
              const esAdmin = esMetodoAdministrativo(metodo);
              const esAdminAsignado = metodo === 'nomina_sede';
              const esAdminDistribuido = metodo === 'nomina_distribuida';
              const sedesRol = Array.isArray(rol.sedes) ? rol.sedes : [];
              const opcionesCategoria = categorias.some((categoria) => categoria.id === rol.categoria_id) || !rol.categoria_id
                ? categorias
                : [
                    ...categorias,
                    {
                      id: rol.categoria_id,
                      nombre: rol.categoria_nombre || rol.categoria_id,
                      metodo_costo: rol.metodo_costo,
                    },
                  ];

              return (
                <tr key={rol.id} className="border-t border-slate-200">
                  <td className="p-3 font-semibold text-slate-900">{rol.cargo || rol.nombre}</td>
                  <td className="p-3">
                    <select
                      aria-label={`Categoría de ${rol.cargo || rol.id}`}
                      title="Categoría y método de costo del rol."
                      disabled={!esAdministrador}
                      value={rol.categoria_id || ''}
                      onChange={(event) => cambiarCategoriaRol(rol.id, event.target.value)}
                      className="w-56 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {opcionesCategoria.map((categoria) => (
                        <option key={categoria.id} value={categoria.id}>
                          {categoria.nombre} · {ETIQUETAS_METODO_CORTO[categoria.metodo_costo] || categoria.metodo_costo}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-3">
                    {esAdminAsignado ? (
                      <select
                        aria-label={`Sede de ${rol.cargo || rol.id}`}
                        title="Sede a la que se suma la nómina administrativa."
                        disabled={!esAdministrador}
                        value={rol.sede_id || ''}
                        onChange={(event) => updateField(rol.id, 'sede_id', event.target.value)}
                        className="w-40 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <option value="">Selecciona...</option>
                        {sedes.map((sede) => (
                          <option key={sede.id} value={sede.id}>{sede.nombre}</option>
                        ))}
                      </select>
                    ) : esAdminDistribuido ? (
                      <span className="text-xs font-medium text-sky-700">Todas (por volumen)</span>
                    ) : metodo === 'minutos' || metodo === 'fijo_examen' ? (
                      <div>
                        <p className="text-xs text-slate-700">
                          {sedesRol.length === 0
                            ? 'Sin sede'
                            : sedesRol.map((sede) => sede.nombre || sede.id || sede).join(', ')}
                        </p>
                        {esAdministrador && (
                          <button
                            type="button"
                            onClick={() => setRolSedesEdicion(rol)}
                            title="Asignar o cambiar las sedes de este cargo."
                            className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-900"
                          >
                            Editar sedes
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>

                  {esHonorario ? (
                    <td colSpan={3} className="p-3 text-xs text-slate-500">
                      <div>Costo fijo por examen. Se configura en <strong>Exámenes → Honorarios fijos</strong>.</div>
                      <button
                        type="button"
                        onClick={() => abrirDetalleSedes(rol)}
                        title="Ver cuánto representa este cargo en cada sede."
                        className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-900"
                      >
                        Ver por sede
                      </button>
                    </td>
                  ) : (
                    <>
                      <td className="p-3">
                        <MonedaInput
                          aria-label={`Sueldo base de ${rol.cargo || rol.id}`}
                          title="Valor mensual antes de provisiones."
                          disabled={!esAdministrador}
                          value={rol.sueldo_base ?? 0}
                          onChange={(valor) => updateField(rol.id, 'sueldo_base', valor)}
                          className="w-36 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                        />
                      </td>
                      <td className="p-3">
                        <input
                          aria-label={`Provisiones de ${rol.cargo || rol.id}`}
                          title="Porcentaje adicional para prestaciones y seguridad social."
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          disabled={!esAdministrador}
                          value={rol.prov_pct ?? 0}
                          onChange={(event) => updateField(rol.id, 'prov_pct', event.target.value)}
                          className="w-24 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                        />
                      </td>
                      <td className="p-3 text-slate-600" title={`Método: ${ETIQUETAS_METODO[metodo] || metodo}.`}>
                        {esAdmin ? (
                          <>
                            <div className="font-medium text-slate-800">{formatearMoneda(rol.costo_mensual)} / mes</div>
                            <div className="text-[10px] text-slate-400">
                              {esAdminDistribuido
                                ? 'Se distribuye por volumen entre todas las sedes'
                                : 'Se suma a la nómina administrativa de la sede'}
                            </div>
                          </>
                        ) : (
                          <>
                            <div>{formatearMoneda(rol.costo_hora)} / hora</div>
                            <div>{formatearMoneda(rol.costo_minuto)} / minuto</div>
                            <div className="text-[10px] text-slate-400">{formatearMoneda(rol.costo_mensual)} / mes con provisiones</div>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => abrirDetalleSedes(rol)}
                          title="Ver cuánto representa este cargo en cada sede."
                          className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-900"
                        >
                          Ver por sede
                        </button>
                      </td>
                    </>
                  )}

                  <td className="p-3">
                    {esAdministrador ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <button onClick={() => handleSave(rol)} disabled={savingId === rol.id || deletingId === rol.id} className="rounded bg-lime-600 px-3 py-2 font-medium text-white disabled:opacity-50">
                          {savingId === rol.id ? 'Guardando...' : 'Guardar'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(rol)}
                          disabled={savingId === rol.id || deletingId === rol.id}
                          title="Eliminar este cargo y sus asignaciones en exámenes."
                          aria-label={`Eliminar ${rol.cargo || rol.id}`}
                          className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          {deletingId === rol.id ? 'Eliminando...' : 'Eliminar'}
                        </button>
                      </div>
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

      <DetalleCargoSedesModal
        rol={rolSedes}
        detalle={detalleSedes}
        loading={cargandoSedes}
        error={errorSedes}
        onClose={cerrarDetalleSedes}
      />

      {rolSedesEdicion && (
        <AsignarSedesModal
          rol={rolSedesEdicion}
          sedes={sedes}
          onClose={() => setRolSedesEdicion(null)}
          onSaved={(sedesGuardadas) => {
            handleSedesSaved(rolSedesEdicion.id, sedesGuardadas);
          }}
        />
      )}
    </div>
  );
}
