import { useState } from 'react';
import { Building2, ChartNoAxesCombined, Globe, Microscope } from 'lucide-react';
import AyudaPantalla from '../components/AyudaPantalla';
import ReporteGlobal from '../components/reportes/ReporteGlobal';
import { useAuth } from '../context/AuthContext';
import EvaluadorSede from './EvaluadorSede';

export default function Reportes() {
  const { tienePermiso } = useAuth();
  const puedeVerGlobal = tienePermiso('globales.ver');
  const [tabActiva, setTabActiva] = useState(puedeVerGlobal ? 'global' : 'sede');

  const tabs = [
    puedeVerGlobal && { id: 'global', label: 'Global', icon: Globe },
    { id: 'sede', label: 'Sede', icon: Building2 },
    { id: 'examen', label: 'Examen', icon: Microscope },
    { id: 'analitica', label: 'Analítica', icon: ChartNoAxesCombined },
  ].filter(Boolean);

  const tab = tabs.some((item) => item.id === tabActiva) ? tabActiva : tabs[0]?.id;

  return (
    <div className="max-w-7xl">
      <div className="mb-4">
        <p className="text-sm uppercase tracking-[0.2em] text-sky-700">Análisis</p>
        <h1 className="text-3xl font-bold text-slate-900">Reportes y Analítica</h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-600">
          Un solo módulo para revisar los costos globales, los costos por sede, el detalle por examen y la
          analítica de rentabilidad.
        </p>
      </div>

      <AyudaPantalla titulo="Ayuda · Paso 9: Reportes y Analítica">
        <p>
          Este módulo integra la lectura financiera en cuatro niveles. Puedes cambiar de nivel con las pestañas
          superiores sin salir de la misma pantalla.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Global:</strong> nómina administrativa de cargos compartidos, otros costos globales y su distribución por sede.</li>
          <li><strong>Sede:</strong> ingresos, costos, utilidad, margen y detalle de costos fijos de la sede.</li>
          <li><strong>Examen:</strong> costo, tarifa, utilidad y desglose de cada examen de la sede.</li>
          <li><strong>Analítica:</strong> composición del costo, volumen y margen por examen.</li>
          <li>Los exportables CSV están disponibles en las tablas de exámenes y de distribución global.</li>
        </ul>
      </AyudaPantalla>

      <div
        role="tablist"
        aria-label="Niveles del reporte"
        className="mb-5 flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm"
      >
        {tabs.map((item) => {
          const Icono = item.icon;
          const activa = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={activa}
              onClick={() => setTabActiva(item.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                activa
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icono className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      <div role="tabpanel">
        {tab === 'global' && <ReporteGlobal />}
        {tab === 'sede' && <EvaluadorSede embebido vista="sede" />}
        {tab === 'examen' && <EvaluadorSede embebido vista="examen" />}
        {tab === 'analitica' && <EvaluadorSede embebido vista="analitica" />}
      </div>
    </div>
  );
}
