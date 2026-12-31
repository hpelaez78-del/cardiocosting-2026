import { useState } from 'react';
import api from '../../api/axiosConfig';

export default function AsignarSedesModal({ rol, sedes, onClose, onSaved }) {
  const [seleccionadas, setSeleccionadas] = useState(
    () => new Set((rol?.sedes || []).map((sede) => String(sede.id)))
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!rol) return null;

  const alternar = (sedeId) => {
    setSeleccionadas((actual) => {
      const copia = new Set(actual);
      if (copia.has(sedeId)) copia.delete(sedeId);
      else copia.add(sedeId);
      return copia;
    });
  };

  const guardar = async () => {
    setSaving(true);
    setError('');

    try {
      const res = await api.put(`/personal/${encodeURIComponent(rol.id)}/sedes`, {
        sedes: Array.from(seleccionadas),
      });
      onSaved(res?.data?.data?.sedes || []);
      onClose();
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudieron actualizar las sedes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="asignar-sedes-titulo"
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-700">Personal</p>
            <h2 id="asignar-sedes-titulo" className="mt-1 text-lg font-bold text-slate-900">
              Sedes de {rol.cargo || rol.nombre}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Selecciona las sedes donde participa este cargo.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Cerrar
          </button>
        </div>

        {error && <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}

        <div className="mt-4 space-y-2">
          {sedes.map((sede) => (
            <label
              key={sede.id}
              className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700"
            >
              <input
                type="checkbox"
                checked={seleccionadas.has(String(sede.id))}
                onChange={() => alternar(String(sede.id))}
              />
              {sede.nombre}
            </label>
          ))}
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={guardar}
            disabled={saving || seleccionadas.size === 0}
            className="rounded bg-lime-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
          >
            {saving ? 'Guardando...' : 'Guardar sedes'}
          </button>
        </div>
      </div>
    </div>
  );
}
