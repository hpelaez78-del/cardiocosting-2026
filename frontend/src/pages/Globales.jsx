import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import api from '../api/axiosConfig';
import AyudaPantalla from '../components/AyudaPantalla';
import MonedaInput from '../components/MonedaInput';
import { useAuth } from '../context/AuthContext';
import { formatearMoneda, formatearNumero } from '../utils/formato';

const costoVacio = () => ({
  nombre: '',
  rubro_id: '',
  valor_mensual: 0,
  activo: true,
  descripcion: '',
});

export default function Globales() {
  const [costos, setCostos] = useState([]);
  const [rubros, setRubros] = useState([]);
  const [resumen, setResumen] = useState(null);
  const [form, setForm] = useState(costoVacio);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const { tienePermiso } = useAuth();
  const puedeEditar = tienePermiso('globales.editar');

  const cargar = async () => {
    setLoading(true);
    try {
      const [costosRes, referenciasRes] = await Promise.all([
        api.get('/costos-globales'),
        api.get('/referencias'),
      ]);
      const datos = costosRes?.data || {};
      setCostos(Array.isArray(datos.costos) ? datos.costos : []);
      setResumen({
        totalNominaAdministrativaGlobal: datos.totalNominaAdministrativaGlobal || 0,
        totalCostosGlobales: datos.totalCostosGlobales || 0,
        totalGlobal: datos.totalGlobal || 0,
        distribucion: Array.isArray(datos.distribucion) ? datos.distribucion : [],
      });
      setRubros(
        Array.isArray(referenciasRes?.data?.rubrosCostos)
          ? referenciasRes.data.rubrosCostos
          : []
      );
      setError('');
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudieron cargar los costos globales.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  const cambiarCampo = (campo, valor) => {
    setForm((actual) => ({ ...actual, [campo]: valor }));
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(costoVacio());
  };

  const handleEdit = (costo) => {
    setEditingId(costo.id);
    setForm({
      nombre: costo.nombre || '',
      rubro_id: costo.rubro_id || '',
      valor_mensual: costo.valor_mensual ?? 0,
      activo: Boolean(costo.activo),
      descripcion: costo.descripcion || '',
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');

    try {
      const payload = {
        nombre: form.nombre,
        rubro_id: form.rubro_id,
        valor_mensual: Number(form.valor_mensual) || 0,
        activo: form.activo,
        descripcion: form.descripcion,
      };

      if (editingId) {
        await api.put(`/costos-globales/${editingId}`, payload);
      } else {
        await api.post('/costos-globales', payload);
      }

      resetForm();
      await cargar();
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo guardar el costo global.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (costo) => {
    if (!window.confirm(`¿Eliminar el costo global "${costo.nombre}"?`)) return;

    setError('');
    try {
      await api.delete(`/costos-globales/${costo.id}`);
      if (editingId === costo.id) resetForm();
      await cargar();
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo eliminar el costo global.');
    }
  };

  if (loading) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-slate-600">Cargando costos globales...</div>;
  }

  const totalGlobal = Number(resumen?.totalGlobal) || 0;

  return (
    <div className="max-w-7xl">
      <div className="mb-6">
        <p className="text-sm uppercase tracking-[0.2em] text-sky-700">Costos globales</p>
        <h1 className="text-3xl font-bold text-slate-900">Costos globales de Siglo XXI</h1>
      </div>

      <AyudaPantalla titulo="Ayuda · Paso 6: Costos globales">
        <p>
          Registra los costos que no pertenecen a una sede específica, como pólizas, licencias o servicios
          corporativos. Se distribuyen entre las sedes por volumen, junto con la nómina administrativa de los cargos compartidos.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Nómina administrativa distribuida:</strong> cargos administrativos compartidos entre varias sedes. Los cargos asignados a una sola sede se reportan en esa sede.</li>
          <li><strong>Costos globales:</strong> costos de la compañía que no se asignan a una sede.</li>
          <li><strong>Distribución:</strong> cada sede recibe una parte proporcional a su volumen.</li>
          <li>El resultado se incorpora al costo fijo de cada sede y luego al costo por examen.</li>
        </ul>
      </AyudaPantalla>

      {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Nómina administrativa distribuida</p>
          <p className="mt-4 text-2xl font-bold text-slate-900">{formatearMoneda(resumen?.totalNominaAdministrativaGlobal)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Otros costos globales</p>
          <p className="mt-4 text-2xl font-bold text-slate-900">{formatearMoneda(resumen?.totalCostosGlobales)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Total costos globales</p>
          <p className="mt-4 text-2xl font-bold text-slate-900">{formatearMoneda(totalGlobal)}</p>
        </div>
      </div>

      {!puedeEditar && (
        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
          Tu rol solo permite consultar los costos globales.
        </div>
      )}

      {puedeEditar && (
        <form onSubmit={handleSubmit} className="mb-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-4">
          <label className="flex flex-col gap-1 md:col-span-2">
            <span className="text-xs font-medium text-slate-500">Nombre del costo global</span>
            <input
              value={form.nombre}
              onChange={(event) => cambiarCampo('nombre', event.target.value)}
              aria-label="Nombre del costo global"
              placeholder="Ej. Póliza todo riesgo"
              className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800"
              required
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-500">Rubro</span>
            <select
              value={form.rubro_id}
              onChange={(event) => cambiarCampo('rubro_id', event.target.value)}
              aria-label="Rubro del costo global"
              className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800"
              required
            >
              <option value="">Selecciona un rubro...</option>
              {rubros.map((rubro) => (
                <option key={rubro.id} value={rubro.id}>{rubro.nombre}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-500">Valor mensual (COP)</span>
            <MonedaInput
              value={form.valor_mensual}
              onChange={(valor) => cambiarCampo('valor_mensual', valor)}
              aria-label="Valor mensual del costo global"
              className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800"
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
          <label className="flex flex-col gap-1 md:col-span-3">
            <span className="text-xs font-medium text-slate-500">Descripción (opcional)</span>
            <input
              value={form.descripcion}
              onChange={(event) => cambiarCampo('descripcion', event.target.value)}
              aria-label="Descripción del costo global"
              className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800"
            />
          </label>
          <div className="flex items-end">
            <button type="submit" disabled={saving} className="inline-flex w-full items-center justify-center gap-2 rounded bg-lime-600 px-4 py-2 font-medium text-white disabled:opacity-60">
              <Plus className="h-4 w-4" />
              {saving ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Crear costo global'}
            </button>
            {editingId && (
              <button type="button" onClick={resetForm} className="ml-2 rounded border border-slate-200 bg-white px-4 py-2 font-medium text-slate-700 hover:bg-slate-50">
                Cancelar
              </button>
            )}
          </div>
        </form>
      )}

      <div className="mb-6 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full text-left text-sm text-slate-700">
          <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
            <tr>
              <th className="px-3 py-3">Costo global</th>
              <th className="px-3 py-3">Rubro</th>
              <th className="px-3 py-3 text-right">Valor mensual</th>
              <th className="px-3 py-3 text-center">Estado</th>
              {puedeEditar && <th className="px-3 py-3 text-center">Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {costos.length === 0 ? (
              <tr>
                <td colSpan={puedeEditar ? 5 : 4} className="px-3 py-8 text-center text-sm text-slate-500">
                  No hay costos globales registrados.
                </td>
              </tr>
            ) : (
              costos.map((costo) => (
                <tr key={costo.id} className="border-t border-slate-200 hover:bg-slate-50/70">
                  <td className="px-3 py-3 font-medium text-slate-900">
                    {costo.nombre}
                    {costo.descripcion && <p className="mt-1 text-xs font-normal text-slate-500">{costo.descripcion}</p>}
                  </td>
                  <td className="px-3 py-3">{costo.rubro_nombre}</td>
                  <td className="px-3 py-3 text-right font-semibold text-slate-900">{formatearMoneda(costo.valor_mensual)}</td>
                  <td className="px-3 py-3 text-center">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ring-1 ${costo.activo ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-slate-100 text-slate-500 ring-slate-200'}`}>
                      {costo.activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  {puedeEditar && (
                    <td className="px-3 py-3">
                      <div className="flex justify-center gap-2">
                        <button type="button" onClick={() => handleEdit(costo)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50">
                          <Pencil className="h-3.5 w-3.5" />
                          Editar
                        </button>
                        <button type="button" onClick={() => handleDelete(costo)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100">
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

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-4 py-3">
          <p className="text-sm font-semibold text-slate-800">Distribución del costo global por sede</p>
          <p className="mt-1 text-xs text-slate-500">La nómina administrativa de cargos compartidos y los costos globales se reparten por volumen.</p>
        </div>
        <table className="min-w-full text-left text-sm text-slate-700">
          <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
            <tr>
              <th className="px-3 py-3">Sede</th>
              <th className="px-3 py-3 text-right">Volumen</th>
              <th className="px-3 py-3 text-right">Nómina admin. distribuida</th>
              <th className="px-3 py-3 text-right">Otros globales</th>
              <th className="px-3 py-3 text-right">Total costos globales</th>
            </tr>
          </thead>
          <tbody>
            {(resumen?.distribucion || []).map((sede) => (
              <tr key={sede.id} className="border-t border-slate-100">
                <td className="px-3 py-3 font-medium text-slate-800">{sede.nombre}</td>
                <td className="px-3 py-3 text-right">{formatearNumero(sede.volumen)}</td>
                <td className="px-3 py-3 text-right">{formatearMoneda(sede.nominaAdministrativaGlobal)}</td>
                <td className="px-3 py-3 text-right">{formatearMoneda(sede.costosGlobales)}</td>
                <td className="px-3 py-3 text-right font-semibold text-slate-900">{formatearMoneda(sede.totalGlobal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
