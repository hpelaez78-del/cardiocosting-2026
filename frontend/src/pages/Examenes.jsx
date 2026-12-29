import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import api from '../api/axiosConfig';
import { ROLES } from '../auth/roles';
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
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const { puede } = useAuth();
  const esAdministrador = puede(ROLES.ADMINISTRADOR);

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

  useEffect(() => {
    cargarExamenes();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setForm(examenVacio());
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

      if (editingId) {
        await api.put(`/examenes/${encodeURIComponent(editingId)}`, payload);
      } else {
        await api.post('/examenes', { ...payload, id: form.id });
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
        <p className="text-sm uppercase tracking-[0.2em] text-teal-600">Catálogo</p>
        <h1 className="text-3xl font-bold text-slate-900">Exámenes y parámetros de costo</h1>
      </div>

      {error && <div className="mb-4 rounded border border-rose-900 bg-rose-950/40 p-3 text-sm text-rose-200">{error}</div>}

      <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
        La tarifa SOAT es el valor de referencia y no sobrescribe las tarifas de los convenios. El volumen global se usa como mix para repartir el volumen de las sedes que aún no tienen volúmenes explícitos por examen.
      </div>

      {!esAdministrador && (
        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
          Tu rol solo permite consultar los parámetros de los exámenes.
        </div>
      )}

      {esAdministrador && (
        <form onSubmit={handleSubmit} className="mb-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-4">
          <input value={form.id} disabled={Boolean(editingId)} onChange={(event) => cambiarCampo('id', event.target.value)} placeholder="ID" aria-label="ID del examen" className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 disabled:cursor-not-allowed disabled:opacity-60" required />
          <input value={form.codigo_cups} onChange={(event) => cambiarCampo('codigo_cups', event.target.value)} placeholder="Código CUPS" aria-label="Código CUPS" className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <input value={form.nombre} onChange={(event) => cambiarCampo('nombre', event.target.value)} placeholder="Nombre del examen" aria-label="Nombre del examen" className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800 md:col-span-2" required />
          <input type="number" min="0" step="0.01" value={form.minutos_medico} onChange={(event) => cambiarCampo('minutos_medico', event.target.value)} placeholder="Minutos médicos" aria-label="Minutos médicos" className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <input type="number" min="0" step="0.01" value={form.minutos_asistencial} onChange={(event) => cambiarCampo('minutos_asistencial', event.target.value)} placeholder="Minutos asistenciales" aria-label="Minutos asistenciales" className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <input type="number" min="0" step="0.01" value={form.costo_insumos_directos} onChange={(event) => cambiarCampo('costo_insumos_directos', event.target.value)} placeholder="Insumos directos" aria-label="Costo de insumos directos" className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <input type="number" min="0" step="0.01" value={form.costo_depreciacion_equipos} onChange={(event) => cambiarCampo('costo_depreciacion_equipos', event.target.value)} placeholder="Depreciación equipos" aria-label="Depreciación de equipos" className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <input type="number" min="0" step="0.01" value={form.tarifa_soat_referencia} onChange={(event) => cambiarCampo('tarifa_soat_referencia', event.target.value)} placeholder="Tarifa SOAT referencia" aria-label="Tarifa SOAT de referencia" className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <input type="number" min="0" step="1" value={form.volumen_mes_proyectado} onChange={(event) => cambiarCampo('volumen_mes_proyectado', event.target.value)} placeholder="Volumen global" aria-label="Volumen mensual global" className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800" />
          <div className="flex gap-2 md:col-span-2">
            <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded bg-teal-600 px-4 py-2 font-medium text-white disabled:opacity-60">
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
