import { formatearMoneda, formatearNumero } from '../../utils/formato';

const porcentaje = (valor) => `${formatearNumero((Number(valor) || 0) * 100, 2)} %`;

export default function DetalleNominaSedeModal({ sede, detalle, loading, error, onClose }) {
  if (!sede) return null;

  const datos = detalle || null;
  const rolesDistribuidos = datos?.rolesDistribuidos || [];
  const rolesAsignados = datos?.rolesAsignados || [];
  const adicionales = datos?.adicionales || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="detalle-nomina-titulo"
        className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-700">Nómina administrativa</p>
            <h2 id="detalle-nomina-titulo" className="mt-1 text-xl font-bold text-slate-900">
              Detalle de la nómina administrativa · {sede.nombre}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Cargos exclusivos de esta sede y cargos compartidos con otras sedes. Los cargos compartidos se reparten por volumen entre sus sedes seleccionadas.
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
            Cargando detalle de la nómina...
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>
        )}

        {!loading && datos && (
          <>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-slate-400">Volumen de la sede</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{formatearNumero(datos.volumenSede)}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-slate-400">Volumen total</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{formatearNumero(datos.volumenTotal)}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-slate-400">Participación en pool compartido</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{porcentaje(datos.porcentajeDistribucion)}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-slate-400">Pool de cargos compartidos</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{formatearMoneda(datos.poolTotal)}</p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs leading-5 text-sky-800">
              Cada cargo administrativo se reparte entre sus propias sedes seleccionadas según su volumen. Por eso dos
              cargos compartidos pueden tener porcentajes distintos en esta sede. Los cargos con una sola sede se asignan
              100 % a esa sede.
            </div>

            {rolesDistribuidos.length > 0 && (
              <div className="mt-5">
                <h3 className="text-sm font-bold text-slate-800">Cargos administrativos compartidos entre sedes</h3>
                <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200">
                  <table className="min-w-full text-left text-xs text-slate-600">
                    <thead className="bg-slate-50 text-[10px] uppercase tracking-[0.1em] text-slate-500">
                      <tr>
                        <th className="px-3 py-2">Cargo</th>
                        <th className="px-3 py-2 text-right">Costo mensual</th>
                        <th className="px-3 py-2 text-right">% del pool</th>
                        <th className="px-3 py-2 text-right">% a la sede</th>
                        <th className="px-3 py-2 text-right">Valor cargado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rolesDistribuidos.map((rol) => (
                        <tr key={rol.id} className="border-t border-slate-100">
                          <td className="px-3 py-2 font-medium text-slate-800">{rol.cargo}</td>
                          <td className="px-3 py-2 text-right">
                            <div className="font-medium text-slate-800">{formatearMoneda(rol.costoMensual)}</div>
                            <div className="text-[10px] text-slate-400">
                              Base {formatearMoneda(rol.sueldoBase)} · Provisiones {formatearNumero(rol.provisionesPct, 2)}%
                            </div>
                          </td>
                          <td className="px-3 py-2 text-right">{porcentaje(rol.porcentajePool)}</td>
                          <td className="px-3 py-2 text-right">{porcentaje(rol.porcentajeDistribucion)}</td>
                          <td className="px-3 py-2 text-right font-semibold text-slate-800">{formatearMoneda(rol.valorAsignado)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="border-t border-slate-200 bg-slate-50 font-semibold text-slate-800">
                      <tr>
                        <td className="px-3 py-2">Total distribuido</td>
                        <td className="px-3 py-2 text-right">{formatearMoneda(datos.poolTotal)}</td>
                        <td className="px-3 py-2 text-right">100,00 %</td>
                        <td className="px-3 py-2 text-right">{porcentaje(datos.porcentajeDistribucion)}</td>
                        <td className="px-3 py-2 text-right">{formatearMoneda(datos.totalDistribuido)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}

            {rolesAsignados.length > 0 && (
              <div className="mt-5">
                <h3 className="text-sm font-bold text-slate-800">Cargos administrativos asignados directamente a la sede</h3>
                <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200">
                  <table className="min-w-full text-left text-xs text-slate-600">
                    <thead className="bg-slate-50 text-[10px] uppercase tracking-[0.1em] text-slate-500">
                      <tr>
                        <th className="px-3 py-2">Cargo</th>
                        <th className="px-3 py-2 text-right">Costo mensual</th>
                        <th className="px-3 py-2 text-right">Valor cargado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rolesAsignados.map((rol) => (
                        <tr key={rol.id} className="border-t border-slate-100">
                          <td className="px-3 py-2 font-medium text-slate-800">{rol.cargo}</td>
                          <td className="px-3 py-2 text-right">{formatearMoneda(rol.costoMensual)}</td>
                          <td className="px-3 py-2 text-right font-semibold text-slate-800">{formatearMoneda(rol.valorAsignado)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {adicionales.length > 0 && (
              <div className="mt-5">
                <h3 className="text-sm font-bold text-slate-800">Costos adicionales del rubro Nómina administrativa</h3>
                <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200">
                  <table className="min-w-full text-left text-xs text-slate-600">
                    <thead className="bg-slate-50 text-[10px] uppercase tracking-[0.1em] text-slate-500">
                      <tr>
                        <th className="px-3 py-2">Concepto</th>
                        <th className="px-3 py-2 text-right">Valor mensual</th>
                      </tr>
                    </thead>
                    <tbody>
                      {adicionales.map((item) => (
                        <tr key={item.id} className="border-t border-slate-100">
                          <td className="px-3 py-2">{item.nombre}</td>
                          <td className="px-3 py-2 text-right">{formatearMoneda(item.valorMensual)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="mt-5 grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Nómina de cargos compartidos</span>
                <strong className="text-slate-800">{formatearMoneda(datos.totalDistribuido)}</strong>
              </div>
              {datos.totalAsignado > 0 && (
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Nómina asignada directamente</span>
                  <strong className="text-slate-800">{formatearMoneda(datos.totalAsignado)}</strong>
                </div>
              )}
              {datos.baseAdmin > 0 && (
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Nómina base manual</span>
                  <strong className="text-slate-800">{formatearMoneda(datos.baseAdmin)}</strong>
                </div>
              )}
              {datos.totalAdicional > 0 && (
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Costos adicionales del rubro</span>
                  <strong className="text-slate-800">{formatearMoneda(datos.totalAdicional)}</strong>
                </div>
              )}
              <div className="mt-1 flex justify-between gap-4 border-t border-slate-200 pt-3 text-base font-bold text-slate-900">
                <span>Total nómina administrativa</span>
                <span>{formatearMoneda(datos.totalNomina)}</span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
