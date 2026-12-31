import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AyudaPantalla from '../components/AyudaPantalla';
import MonedaInput from '../components/MonedaInput';
import api from '../api/axiosConfig';
import { useAuth } from '../context/AuthContext';
import { useSedeContext } from '../context/SedeContext';
import { formatearMoneda } from '../utils/formato';

const nuevaSedeVacia = () => ({
  id: '',
  nombre: '',
  arriendo: 0,
  servicios: 0,
  admin: 0,
  mtto: 0,
  volumen: 1,
});

// El registro histórico de Girardot se creó con id "chaparral". La migración
// 009 lo normaliza; mientras el backend lo aplica, mostramos el id correcto.
const IDS_SEDE_VISIBLES = {
  chaparral: 'girardot',
};

export default function Sedes() {
  const [sedes, setSedes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState('');
  const [newSede, setNewSede] = useState(nuevaSedeVacia);
  const [creating, setCreating] = useState(false);
  const [sedeCostosId, setSedeCostosId] = useState('');
  const [rubrosCostos, setRubrosCostos] = useState([]);
  const [nuevoCosto, setNuevoCosto] = useState({ nombre: '', valor_mensual: '', rubro_id: '' });
  const [creandoCosto, setCreandoCosto] = useState(false);
  const [guardandoCostoId, setGuardandoCostoId] = useState(null);
  const [costosError, setCostosError] = useState('');
  const { tienePermiso } = useAuth();
  const { setSedes: setSedesContext } = useSedeContext();

  const esAdministrador = tienePermiso('sedes.editar');

  const fetchSedes = useCallback(async (mostrarLoading = true) => {
    if (mostrarLoading) {
      setLoading(true);
    }

    try {
      const res = await api.get('/sedes');
      const list = Array.isArray(res?.data) ? res.data : [];
      setSedes(list);
      setSedesContext(list);
      setError('');
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudieron cargar las sedes.');
    } finally {
      if (mostrarLoading) {
        setLoading(false);
      }
    }
  }, [setSedesContext]);

  useEffect(() => {
    fetchSedes();
    api.get('/referencias')
      .then((res) => {
        setRubrosCostos(
          Array.isArray(res?.data?.rubrosCostos) ? res.data.rubrosCostos : []
        );
      })
      .catch(() => {
        setRubrosCostos([]);
      });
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

  const sedeCostos = sedes.find((sede) => sede.id === sedeCostosId) || sedes[0] || null;
  const totalNominaAdminPersonal = sedes.reduce(
    (suma, sede) => suma + (Number(sede.nomina_admin_personal) || 0),
    0
  );

  const nombreRubro = (rubroId, porDefecto) =>
    rubrosCostos.find((rubro) => rubro.id === rubroId)?.nombre || porDefecto;

  const sumarAdicionalesPorRubro = (costos = []) =>
    costos.reduce((mapa, costo) => {
      const rubroId = costo.rubro_id;
      if (!rubroId) return mapa;
      return {
        ...mapa,
        [rubroId]: (mapa[rubroId] || 0) + (Number(costo.valor_mensual) || 0),
      };
    }, {});

  const updateCostoField = (sedeId, costoId, field, value) => {
    setSedes((current) =>
      current.map((sede) =>
        sede.id === sedeId
          ? {
              ...sede,
              costos_adicionales: (sede.costos_adicionales || []).map((costo) =>
                costo.id === costoId ? { ...costo, [field]: value } : costo
              ),
            }
          : sede
      )
    );
  };

  const actualizarCostosSede = (sedeId, transformarCostos) => {
    const siguiente = sedes.map((sede) => {
      if (sede.id !== sedeId) {
        return sede;
      }

      const extrasActuales = sede.costos_adicionales || [];
      const otrosActuales = Number(sede.otros_costos_fijos) || 0;
      const totalActual = Number(sede.total_costos_fijos) || 0;
      const baseTotal = totalActual - otrosActuales;
      const extrasNuevos = transformarCostos(extrasActuales);
      const otrosNuevos = extrasNuevos.reduce(
        (suma, item) => suma + (Number(item.valor_mensual) || 0),
        0
      );

      return {
        ...sede,
        costos_adicionales: extrasNuevos,
        otros_costos_fijos: otrosNuevos,
        total_costos_fijos: baseTotal + otrosNuevos,
      };
    });

    setSedes(siguiente);
    setSedesContext(siguiente);
  };

  const handleAddCosto = async (event) => {
    event.preventDefault();
    if (!sedeCostos) {
      return;
    }

    setCreandoCosto(true);
    setCostosError('');

    try {
      const respuesta = await api.post(
        `/sedes/${encodeURIComponent(sedeCostos.id)}/costos-adicionales`,
        {
          nombre: nuevoCosto.nombre,
          valor_mensual: Number(nuevoCosto.valor_mensual) || 0,
          rubro_id: nuevoCosto.rubro_id,
        }
      );

      const nuevoCostoCreado = respuesta?.data?.data;

      if (nuevoCostoCreado) {
        actualizarCostosSede(sedeCostos.id, (extras) => [...extras, nuevoCostoCreado]);
      } else {
        await fetchSedes(false);
      }

      setNuevoCosto({ nombre: '', valor_mensual: '', rubro_id: '' });
    } catch (err) {
      setCostosError(err?.response?.data?.error || 'No se pudo agregar el costo adicional.');
    } finally {
      setCreandoCosto(false);
    }
  };

  const handleSaveCosto = async (costo) => {
    if (!sedeCostos) {
      return;
    }

    setGuardandoCostoId(costo.id);
    setCostosError('');

    try {
      const respuesta = await api.put(
        `/sedes/${encodeURIComponent(sedeCostos.id)}/costos-adicionales/${costo.id}`,
        {
          nombre: costo.nombre,
          valor_mensual: Number(costo.valor_mensual) || 0,
          rubro_id: costo.rubro_id,
        }
      );

      const costoActualizado = respuesta?.data?.data;

      if (costoActualizado) {
        actualizarCostosSede(sedeCostos.id, (extras) =>
          extras.map((item) => (item.id === costo.id ? costoActualizado : item))
        );
      } else {
        await fetchSedes(false);
      }
    } catch (err) {
      setCostosError(err?.response?.data?.error || 'No se pudo actualizar el costo adicional.');
    } finally {
      setGuardandoCostoId(null);
    }
  };

  const handleDeleteCosto = async (costo) => {
    if (!sedeCostos) {
      return;
    }

    const confirmar = window.confirm(
      `¿Eliminar el costo adicional "${costo.nombre}" de la sede "${sedeCostos.nombre}"?`
    );

    if (!confirmar) {
      return;
    }

    setCostosError('');

    try {
      await api.delete(
        `/sedes/${encodeURIComponent(sedeCostos.id)}/costos-adicionales/${costo.id}`
      );
      actualizarCostosSede(sedeCostos.id, (extras) =>
        extras.filter((item) => item.id !== costo.id)
      );
    } catch (err) {
      setCostosError(err?.response?.data?.error || 'No se pudo eliminar el costo adicional.');
    }
  };

  if (loading) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-slate-600">Cargando sedes...</div>;
  }

  return (
    <div className="max-w-7xl">
      <AyudaPantalla titulo="Ayuda · Paso 1: Sedes">
        <p>
          Registra las sedes, sus cuatro costos fijos base y los costos fijos adicionales que necesite. El volumen de la sede se administra en el paso 6 (Volúmenes) y aquí solo se muestra.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>ID:</strong> identifica la sede en todo el sistema; no se puede cambiar después de crearla.</li>
          <li><strong>Nombre:</strong> es el nombre visible en selectores, reportes y simulaciones.</li>
          <li><strong>Arrendamiento:</strong> valor mensual del alquiler de la sede.</li>
          <li><strong>Servicios públicos:</strong> servicios públicos y otros gastos recurrentes de operación.</li>
          <li><strong>Nómina administrativa base:</strong> costo mensual de administración capturado manualmente. La nómina del personal con categoría <strong>Administrativos</strong> en Personal se suma a este valor.</li>
          <li><strong>Mantenimiento:</strong> mantenimiento, reparaciones y otros costos fijos.</li>
          <li><strong>Volumen inicial:</strong> volumen mensual esperado al crear la sede; después se ajusta por examen en Volúmenes.</li>
          <li><strong>Costos adicionales:</strong> al final de la página se pueden agregar conceptos ilimitados por sede (servicios, comunicaciones, seguros, licencias, etc.). Cada uno debe clasificarse en un rubro y se suma al costo fijo mensual.</li>
          <li><strong>Rubro:</strong> clasificación del costo para la discriminación por rubro. Los rubros se administran en Configuración → Rubros de costos.</li>
          <li><strong>Valores:</strong> los importes se muestran con separador de miles (punto) y decimales con coma. Al entrar al campo puedes escribir el número sin formato.</li>
        </ul>
        <p>
          Para editar una sede existente, modifica su nombre o sus cuatro costos base en la fila y pulsa <strong>Guardar</strong>. Los costos adicionales se administran en la sección <strong>Costos adicionales por sede</strong>, al final de la página. La nómina administrativa del personal de la sede se suma automáticamente. Los cambios quedan registrados en Auditoría.
        </p>
      </AyudaPantalla>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-lime-700">Configuración</p>
          <h1 className="text-3xl font-bold text-slate-900">Sedes y Costos Fijos</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {sedes.length > 0 && (
            <button
              type="button"
              onClick={() => document.getElementById('costos-adicionales')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              title="Ir a la sección de costos fijos adicionales de la sede."
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:border-sky-300 hover:text-sky-700"
            >
              Costos adicionales
            </button>
          )}
          <Link to="/volumenes" className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:border-slate-300">
            Volúmenes por examen
          </Link>
        </div>
      </div>

      {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      {!esAdministrador && (
        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
          Tu rol no permite modificar los costos fijos de las sedes.{' '}
          {tienePermiso('volumenes.editar') && 'Los volúmenes por examen se editan en la sección Volúmenes.'}
        </div>
      )}

      {esAdministrador && (
        <form onSubmit={handleCreate} className="mb-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-4 xl:grid-cols-8">
          <input value={newSede.id} onChange={(event) => setNewSede({ ...newSede, id: event.target.value })} placeholder="ID" aria-label="ID de la sede" title="Identificador único de la sede; no se cambia después de crearla." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" required />
          <input value={newSede.nombre} onChange={(event) => setNewSede({ ...newSede, nombre: event.target.value })} placeholder="Nombre sede" aria-label="Nombre de la sede" title="Nombre visible de la sede en toda la aplicación." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 md:col-span-2 xl:col-span-1" required />
          <MonedaInput value={newSede.arriendo} onChange={(valor) => setNewSede({ ...newSede, arriendo: valor })} placeholder="Arrendamiento" aria-label="Arrendamiento mensual" title="Alquiler mensual de la sede." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <MonedaInput value={newSede.servicios} onChange={(valor) => setNewSede({ ...newSede, servicios: valor })} placeholder="Servicios públicos" aria-label="Servicios públicos" title="Servicios públicos y gastos recurrentes de operación." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <MonedaInput value={newSede.admin} onChange={(valor) => setNewSede({ ...newSede, admin: valor })} placeholder="Nómina admin base" aria-label="Nómina administrativa base" title="Costo mensual de la nómina administrativa base de la sede." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <MonedaInput value={newSede.mtto} onChange={(valor) => setNewSede({ ...newSede, mtto: valor })} placeholder="Mantenimiento" aria-label="Mantenimiento y otros" title="Mantenimiento, reparaciones y otros costos fijos." className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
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
              <th className="p-3">{nombreRubro('arrendamiento', 'Arrendamiento')}</th>
              <th className="p-3">{nombreRubro('servicios_publicos', 'Servicios públicos')}</th>
              <th className="p-3">{nombreRubro('nomina_administrativa', 'Nómina administrativa')}</th>
              <th className="p-3">{nombreRubro('mantenimiento', 'Mantenimiento')}</th>
              <th className="p-3">Total fijos</th>
              <th className="p-3">Volumen total</th>
              <th className="p-3">Acción</th>
            </tr>
          </thead>
          <tbody>
            {sedes.map((sede) => {
              const adicionalesRubro = sumarAdicionalesPorRubro(sede.costos_adicionales);

              return (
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
                    ID: {IDS_SEDE_VISIBLES[String(sede.id || '').toLowerCase()] || sede.id}
                  </div>
                </td>
                <td className="p-3">
                  <MonedaInput aria-label={`${nombreRubro('arrendamiento', 'Arrendamiento')} de ${sede.nombre}`} title="Alquiler mensual base de la sede." disabled={!esAdministrador} value={sede.arriendo ?? 0} onChange={(valor) => updateField(sede.id, 'arriendo', valor)} className="w-32 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60" />
                  {Number(adicionalesRubro.arrendamiento) > 0 && (
                    <p className="mt-1 text-[10px] uppercase tracking-[0.08em] text-slate-400">
                      Adicionales: {formatearMoneda(adicionalesRubro.arrendamiento)}
                    </p>
                  )}
                </td>
                <td className="p-3">
                  <MonedaInput aria-label={`${nombreRubro('servicios_publicos', 'Servicios públicos')} de ${sede.nombre}`} title="Servicios públicos base de la sede." disabled={!esAdministrador} value={sede.servicios ?? 0} onChange={(valor) => updateField(sede.id, 'servicios', valor)} className="w-32 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60" />
                  {Number(adicionalesRubro.servicios_publicos) > 0 && (
                    <p className="mt-1 text-[10px] uppercase tracking-[0.08em] text-slate-400">
                      Adicionales: {formatearMoneda(adicionalesRubro.servicios_publicos)}
                    </p>
                  )}
                </td>
                <td className="p-3">
                  <MonedaInput aria-label={`${nombreRubro('nomina_administrativa', 'Nómina administrativa')} base de ${sede.nombre}`} title="Nómina administrativa base. La nómina administrativa de Personal y los adicionales del mismo rubro se muestran debajo." disabled={!esAdministrador} value={sede.admin ?? 0} onChange={(valor) => updateField(sede.id, 'admin', valor)} className="w-32 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60" />
                  {Number(sede.nomina_admin_personal) > 0 && (
                    <p className="mt-1 text-[10px] uppercase tracking-[0.08em] text-slate-400">
                      Personal: {formatearMoneda(sede.nomina_admin_personal)}
                    </p>
                  )}
                  {Number(adicionalesRubro.nomina_administrativa) > 0 && (
                    <p className="mt-1 text-[10px] uppercase tracking-[0.08em] text-slate-400">
                      Adicionales: {formatearMoneda(adicionalesRubro.nomina_administrativa)}
                    </p>
                  )}
                </td>
                <td className="p-3">
                  <MonedaInput aria-label={`${nombreRubro('mantenimiento', 'Mantenimiento')} de ${sede.nombre}`} title="Mantenimiento, reparaciones y otros costos fijos." disabled={!esAdministrador} value={sede.mtto ?? 0} onChange={(valor) => updateField(sede.id, 'mtto', valor)} className="w-32 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60" />
                  {Number(adicionalesRubro.mantenimiento) > 0 && (
                    <p className="mt-1 text-[10px] uppercase tracking-[0.08em] text-slate-400">
                      Adicionales: {formatearMoneda(adicionalesRubro.mantenimiento)}
                    </p>
                  )}
                </td>
                <td className="p-3" title="Suma de arriendo, servicios, nómina administrativa, mantenimiento, costos adicionales y nómina administrativa de Personal.">
                  <div className="font-semibold text-slate-900">{formatearMoneda(sede.total_costos_fijos)}</div>
                  {Number(sede.otros_costos_fijos) > 0 && (
                    <div className="text-[10px] uppercase tracking-[0.08em] text-slate-400">
                      Adicionales: {formatearMoneda(sede.otros_costos_fijos)}
                    </div>
                  )}
                </td>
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
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-2 space-y-1 text-xs leading-5 text-slate-500">
        <p>
          <strong>Total fijos</strong> = {nombreRubro('arrendamiento', 'Arrendamiento')} + {nombreRubro('servicios_publicos', 'Servicios públicos')} + {nombreRubro('nomina_administrativa', 'Nómina administrativa')} base + {nombreRubro('mantenimiento', 'Mantenimiento')} + costos adicionales + nómina administrativa de Personal.
        </p>
        {totalNominaAdminPersonal === 0 ? (
          <p>
            No hay roles clasificados como <strong>Administrativos</strong>; por eso la nómina administrativa solo muestra el valor base. Para sumar personal administrativo, clasifícalo en <Link to="/personal" className="font-semibold text-sky-700 underline">Personal</Link> y asígnale una sede.
          </p>
        ) : (
          <p>
            La nómina administrativa del personal clasificado como Administrativo ya está sumada en Total fijos.
          </p>
        )}
      </div>

      {sedes.length > 0 && sedeCostos && (
        <section id="costos-adicionales" className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm uppercase tracking-[0.2em] text-sky-700">Costos fijos</p>
              <h2 className="mt-1 text-xl font-bold text-slate-900">Costos adicionales por sede</h2>
              <p className="mt-2 max-w-2xl text-sm text-slate-500">
                Agrega los conceptos mensuales que necesite la sede. Se suman a los cuatro costos base y se prorratean en el costo por examen.
              </p>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500" htmlFor="costos-sede">Sede</label>
              <select
                id="costos-sede"
                value={sedeCostos.id}
                onChange={(event) => {
                  setSedeCostosId(event.target.value);
                  setCostosError('');
                }}
                title="Sede cuyos costos adicionales se consultan o editan."
                className="rounded-lg border border-slate-200 bg-white p-2 text-sm text-slate-800 shadow-sm"
              >
                {sedes.map((sede) => (
                  <option key={sede.id} value={sede.id}>{sede.nombre}</option>
                ))}
              </select>
            </div>
          </div>

          {costosError && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{costosError}</div>
          )}

          {!esAdministrador && (
            <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
              Tu rol solo permite consultar los costos adicionales de la sede.
            </div>
          )}

          {esAdministrador && (
            <form onSubmit={handleAddCosto} className="mb-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 md:grid-cols-[1fr_240px_220px_auto]">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-slate-500">Concepto</span>
                <input
                  value={nuevoCosto.nombre}
                  onChange={(event) => setNuevoCosto({ ...nuevoCosto, nombre: event.target.value })}
                  placeholder="Ej. Seguros, licencias, equipos..."
                  aria-label="Nombre del costo adicional"
                  title="Nombre del costo fijo adicional que quieres agregar a la sede."
                  className="rounded border border-slate-200 bg-white p-2 text-slate-800"
                  required
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-slate-500">Rubro</span>
                <select
                  value={nuevoCosto.rubro_id}
                  onChange={(event) => setNuevoCosto({ ...nuevoCosto, rubro_id: event.target.value })}
                  aria-label="Rubro del costo adicional"
                  title="Clasificación del costo adicional. Los rubros se administran en Configuración."
                  className="rounded border border-slate-200 bg-white p-2 text-slate-800"
                  required
                >
                  <option value="">Selecciona un rubro...</option>
                  {rubrosCostos.map((rubro) => (
                    <option key={rubro.id} value={rubro.id}>{rubro.nombre}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-slate-500">Valor mensual (COP)</span>
                <MonedaInput
                  value={nuevoCosto.valor_mensual}
                  onChange={(valor) => setNuevoCosto({ ...nuevoCosto, valor_mensual: valor })}
                  placeholder="0,00"
                  aria-label="Valor mensual del costo adicional"
                  title="Valor mensual en pesos colombianos. Se suma al costo fijo mensual de la sede."
                  className="rounded border border-slate-200 bg-white p-2 text-slate-800"
                  required
                />
              </label>
              <div className="flex items-end">
                <button type="submit" disabled={creandoCosto} className="rounded bg-lime-600 px-3 py-2 font-medium text-white disabled:opacity-60">
                  {creandoCosto ? 'Agregando...' : 'Adicionar costo'}
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full text-left text-sm text-slate-700">
              <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
                <tr>
                  <th className="p-3">Concepto</th>
                  <th className="p-3">Rubro</th>
                  <th className="p-3">Valor mensual</th>
                  <th className="p-3">Acción</th>
                </tr>
              </thead>
              <tbody>
                {(sedeCostos.costos_adicionales || []).map((costo) => (
                  <tr key={costo.id} className="border-t border-slate-200">
                    <td className="p-3">
                      {esAdministrador ? (
                        <input
                          value={costo.nombre ?? ''}
                          onChange={(event) => updateCostoField(sedeCostos.id, costo.id, 'nombre', event.target.value)}
                          aria-label={`Nombre del costo adicional ${costo.nombre}`}
                          title="Nombre del concepto. No puede repetirse en la misma sede."
                          className="w-64 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800"
                        />
                      ) : (
                        <span className="font-medium text-slate-900">{costo.nombre}</span>
                      )}
                    </td>
                    <td className="p-3">
                      {esAdministrador ? (
                        <select
                          value={costo.rubro_id ?? ''}
                          onChange={(event) => updateCostoField(sedeCostos.id, costo.id, 'rubro_id', event.target.value)}
                          aria-label={`Rubro de ${costo.nombre}`}
                          title="Clasificación del costo adicional. Cada costo debe tener un rubro."
                          className="w-48 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800"
                          required
                        >
                          {rubrosCostos.map((rubro) => (
                            <option key={rubro.id} value={rubro.id}>{rubro.nombre}</option>
                          ))}
                        </select>
                      ) : (
                        <span>{costo.rubro_nombre || '—'}</span>
                      )}
                    </td>
                    <td className="p-3">
                      {esAdministrador ? (
                        <MonedaInput
                          value={costo.valor_mensual ?? 0}
                          onChange={(valor) => updateCostoField(sedeCostos.id, costo.id, 'valor_mensual', valor)}
                          aria-label={`Valor mensual de ${costo.nombre}`}
                          title="Valor mensual en pesos colombianos de este costo adicional."
                          className="w-40 rounded border border-slate-200 bg-slate-50 p-2 text-slate-800"
                        />
                      ) : (
                        <span>{formatearMoneda(costo.valor_mensual)}</span>
                      )}
                    </td>
                    <td className="p-3">
                      {esAdministrador ? (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleSaveCosto(costo)}
                            disabled={guardandoCostoId === costo.id}
                            className="rounded bg-lime-600 px-3 py-2 font-medium text-white disabled:opacity-50"
                          >
                            {guardandoCostoId === costo.id ? 'Guardando...' : 'Guardar'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCosto(costo)}
                            className="rounded border border-rose-200 bg-rose-50 px-3 py-2 font-medium text-rose-700 hover:bg-rose-100"
                          >
                            Eliminar
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">Solo lectura</span>
                      )}
                    </td>
                  </tr>
                ))}
                {(sedeCostos.costos_adicionales || []).length === 0 && (
                  <tr>
                    <td colSpan={4} className="p-5 text-center text-sm text-slate-500">
                      Esta sede todavía no tiene costos adicionales.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-sm">
            <div className="flex flex-wrap items-center gap-4">
              <span className="text-slate-500">
                Total adicional: <strong className="text-slate-800">{formatearMoneda(sedeCostos.otros_costos_fijos)}</strong>
              </span>
              <span className="text-slate-500">
                Nómina administrativa: {formatearMoneda(sedeCostos.admin)} base
                {Number(sedeCostos.nomina_admin_personal) > 0 && (
                  <> + {formatearMoneda(sedeCostos.nomina_admin_personal)} Personal</>
                )}
                {' '}= <strong className="text-slate-800">{formatearMoneda(sedeCostos.admin_total)}</strong>
              </span>
            </div>
            <span className="text-slate-600">
              Total costos fijos de la sede (base + adicionales + Personal):{' '}
              <strong className="text-lg text-slate-900">{formatearMoneda(sedeCostos.total_costos_fijos)}</strong>
            </span>
          </div>
        </section>
      )}
    </div>
  );
}
