import { formatearMoneda } from '../../utils/formato';

export default function DetalleAdicionalesSede({
  sede,
  principales,
  nombreRubro,
}) {
  const costos = Array.isArray(sede.costos_adicionales) ? sede.costos_adicionales : [];
  const totalAdicional = costos.reduce((suma, costo) => suma + (Number(costo.valor_mensual) || 0), 0);
  const porPrincipal = Object.fromEntries(principales.map((id) => [id, 0]));
  let enPrincipales = 0;

  for (const costo of costos) {
    const valor = Number(costo.valor_mensual) || 0;
    if (principales.includes(costo.rubro_id)) {
      porPrincipal[costo.rubro_id] += valor;
      enPrincipales += valor;
    }
  }

  const enOtros = totalAdicional - enPrincipales;

  return (
    <div className="px-5 py-4 pl-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-slate-700">Detalle de costos adicionales · {sede.nombre}</p>
          <p className="mt-1 text-[11px] text-slate-400">
            Los conceptos con el rubro de una columna principal ya están sumados en esa columna.
          </p>
        </div>
        <div className="text-right text-[11px] leading-5 text-slate-500">
          <div>Total adicional <strong className="text-sm text-slate-800">{formatearMoneda(totalAdicional)}</strong></div>
          {principales
            .filter((id) => porPrincipal[id] > 0)
            .map((id) => (
              <div key={id}>
                En {nombreRubro(id, id)}: <strong className="text-slate-700">{formatearMoneda(porPrincipal[id])}</strong>
              </div>
            ))}
          <div>
            En Adicionales (otros rubros): <strong className="text-slate-700">{formatearMoneda(enOtros)}</strong>
          </div>
        </div>
      </div>

      <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full text-left text-xs text-slate-600">
          <thead className="bg-slate-50 text-[10px] uppercase tracking-[0.12em] text-slate-500">
            <tr>
              <th className="px-3 py-2">Concepto</th>
              <th className="px-3 py-2">Rubro</th>
              <th className="px-3 py-2 text-right">Valor mensual</th>
              <th className="px-3 py-2">Dónde se refleja</th>
            </tr>
          </thead>
          <tbody>
            {costos.map((costo) => {
              const esPrincipal = principales.includes(costo.rubro_id);
              const nombreRubroCosto = nombreRubro(
                costo.rubro_id,
                costo.rubro_nombre || costo.rubro_id
              );

              return (
                <tr key={costo.id} className="border-t border-slate-100">
                  <td className="px-3 py-2 text-slate-800">{costo.nombre}</td>
                  <td className="px-3 py-2">{nombreRubroCosto}</td>
                  <td className="px-3 py-2 text-right">{formatearMoneda(costo.valor_mensual)}</td>
                  <td className="px-3 py-2">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[9px] font-semibold ${
                        esPrincipal
                          ? 'bg-sky-50 text-sky-700 ring-1 ring-sky-200'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {esPrincipal ? nombreRubroCosto : 'Adicionales'}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
