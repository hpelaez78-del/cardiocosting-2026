import { Fragment, useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  Boxes,
  Building2,
  ChartNoAxesCombined,
  Globe,
  Microscope,
  RefreshCw,
  Stethoscope,
  TrendingUp,
  Users,
  Wrench,
} from 'lucide-react';
import api from '../api/axiosConfig';
import AyudaPantalla from '../components/AyudaPantalla';
import { useAuth } from '../context/AuthContext';
import { useSedeContext } from '../context/SedeContext';
import useConvenioSeleccionado from '../hooks/useConvenioSeleccionado';
import { formatearMoneda } from '../utils/formato';

export default function Dashboard() {
  const navigate = useNavigate();
  const { selectedSede } = useSedeContext();
  const { tienePermiso } = useAuth();
  const [data, setData] = useState(null);
  const [convenios, setConvenios] = useState([]);
  const [insumosDetalle, setInsumosDetalle] = useState([]);
  const [equipos, setEquipos] = useState([]);
  const [resumenGlobal, setResumenGlobal] = useState(null);
  const [selectedConvenioId, setSelectedConvenioId] = useConvenioSeleccionado();
  const [expandedExamenes, setExpandedExamenes] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const cargarDatosBD = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const referenciasRes = await api.get('/referencias');
      const referencias = referenciasRes?.data || {};
      const sedes = Array.isArray(referencias.sedes) ? referencias.sedes : [];
      const roles = Array.isArray(referencias.rolesPersonal) ? referencias.rolesPersonal : [];
      const conveniosList = Array.isArray(referencias.convenios) ? referencias.convenios : [];
      const catalogoExamenes = Array.isArray(referencias.examenes)
        ? referencias.examenes.length
        : 0;

      setConvenios(conveniosList);

      let insumos = [];
      let equiposLista = [];
      let globales = null;

      if (tienePermiso('insumos.ver')) {
        try {
          const insumosRes = await api.get('/insumos');
          insumos = Array.isArray(insumosRes?.data) ? insumosRes.data : [];
        } catch (insumosError) {
          console.error('No se pudieron cargar los insumos del dashboard:', insumosError);
        }
      }

      if (tienePermiso('equipos.ver')) {
        try {
          const equiposRes = await api.get('/equipos');
          equiposLista = Array.isArray(equiposRes?.data) ? equiposRes.data : [];
        } catch (equiposError) {
          console.error('No se pudieron cargar los equipos del dashboard:', equiposError);
        }
      }

      if (tienePermiso('globales.ver')) {
        try {
          const globalesRes = await api.get('/costos-globales');
          globales = globalesRes?.data || null;
        } catch (globalesError) {
          console.error('No se pudieron cargar los costos globales del dashboard:', globalesError);
        }
      }

      setInsumosDetalle(insumos);
      setEquipos(equiposLista);
      setResumenGlobal(globales);

      const generalConvenioId = conveniosList.find(
        (item) => String(item.nombre_eps || '').trim().toLowerCase() === 'general'
      )?.id;

      let convenioActivo = selectedConvenioId;

      if (!convenioActivo || !conveniosList.some((item) => String(item.id) === String(convenioActivo))) {
        convenioActivo = generalConvenioId ?? conveniosList[0]?.id ?? '';
        const textoConvenio = convenioActivo === '' ? '' : String(convenioActivo);

        if (textoConvenio !== String(selectedConvenioId)) {
          setSelectedConvenioId(textoConvenio);
        }
      }

      const sedeActual = sedes.find((s) => s.id === selectedSede)
        || sedes[0]
        || null;

      let examenes = [];
      let costosMinuto = {};

      if (tienePermiso('evaluador.ver') && sedeActual) {
        const query = convenioActivo ? `?convenioId=${encodeURIComponent(convenioActivo)}` : '';
        const evaluacionRes = await api.get(`/evaluador/sede/${sedeActual.id}${query}`);
        examenes = Array.isArray(evaluacionRes?.data?.evaluacion) ? evaluacionRes.data.evaluacion : [];
        costosMinuto = evaluacionRes?.data?.costosMinuto || {};
      }

      setData({
        sedes,
        roles,
        examenes,
        sedeActual,
        costosMinuto,
        catalogoExamenes,
      });
    } catch (err) {
      const apiError = err?.response?.data?.error || err?.message || 'Error de conexión';
      setError(apiError);
      setData({
        sedes: [],
        roles: [],
        examenes: [],
        sedeActual: null,
        costosMinuto: {},
        catalogoExamenes: 0,
      });
    } finally {
      setLoading(false);
    }
  }, [selectedSede, selectedConvenioId, setSelectedConvenioId, tienePermiso]);

  useEffect(() => {
    cargarDatosBD();
  }, [cargarDatosBD]);

  const toggleExamen = (id) => {
    setExpandedExamenes((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  if (loading) {
    return (
      <div className="flex min-h-[480px] items-center justify-center rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col items-center gap-3 text-slate-600">
          <RefreshCw className="h-8 w-8 animate-spin text-cyan-600" />
          <p className="text-sm font-medium">Cargando módulos desde PostgreSQL...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-[360px] items-center justify-center rounded-2xl border border-rose-200 bg-white p-6 shadow-sm">
        <div className="max-w-md text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-rose-100 text-rose-600">
            <AlertCircle className="h-7 w-7" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">Error al conectar con el servidor</h2>
          <p className="mt-2 text-sm text-slate-600">No fue posible cargar la información financiera en este momento.</p>
          <button
            onClick={cargarDatosBD}
            className="mt-5 inline-flex items-center justify-center rounded-xl bg-lime-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-600"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  const roles = Array.isArray(data.roles) ? data.roles : [];
  const sedes = Array.isArray(data.sedes) ? data.sedes : [];
  const examenes = Array.isArray(data.examenes) ? data.examenes : [];
  const costosMinuto = data.costosMinuto || {};
  const catalogoExamenes = Number(data.catalogoExamenes) || 0;
  const sedeActual = data.sedeActual || sedes.find((s) => s.id === selectedSede) || sedes[0] || {
    nombre: 'Sin sede',
  };
  const puedeVerResumen = tienePermiso('evaluador.ver');

  const cfijoUnitActual = examenes.length > 0
    ? Number(examenes[0].costoFijoProrrateado) || 0
    : 0;

  const evaluadorRows = examenes.map((ex) => ({
    ...ex,
    utilidad: Number(ex.utilidad) || 0,
    volumen: Number(ex.vol_mes) || 0,
  }));

  const totalBalance = evaluadorRows.reduce(
    (sum, ex) => sum + ex.utilidad * ex.volumen,
    0
  );
  const totalVolumen = evaluadorRows.reduce((sum, ex) => sum + ex.volumen, 0);
  const countPerdida = evaluadorRows.filter((ex) => ex.utilidad < 0).length;
  const countGanancia = evaluadorRows.length - countPerdida;

  const kpiCards = [
    {
      label: 'Margen mensual estimado',
      value: formatearMoneda(totalBalance),
      tone: 'emerald',
      helper: `${countGanancia} procedimientos ganando`,
    },
    {
      label: 'Volumen total',
      value: totalVolumen.toLocaleString('es-CO', { maximumFractionDigits: 0 }),
      tone: 'slate',
      helper: 'pacientes / mes proyectado en la sede',
    },
    {
      label: 'Sede actual',
      value: sedeActual?.nombre || 'Sin sede',
      tone: 'cyan',
      helper: `${formatearMoneda(cfijoUnitActual)} costo fijo unitario`,
    },
    {
      label: 'Estado general',
      value: totalBalance >= 0 ? 'Rentable' : 'No rentable',
      tone: totalBalance >= 0 ? 'emerald' : 'rose',
      helper: `${countPerdida} en pérdida / ${countGanancia} en ganancia`,
    },
  ];

  const pasos = [
    { paso: 1, to: '/sedes', label: 'Sedes', icon: Building2, badge: `${sedes.length} sedes activas`, permiso: 'sedes.ver' },
    { paso: 2, to: '/personal', label: 'Personal', icon: Users, badge: `${roles.length} perfiles`, permiso: 'personal.ver' },
    { paso: 3, to: '/examenes', label: 'Exámenes', icon: Microscope, badge: `${catalogoExamenes} procedimientos`, permiso: 'examenes.ver' },
    { paso: 4, to: '/insumos', label: 'Insumos', icon: Boxes, badge: `${insumosDetalle.length} registros`, permiso: 'insumos.ver' },
    { paso: 5, to: '/equipos', label: 'Equipos', icon: Wrench, badge: `${equipos.length} equipos`, permiso: 'equipos.ver' },
    { paso: 6, to: '/globales', label: 'Costos globales', icon: Globe, badge: resumenGlobal ? 'Costos de la compañía' : 'Configura globales', permiso: 'globales.ver' },
    { paso: 7, to: '/convenios', label: 'Convenios', icon: Stethoscope, badge: 'Tarifas por EPS', permiso: 'convenios.ver' },
    { paso: 8, to: '/volumenes', label: 'Volúmenes', icon: BarChart3, badge: totalVolumen > 0 ? `${totalVolumen.toLocaleString('es-CO', { maximumFractionDigits: 0 })} pacientes/mes` : 'Configura volúmenes', permiso: 'volumenes.ver' },
    { paso: 9, to: '/reportes', label: 'Reportes y Analítica', icon: ChartNoAxesCombined, badge: `${countGanancia} en ganancia`, permiso: 'evaluador.ver' },
    { paso: 10, to: '/simulador', label: 'Simulador', icon: TrendingUp, badge: 'Qué pasaría si...', permiso: 'simulador.ver' },
  ];
  const pasosVisibles = pasos.filter((tab) => tienePermiso(tab.permiso));

  return (
    <div className="space-y-6">
      <AyudaPantalla titulo="¿Cómo leer este dashboard?">
        <p>
          Esta vista resume la rentabilidad de la sede y el convenio seleccionados. Es el punto de partida para saber si el modelo ya está listo para simular.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Sede:</strong> se elige en el selector superior y aplica a todo el dashboard.</li>
          <li><strong>Convenio activo:</strong> define la tarifa con la que se calculan los márgenes.</li>
          <li><strong>Margen mensual estimado:</strong> suma de (tarifa − costo real) × volumen de cada examen.</li>
          <li><strong>Matriz de rentabilidad:</strong> muestra mano de obra, insumos, depreciación, costo fijo, costo real, tarifa y margen por examen.</li>
          <li><strong>Estado general:</strong> indica si la sede está rentable o si hay procedimientos en pérdida.</li>
        </ul>
        <p>
          Ruta recomendada: 1 Sedes, 2 Personal, 3 Exámenes, 4 Insumos, 5 Equipos, 6 Costos globales, 7 Convenios, 8 Volúmenes, 9 Reportes y Analítica y 10 Simulador.
        </p>
      </AyudaPantalla>

      {puedeVerResumen ? (
        <>
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">Convenio activo</p>
          <h3 className="mt-1 text-lg font-bold text-slate-900">Tarifa aplicada al dashboard</h3>
        </div>
        <select
          value={selectedConvenioId}
          onChange={(event) => setSelectedConvenioId(event.target.value)}
          aria-label="Convenio activo"
          title="Convenio activo: define la tarifa con la que se calculan los márgenes del dashboard."
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800 shadow-sm"
        >
          {convenios.length === 0 && <option value="">Sin convenios</option>}
          {convenios.map((convenio) => (
            <option key={convenio.id} value={String(convenio.id)}>{convenio.nombre_eps}</option>
          ))}
        </select>
      </div>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
          >
            <div className="mb-3 flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">{item.label}</p>
              <span
                className={`inline-flex rounded-full px-2 py-1 text-[10px] font-semibold ${
                  item.tone === 'emerald'
                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                    : item.tone === 'rose'
                      ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                      : item.tone === 'cyan'
                        ? 'bg-cyan-50 text-cyan-700 ring-1 ring-cyan-200'
                        : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'
                }`}
              >
                {item.tone === 'emerald' ? 'OK' : item.tone === 'rose' ? 'ALERTA' : 'INFO'}
              </span>
            </div>

            <div className="space-y-1">
              <p className="text-2xl font-bold tracking-tight text-slate-900">{item.value}</p>
              <p className="text-xs text-slate-500">{item.helper}</p>
            </div>
          </div>
        ))}
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.45fr_0.8fr]">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">Rendimiento médico</p>
              <h3 className="mt-1 text-xl font-bold text-slate-900">Matriz de rentabilidad por examen</h3>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Ganando
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                  <th className="px-3 py-3">Examen</th>
                  <th className="px-3 py-3 text-right">MOD</th>
                  <th className="px-3 py-3 text-right">Insumos</th>
                  <th className="px-3 py-3 text-right">Dep.</th>
                  <th className="px-3 py-3 text-right">Fijo</th>
                  <th className="px-3 py-3 text-right">Costo real</th>
                  <th className="px-3 py-3 text-right">Tarifa</th>
                  <th className="px-3 py-3 text-right">Margen</th>
                  <th className="px-3 py-3 text-center">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {evaluadorRows.map((row) => {
                  const detalleInsumos = insumosDetalle.filter((item) => item.examen_id === row.id);

                  return (
                    <Fragment key={row.id}>
                      <tr className="hover:bg-slate-50/80">
                        <td className="px-3 py-3 font-semibold text-slate-900">
                          <div className="flex items-center gap-2">
                            <span>{row.nombre}</span>
                            {detalleInsumos.length > 0 && (
                              <button
                                type="button"
                                onClick={() => toggleExamen(row.id)}
                                className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-600 transition hover:border-slate-300 hover:bg-slate-200"
                              >
                                {expandedExamenes[row.id] ? 'Ocultar' : 'Insumos'}
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right text-slate-600">{formatearMoneda(row.costoPersonal)}</td>
                        <td className="px-3 py-3 text-right text-slate-600">{formatearMoneda(row.costoInsumos)}</td>
                        <td className="px-3 py-3 text-right text-slate-600">{formatearMoneda(row.cips)}</td>
                        <td className="px-3 py-3 text-right text-slate-600">{formatearMoneda(row.costoFijoProrrateado)}</td>
                        <td className="px-3 py-3 text-right font-semibold text-slate-900">{formatearMoneda(row.costoTotal)}</td>
                        <td className="px-3 py-3 text-right font-semibold text-cyan-700">{formatearMoneda(row.tarifaConvenio)}</td>
                        <td className={`px-3 py-3 text-right font-bold ${row.utilidad >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                          {formatearMoneda(row.utilidad)}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${
                              row.utilidad >= 0
                                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                                : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                            }`}
                          >
                            {row.utilidad >= 0 ? 'GANANDO' : 'PERDIENDO'}
                          </span>
                        </td>
                      </tr>

                      {detalleInsumos.length > 0 && expandedExamenes[row.id] && (
                        <tr className="bg-slate-50/70">
                          <td colSpan={9} className="px-3 py-3">
                            <div className="rounded-xl border border-slate-200 bg-white p-3">
                              <div className="mb-2 flex items-center justify-between">
                                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">Detalle de insumos</p>
                                <span className="text-xs font-medium text-slate-600">Subtotal: {formatearMoneda(detalleInsumos.reduce((sum, item) => sum + Number(item.cantidad || 0) * Number(item.valor_unitario || 0), 0))}</span>
                              </div>
                              <div className="space-y-1 text-xs text-slate-600">
                                {detalleInsumos.map((item) => (
                                  <div key={item.id} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-2 py-1.5">
                                    <span>{item.nombre_insumo}</span>
                                    <span className="font-medium text-slate-700">
                                      {Number(item.cantidad || 0)} × {formatearMoneda(item.valor_unitario || 0)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">Resumen</p>
            <h3 className="mt-1 text-xl font-bold text-slate-900">Estructura operativa</h3>

            <div className="mt-5 space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Costo fijo unitario</p>
                <p className="mt-1 text-xl font-bold text-slate-900">{formatearMoneda(cfijoUnitActual)}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Costo minuto médico</p>
                <p className="mt-1 text-xl font-bold text-slate-900">{formatearMoneda(costosMinuto.medico)}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Costo minuto asistencial</p>
                <p className="mt-1 text-xl font-bold text-slate-900">{formatearMoneda(costosMinuto.asistencial)}</p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">Indicadores</p>
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700 ring-1 ring-emerald-200">
                <span>Ganando</span>
                <strong>{countGanancia}</strong>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 ring-1 ring-rose-200">
                <span>Perdiendo</span>
                <strong>{countPerdida}</strong>
              </div>
            </div>
          </div>
        </div>
      </section>
        </>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600 shadow-sm">
          Tu rol no tiene acceso al resumen financiero (Reportes y Analítica). Puedes usar los módulos habilitados desde la ruta de trabajo.
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">Ruta de trabajo</p>
          <h3 className="mt-1 text-xl font-bold text-slate-900">Paso a paso antes de simular</h3>
          <p className="mt-2 max-w-3xl text-sm text-slate-500">
            Completa los pasos 1 a 8 para cargar los datos del modelo, revisa el margen en Reportes y Analítica (9) y prueba escenarios en el Simulador (10).
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {pasosVisibles.map((tab) => {
            const Icon = tab.icon;

            return (
              <button
                key={tab.to}
                type="button"
                onClick={() => navigate(tab.to)}
                title={`Ir al paso ${tab.paso}: ${tab.label}`}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left transition hover:border-lime-300 hover:bg-lime-50"
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-lime-100 text-sm font-bold text-lime-800">
                    {tab.paso}
                  </span>
                  <Icon className="h-4 w-4 text-sky-600" />
                </div>
                <p className="text-base font-bold text-slate-900">{tab.label}</p>
                <p className="mt-1 text-xs text-slate-500">{tab.badge}</p>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
