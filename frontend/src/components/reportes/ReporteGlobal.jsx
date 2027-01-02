import { useEffect, useState } from 'react';
import { Download, Settings } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../../api/axiosConfig';
import { exportarCsv, nombreArchivoReporte } from '../../utils/exportar';
import { formatearMoneda, formatearNumero } from '../../utils/formato';

const Tarjeta = ({ titulo, valor, ayuda }) => (
  <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm" title={ayuda}>
    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">{titulo}</p>
    <p className="mt-2 text-xl font-bold text-slate-900">{valor}</p>
    {ayuda && <p className="mt-1 text-[10px] leading-4 text-slate-500">{ayuda}</p>}
  </div>
);

export default function ReporteGlobal() {
  const [datos, setDatos] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let activo = true;

    api.get('/costos-globales')
      .then((res) => {
        if (activo) {
          setDatos(res?.data || null);
          setError('');
        }
      })
      .catch((err) => {
        if (activo) {
          setError(err?.response?.data?.error || 'No se pudo cargar el reporte global.');
        }
      })
      .finally(() => {
        if (activo) setLoading(false);
      });

    return () => {
      activo = false;
    };
  }, []);

  if (loading) {
    return <p className="text-slate-600">Cargando reporte global...</p>;
  }

  if (error) {
    return <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>;
  }

  const costos = Array.isArray(datos?.costos) ? datos.costos : [];
  const distribucion = Array.isArray(datos?.distribucion) ? datos.distribucion : [];
  const volumenTotal = distribucion.reduce((suma, sede) => suma + (Number(sede.volumen) || 0), 0);
  const totalGlobal = Number(datos?.totalGlobal) || 0;
  const costoPorPaciente = volumenTotal > 0 ? totalGlobal / volumenTotal : null;

  const porRubro = new Map();
  if ((Number(datos?.totalNominaAdministrativaGlobal) || 0) > 0) {
    porRubro.set('Nómina administrativa global', Number(datos.totalNominaAdministrativaGlobal));
  }
  for (const costo of costos.filter((item) => item.activo)) {
    const rubro = costo.rubro_nombre || costo.rubro_id || 'Otros';
    porRubro.set(rubro, (porRubro.get(rubro) || 0) + (Number(costo.valor_mensual) || 0));
  }
  const composicion = Array.from(porRubro.entries())
    .filter(([, valor]) => valor > 0)
    .sort((a, b) => b[1] - a[1]);
  const maxComposicion = Math.max(...composicion.map(([, valor]) => valor), 0);

  const exportarDistribucion = () => {
    exportarCsv(
      nombreArchivoReporte('distribucion-global', 'sede'),
      distribucion.map((sede) => ({
        Sede: sede.nombre,
        Volumen: Number(sede.volumen) || 0,
        'Nomina administrativa distribuida': Number(sede.nominaAdministrativaGlobal) || 0,
        'Otros costos globales': Number(sede.costosGlobales) || 0,
        'Total costos globales': Number(sede.totalGlobal) || 0,
      }))
    );
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-800">Costos globales de Siglo XXI</p>
          <p className="mt-1 text-xs text-slate-500">
            Nómina administrativa de cargos compartidos y demás costos de la compañía, distribuidos por volumen
            entre las sedes. Los cargos administrativos exclusivos de una sede se reportan en la pestaña Sede.
          </p>
        </div>
        <Link
          to="/globales"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Settings className="h-4 w-4" />
          Configurar costos globales
        </Link>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Tarjeta
          titulo="Nómina administrativa distribuida"
          valor={formatearMoneda(datos?.totalNominaAdministrativaGlobal)}
          ayuda="Cargos administrativos compartidos entre varias sedes."
        />
        <Tarjeta
          titulo="Otros costos globales"
          valor={formatearMoneda(datos?.totalCostosGlobales)}
          ayuda="Pólizas, licencias y servicios corporativos activos."
        />
        <Tarjeta
          titulo="Total costos globales"
          valor={formatearMoneda(totalGlobal)}
          ayuda="Suma de nómina administrativa global y otros costos globales."
        />
        <Tarjeta
          titulo="Costo global por paciente"
          valor={costoPorPaciente === null ? '—' : formatearMoneda(costoPorPaciente)}
          ayuda="Total de costos globales dividido por el volumen mensual total."
        />
      </div>

      <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
        <p className="font-semibold text-slate-800">Conciliación de la nómina administrativa</p>
        <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
          <span>Total modelo: <strong>{formatearMoneda(datos?.totalNominaAdministrativa)}</strong></span>
          <span>Compartida (distribuida): <strong>{formatearMoneda(datos?.totalNominaAdministrativaGlobal)}</strong></span>
          <span>Asignada a una sede: <strong>{formatearMoneda(datos?.totalNominaAdministrativaAsignada)}</strong></span>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Composición de costos globales</p>
          {composicion.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">No hay costos globales activos.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {composicion.map(([rubro, valor]) => (
                <div key={rubro}>
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-medium text-slate-700">{rubro}</span>
                    <span className="text-slate-600">{formatearMoneda(valor)}</span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-teal-500"
                      style={{ width: `${maxComposicion > 0 ? (valor / maxComposicion) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Participación por sede</p>
          {distribucion.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">No hay sedes configuradas.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {distribucion
                .slice()
                .sort((a, b) => (Number(b.totalGlobal) || 0) - (Number(a.totalGlobal) || 0))
                .map((sede) => {
                  const participacion = totalGlobal > 0
                    ? ((Number(sede.totalGlobal) || 0) / totalGlobal) * 100
                    : 0;
                  return (
                    <div key={sede.id}>
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="font-medium text-slate-700">{sede.nombre}</span>
                        <span className="text-slate-600">
                          {formatearMoneda(sede.totalGlobal)} · {formatearNumero(participacion, 1)} %
                        </span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-sky-500"
                          style={{ width: `${Math.min(100, participacion)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-slate-800">Distribución por sede</p>
            <p className="mt-1 text-xs text-slate-500">Volumen y valor asignado a cada sede.</p>
          </div>
          <button
            type="button"
            onClick={exportarDistribucion}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            Exportar CSV
          </button>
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
            {distribucion.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-8 text-center text-sm text-slate-500">
                  No hay distribución global.
                </td>
              </tr>
            ) : (
              distribucion.map((sede) => (
                <tr key={sede.id} className="border-t border-slate-100">
                  <td className="px-3 py-3 font-medium text-slate-800">{sede.nombre}</td>
                  <td className="px-3 py-3 text-right">{formatearNumero(sede.volumen)}</td>
                  <td className="px-3 py-3 text-right">{formatearMoneda(sede.nominaAdministrativaGlobal)}</td>
                  <td className="px-3 py-3 text-right">{formatearMoneda(sede.costosGlobales)}</td>
                  <td className="px-3 py-3 text-right font-semibold text-slate-900">{formatearMoneda(sede.totalGlobal)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
