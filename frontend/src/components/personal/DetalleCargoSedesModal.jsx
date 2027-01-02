import { formatearMoneda, formatearNumero } from '../../utils/formato';

const ETIQUETAS_METODO = {
  minutos: 'Costo por minutos',
  fijo_examen: 'Costo fijo por examen',
  nomina_sede: 'Nómina administrativa',
  nomina_distribuida: 'Nómina administrativa',
};

const porcentaje = (valor) => `${formatearNumero((Number(valor) || 0) * 100, 2)} %`;

export default function DetalleCargoSedesModal({ rol, detalle, loading, error, onClose }) {
  if (!rol) return null;

  const datos = detalle || null;
  const sedes = datos?.sedes || [];
  const esHonorario = datos?.rol?.metodoCosto === 'fijo_examen';
  const esDirecto = datos?.rol?.metodoCosto === 'minutos';
  const esCostoExamen = datos?.tipoValor === 'costo_examen';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="detalle-cargo-sedes-titulo"
        className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-700">Personal</p>
            <h2 id="detalle-cargo-sedes-titulo" className="mt-1 text-xl font-bold text-slate-900">
              Distribución por sede · {rol.cargo || rol.nombre}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Cuánto representa este cargo en cada sede, en porcentaje y valor. En administrativos, el alcance de sedes define si el costo es exclusivo de una sede o compartido.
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

        {loading && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5 text-sm text-slate-600">
            Cargando distribución por sede...
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>
        )}

        {!loading && datos && (
          <>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-slate-400">
                  {esHonorario ? 'Salario mensual (no usado)' : 'Salario mensual'}
                </p>
                <p className="mt-1 text-lg font-bold text-slate-900">
                  {esHonorario ? '—' : formatearMoneda(datos.rol.salarioMensual)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-slate-400">
                  {esHonorario ? 'Honorarios por exámenes' : esDirecto ? 'Costo directo + indirecto' : esCostoExamen ? 'Total por exámenes' : 'Total distribuido'}
                </p>
                <p className="mt-1 text-lg font-bold text-slate-900">{formatearMoneda(datos.total)}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-slate-400">Método</p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {ETIQUETAS_METODO[datos.rol.metodoCosto] || datos.rol.metodoCosto}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-slate-400">Categoría</p>
                <p className="mt-1 text-sm font-bold text-slate-900">{datos.rol.categoriaNombre}</p>
              </div>
            </div>

            {datos.nota && (
              <div className="mt-4 rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs leading-5 text-sky-800">
                {datos.nota}
              </div>
            )}

            <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 text-[10px] uppercase tracking-[0.1em] text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Sede</th>
                    <th className="px-3 py-2 text-right">Volumen mensual</th>
                    {esDirecto && <th className="px-3 py-2 text-right">Directo</th>}
                    {esDirecto && <th className="px-3 py-2 text-right">Indirecto</th>}
                    <th className="px-3 py-2 text-right">% del cargo</th>
                    <th className="px-3 py-2 text-right">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {sedes.map((sede) => (
                    <tr key={sede.id} className="border-t border-slate-100">
                      <td className="px-3 py-2 font-medium text-slate-800">{sede.nombre}</td>
                      <td className="px-3 py-2 text-right">{formatearNumero(sede.volumen)}</td>
                      {esDirecto && <td className="px-3 py-2 text-right">{formatearMoneda(sede.directo)}</td>}
                      {esDirecto && <td className="px-3 py-2 text-right">{formatearMoneda(sede.indirecto)}</td>}
                      <td className="px-3 py-2 text-right">{porcentaje(sede.porcentaje)}</td>
                      <td className="px-3 py-2 text-right font-semibold text-slate-800">{formatearMoneda(sede.valor)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-slate-200 bg-slate-50 font-semibold text-slate-800">
                  <tr>
                    <td className="px-3 py-2">Total</td>
                    <td className="px-3 py-2 text-right">{formatearNumero(sedes.reduce((suma, sede) => suma + sede.volumen, 0))}</td>
                    {esDirecto && (
                      <td className="px-3 py-2 text-right">
                        {formatearMoneda(sedes.reduce((suma, sede) => suma + (Number(sede.directo) || 0), 0))}
                      </td>
                    )}
                    {esDirecto && (
                      <td className="px-3 py-2 text-right">
                        {formatearMoneda(sedes.reduce((suma, sede) => suma + (Number(sede.indirecto) || 0), 0))}
                      </td>
                    )}
                    <td className="px-3 py-2 text-right">{datos.total > 0 ? '100,00 %' : '0,00 %'}</td>
                    <td className="px-3 py-2 text-right">{formatearMoneda(datos.total)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {esHonorario && (
              <p className="mt-3 text-[11px] leading-5 text-slate-500">
                Para cargos por honorarios, el salario mensual no se usa; el valor por sede corresponde a los honorarios fijos por examen
                multiplicados por el volumen de cada sede.
              </p>
            )}

            {!esHonorario && esDirecto && (
              <p className="mt-3 text-[11px] leading-5 text-slate-500">
                El costo directo se calcula con los minutos en exámenes y el volumen de cada sede. El costo indirecto es la diferencia
                entre el costo mensual del cargo y el costo directo; se reparte entre sus sedes por participación directa (o por volumen
                si no tiene minutos).
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
