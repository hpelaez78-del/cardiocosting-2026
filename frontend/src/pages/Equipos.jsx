import { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import api from '../api/axiosConfig';
import AyudaPantalla from '../components/AyudaPantalla';
import MonedaInput from '../components/MonedaInput';
import { useAuth } from '../context/AuthContext';
import { formatearMoneda, formatearNumero } from '../utils/formato';

const equipoVacio = () => ({
  nombre: '',
  costo_adquisicion: 0,
  valor_residual: 0,
  vida_util_meses: '',
  activo: true,
  asignaciones: [],
});

export default function Equipos() {
  const [equipos, setEquipos] = useState([]);
  const [examenes, setExamenes] = useState([]);
  const [form, setForm] = useState(equipoVacio);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const { tienePermiso } = useAuth();
  const puedeEditar = tienePermiso('equipos.editar');

  const cargar = async () => {
    setLoading(true);
    try {
      const [equiposRes, referenciasRes] = await Promise.all([
        api.get('/equipos'),
        api.get('/referencias'),
      ]);
      const listaExamenes = Array.isArray(referenciasRes?.data?.examenes)
        ? referenciasRes.data.examenes
        : [];
      setEquipos(Array.isArray(equiposRes?.data) ? equiposRes.data : []);
      setExamenes(listaExamenes);
      setError('');
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudieron cargar los equipos.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  const examenesDisponibles = useMemo(() => {
    const asignados = new Set(form.asignaciones.map((item) => item.examen_id));
    return examenes.filter((examen) => !asignados.has(examen.id));
  }, [examenes, form.asignaciones]);

  const depreciacionMensual = useMemo(() => {
    const adquisicion = Number(form.costo_adquisicion) || 0;
    const residual = Number(form.valor_residual) || 0;
    const vida = Number(form.vida_util_meses) || 0;
    if (vida <= 0) return 0;
    return Math.max(adquisicion - residual, 0) / vida;
  }, [form.costo_adquisicion, form.valor_residual, form.vida_util_meses]);

  const totalPorcentaje = form.asignaciones.reduce(
    (suma, item) => suma + (Number(item.porcentaje_uso) || 0),
    0
  );

  const cambiarCampo = (campo, valor) => {
    setForm((actual) => ({ ...actual, [campo]: valor }));
  };

  const agregarExamen = () => {
    setForm((actual) => ({
      ...actual,
      asignaciones: [...actual.asignaciones, { examen_id: '', porcentaje_uso: '' }],
    }));
  };

  const quitarAsignacion = (indice) => {
    setForm((actual) => ({
      ...actual,
      asignaciones: actual.asignaciones.filter((_, i) => i !== indice),
    }));
  };

  const cambiarAsignacion = (indice, campo, valor) => {
    setForm((actual) => ({
      ...actual,
      asignaciones: actual.asignaciones.map((item, i) =>
        i === indice ? { ...item, [campo]: valor } : item
      ),
    }));
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(equipoVacio());
  };

  const handleEdit = (equipo) => {
    setEditingId(equipo.id);
    setForm({
      nombre: equipo.nombre || '',
      costo_adquisicion: equipo.costo_adquisicion ?? 0,
      valor_residual: equipo.valor_residual ?? 0,
      vida_util_meses: equipo.vida_util_meses ?? '',
      activo: Boolean(equipo.activo),
      asignaciones: (Array.isArray(equipo.asignaciones) ? equipo.asignaciones : []).map((item) => ({
        examen_id: item.examen_id,
        porcentaje_uso: item.porcentaje_uso,
      })),
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');

    try {
      const payload = {
        nombre: form.nombre,
        costo_adquisicion: Number(form.costo_adquisicion) || 0,
        valor_residual: Number(form.valor_residual) || 0,
        vida_util_meses: Number(form.vida_util_meses),
        activo: form.activo,
        asignaciones: form.asignaciones
          .filter((item) => item.examen_id)
          .map((item) => ({
            examen_id: item.examen_id,
            porcentaje_uso: Number(item.porcentaje_uso) || 0,
          })),
      };

      if (editingId) {
        await api.put(`/equipos/${editingId}`, payload);
      } else {
        await api.post('/equipos', payload);
      }

      resetForm();
      await cargar();
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo guardar el equipo.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (equipo) => {
    if (!window.confirm(`¿Eliminar el equipo "${equipo.nombre}"?`)) return;

    setError('');
    try {
      await api.delete(`/equipos/${equipo.id}`);
      if (editingId === equipo.id) resetForm();
      await cargar();
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo eliminar el equipo.');
    }
  };

  if (loading) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-slate-600">Cargando equipos...</div>;
  }

  return (
    <div className="max-w-7xl">
      <div className="mb-6">
        <p className="text-sm uppercase tracking-[0.2em] text-sky-700">Equipos</p>
        <h1 className="text-3xl font-bold text-slate-900">Equipos y depreciaciones</h1>
      </div>

      <AyudaPantalla titulo="Ayuda · Paso 5: Equipos">
        <p>
          Registra los equipos y la depreciación mensual que se asigna a cada examen. La depreciación se calcula
          por costo de adquisición, valor residual y vida útil.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Depreciación mensual:</strong> (costo de adquisición − valor residual) ÷ vida útil en meses.</li>
          <li><strong>Asignación:</strong> cada equipo se puede repartir entre exámenes usando porcentajes. La suma no puede superar 100%.</li>
          <li><strong>Inactivo:</strong> el equipo deja de aportar depreciación a los exámenes, pero queda en el catálogo.</li>
          <li>La depreciación de cada examen se consulta en <strong>Exámenes</strong> y no se escribe allí manualmente.</li>
        </ul>
      </AyudaPantalla>

      {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      {!puedeEditar && (
        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
          Tu rol solo permite consultar los equipos.
        </div>
      )}

      {puedeEditar && (
        <form onSubmit={handleSubmit} className="mb-6 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="grid gap-3 md:grid-cols-4">
            <label className="flex flex-col gap-1 md:col-span-2">
              <span className="text-xs font-medium text-slate-500">Nombre del equipo</span>
              <input
                value={form.nombre}
                onChange={(event) => cambiarCampo('nombre', event.target.value)}
                aria-label="Nombre del equipo"
                placeholder="Ej. Equipo de ecocardiografía"
                className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800"
                required
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-slate-500">Costo de adquisición (COP)</span>
              <MonedaInput
                value={form.costo_adquisicion}
                onChange={(valor) => cambiarCampo('costo_adquisicion', valor)}
                aria-label="Costo de adquisición del equipo"
                className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-slate-500">Valor residual (COP)</span>
              <MonedaInput
                value={form.valor_residual}
                onChange={(valor) => cambiarCampo('valor_residual', valor)}
                aria-label="Valor residual del equipo"
                className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-slate-500">Vida útil (meses)</span>
              <input
                type="number"
                min="1"
                step="1"
                value={form.vida_util_meses}
                onChange={(event) => cambiarCampo('vida_util_meses', event.target.value)}
                aria-label="Vida útil del equipo en meses"
                className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800"
                required
              />
            </label>
            <label className="flex items-center gap-2 self-end rounded border border-slate-200 bg-slate-50 p-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.activo}
                onChange={(event) => cambiarCampo('activo', event.target.checked)}
              />
              Activo
            </label>
            <div className="flex flex-col justify-end rounded-xl border border-slate-200 bg-slate-50 p-3">
              <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-slate-400">Depreciación mensual</span>
              <span className="text-lg font-bold text-slate-900">{formatearMoneda(depreciacionMensual)}</span>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Asignación a exámenes</p>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  La depreciación mensual se reparte según el porcentaje de uso asignado. Suma actual: {formatearNumero(totalPorcentaje, 2)} %.
                </p>
              </div>
              <button
                type="button"
                onClick={agregarExamen}
                disabled={examenesDisponibles.length === 0}
                className="rounded border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Agregar examen
              </button>
            </div>

            {form.asignaciones.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">Este equipo no está asignado a ningún examen.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {form.asignaciones.map((asignacion, indice) => {
                  const opciones = examenes.filter(
                    (examen) =>
                      examen.id === asignacion.examen_id ||
                      !form.asignaciones.some((item, i) => i !== indice && item.examen_id === examen.id)
                  );
                  return (
                    <div key={`${asignacion.examen_id}-${indice}`} className="grid items-end gap-2 rounded-xl border border-slate-200 bg-white p-3 md:grid-cols-[1fr_180px_auto]">
                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-medium text-slate-500">Examen</span>
                        <select
                          value={asignacion.examen_id}
                          onChange={(event) => cambiarAsignacion(indice, 'examen_id', event.target.value)}
                          aria-label={`Examen de la asignación ${indice + 1}`}
                          className="rounded border border-slate-200 bg-white p-2 text-slate-800"
                          required
                        >
                          <option value="">Selecciona un examen...</option>
                          {opciones.map((examen) => (
                            <option key={examen.id} value={examen.id}>{examen.nombre}</option>
                          ))}
                        </select>
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-xs font-medium text-slate-500">% de uso</span>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          value={asignacion.porcentaje_uso}
                          onChange={(event) => cambiarAsignacion(indice, 'porcentaje_uso', event.target.value)}
                          aria-label={`Porcentaje de uso de la asignación ${indice + 1}`}
                          className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800"
                          required
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => quitarAsignacion(indice)}
                        title="Quitar esta asignación"
                        aria-label="Quitar asignación"
                        className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-white p-2 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-4 flex gap-2">
            <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded bg-lime-600 px-4 py-2 font-medium text-white disabled:opacity-60">
              <Plus className="h-4 w-4" />
              {saving ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Crear equipo'}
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
              <th className="px-3 py-3">Equipo</th>
              <th className="px-3 py-3 text-right">Costo adquisición</th>
              <th className="px-3 py-3 text-right">Valor residual</th>
              <th className="px-3 py-3 text-right">Vida útil</th>
              <th className="px-3 py-3 text-right">Depreciación mensual</th>
              <th className="px-3 py-3">Asignaciones</th>
              <th className="px-3 py-3 text-center">Estado</th>
              {puedeEditar && <th className="px-3 py-3 text-center">Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {equipos.length === 0 ? (
              <tr>
                <td colSpan={puedeEditar ? 8 : 7} className="px-3 py-8 text-center text-sm text-slate-500">
                  No hay equipos registrados.
                </td>
              </tr>
            ) : (
              equipos.map((equipo) => (
                <tr key={equipo.id} className="border-t border-slate-200 hover:bg-slate-50/70">
                  <td className="px-3 py-3 font-medium text-slate-900">{equipo.nombre}</td>
                  <td className="px-3 py-3 text-right">{formatearMoneda(equipo.costo_adquisicion)}</td>
                  <td className="px-3 py-3 text-right">{formatearMoneda(equipo.valor_residual)}</td>
                  <td className="px-3 py-3 text-right">{equipo.vida_util_meses} meses</td>
                  <td className="px-3 py-3 text-right font-semibold text-slate-900">{formatearMoneda(equipo.depreciacion_mensual)}</td>
                  <td className="px-3 py-3 text-xs text-slate-600">
                    {equipo.asignaciones.length === 0
                      ? 'Sin asignación'
                      : equipo.asignaciones
                          .map((item) => `${item.examen_nombre}: ${formatearNumero(item.porcentaje_uso, 2)}%`)
                          .join(' · ')}
                  </td>
                  <td className="px-3 py-3 text-center">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ring-1 ${equipo.activo ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-slate-100 text-slate-500 ring-slate-200'}`}>
                      {equipo.activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  {puedeEditar && (
                    <td className="px-3 py-3">
                      <div className="flex justify-center gap-2">
                        <button type="button" onClick={() => handleEdit(equipo)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50">
                          <Pencil className="h-3.5 w-3.5" />
                          Editar
                        </button>
                        <button type="button" onClick={() => handleDelete(equipo)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100">
                          <Trash2 className="h-3.5 w-3.5" />
                          Eliminar
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
