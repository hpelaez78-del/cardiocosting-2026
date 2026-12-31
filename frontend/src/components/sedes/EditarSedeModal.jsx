import MonedaInput from '../MonedaInput';
import { formatearMoneda } from '../../utils/formato';

export default function EditarSedeModal({
  sede,
  form,
  onChange,
  onSubmit,
  onClose,
  saving,
  error,
  idVisible,
}) {
  if (!sede || !form) return null;

  const nominaDistribuida = Number(sede.nomina_admin_distribuida) || 0;
  const nominaAsignada = Number(sede.nomina_admin_asignada) || 0;
  const nominaTotal = Number(sede.nomina_admin_personal) || 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="editar-sede-titulo"
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-700">Costos base</p>
            <h2 id="editar-sede-titulo" className="mt-1 text-xl font-bold text-slate-900">
              Editar sede · {sede.nombre}
            </h2>
            <p className="mt-1 text-xs text-slate-500">ID: {idVisible || sede.id}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
            Cerrar
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>
        )}

        <form onSubmit={onSubmit} className="mt-5 grid gap-4">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-500">Nombre</span>
            <input
              value={form.nombre}
              onChange={(event) => onChange('nombre', event.target.value)}
              aria-label="Nombre de la sede"
              className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800"
              required
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-slate-500">Arrendamiento base</span>
              <MonedaInput
                value={form.arriendo}
                onChange={(valor) => onChange('arriendo', valor)}
                aria-label="Arrendamiento mensual base"
                title="Valor mensual base del alquiler."
                className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-slate-500">Servicios públicos base</span>
              <MonedaInput
                value={form.servicios}
                onChange={(valor) => onChange('servicios', valor)}
                aria-label="Servicios públicos mensuales base"
                title="Servicios públicos base de la sede."
                className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-slate-500">Mantenimiento base</span>
              <MonedaInput
                value={form.mtto}
                onChange={(valor) => onChange('mtto', valor)}
                aria-label="Mantenimiento mensual base"
                title="Mantenimiento, reparaciones y otros costos fijos base."
                className="rounded border border-slate-200 bg-slate-50 p-2 text-slate-800"
              />
            </label>
          </div>

          <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs leading-5 text-sky-800">
            <p className="font-semibold">Nómina administrativa distribuida por volumen</p>
            <p className="mt-1">
              Distribuida: <strong>{formatearMoneda(nominaDistribuida)}</strong>
              {nominaAsignada > 0 && <> · Asignada a la sede: <strong>{formatearMoneda(nominaAsignada)}</strong></>}
              {' '}· Total: <strong>{formatearMoneda(nominaTotal)}</strong>
            </p>
            <p className="mt-1 text-[11px] text-sky-700">
              Se calcula con los salarios del personal Administrativo de Personal; la nómina admin base manual quedó en $0.
            </p>
          </div>

          <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-5 text-slate-500">
            Los costos adicionales y sus rubros se administran en la sección <strong>Costos adicionales por sede</strong>.
            La nómina administrativa se administra en <strong>Personal</strong>. El volumen se administra en <strong>Volúmenes</strong>.
          </p>

          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={onClose} className="rounded border border-slate-200 bg-white px-4 py-2 font-medium text-slate-700 hover:bg-slate-50">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="rounded bg-lime-600 px-4 py-2 font-medium text-white disabled:opacity-60">
              {saving ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
