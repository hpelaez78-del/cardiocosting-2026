import { useMemo, useState } from 'react';
import AyudaPantalla from '../components/AyudaPantalla';
import ConfiguracionFormulas from '../components/configuracion/ConfiguracionFormulas';
import ConfiguracionUsuarios from '../components/configuracion/ConfiguracionUsuarios';
import ConfiguracionRoles from '../components/configuracion/ConfiguracionRoles';
import ConfiguracionParametros from '../components/configuracion/ConfiguracionParametros';
import ConfiguracionCategoriasPersonal from '../components/configuracion/ConfiguracionCategoriasPersonal';
import ConfiguracionRubrosCostos from '../components/configuracion/ConfiguracionRubrosCostos';
import { useAuth } from '../context/AuthContext';

const TABS = [
  {
    id: 'parametros',
    label: 'Parámetros de costos',
    permiso: 'parametros.ver',
    Componente: ConfiguracionParametros,
  },
  {
    id: 'categorias',
    label: 'Categorías de personal',
    permiso: 'catalogos.ver',
    Componente: ConfiguracionCategoriasPersonal,
  },
  {
    id: 'rubros',
    label: 'Rubros de costos',
    permiso: 'catalogos.ver',
    Componente: ConfiguracionRubrosCostos,
  },
  {
    id: 'formulas',
    label: 'Fórmulas de costos',
    permiso: 'formulas.ver',
    Componente: ConfiguracionFormulas,
  },
  {
    id: 'usuarios',
    label: 'Usuarios',
    permiso: 'usuarios.ver',
    Componente: ConfiguracionUsuarios,
  },
  {
    id: 'roles',
    label: 'Roles y permisos',
    permiso: 'roles.ver',
    Componente: ConfiguracionRoles,
  },
];

export default function Configuracion() {
  const { tienePermiso } = useAuth();
  const [tabActiva, setTabActiva] = useState('');
  const tabsVisibles = useMemo(
    () => TABS.filter((tab) => tienePermiso(tab.permiso)),
    [tienePermiso]
  );
  const tabSeleccionada =
    tabsVisibles.find((tab) => tab.id === tabActiva) || tabsVisibles[0] || null;

  if (!tabSeleccionada) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-700">
        No tienes permisos para acceder a la configuración del sistema. Solicita acceso al administrador.
      </div>
    );
  }

  const { Componente } = tabSeleccionada;

  return (
    <div className="max-w-7xl">
      <AyudaPantalla titulo="Configuración del sistema" abiertaInicial={false}>
        <p>
          Este módulo concentra la personalización del modelo de costos y el control de acceso.
          Los cambios se registran en Auditoría.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Parámetros de costos:</strong> horas mensuales globales, provisión por defecto y sede inicial.</li>
          <li><strong>Categorías de personal:</strong> crea categorías y define su método de costo (minutos, fijo por examen o nómina administrativa). La nómina administrativa se reparte según las sedes asignadas a cada cargo.</li>
          <li><strong>Rubros de costos:</strong> crea clasificaciones para los costos adicionales por sede y consulta su detalle en Reportes y Analítica.</li>
          <li><strong>Fórmulas de costos:</strong> define cómo se calculan el costo por minuto, la mano de obra, los insumos, el costo fijo, el costo total, la utilidad y el margen.</li>
          <li><strong>Usuarios:</strong> crea cuentas, asigna rol y sede, restablece contraseñas y activa o desactiva usuarios.</li>
          <li><strong>Roles y permisos:</strong> crea roles y define qué módulos puede ver y editar cada uno.</li>
        </ul>
        <p>
          Solo verás las pestañas para las que tu rol tenga permiso de consulta.
        </p>
      </AyudaPantalla>

      <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {tabsVisibles.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setTabActiva(tab.id)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tabSeleccionada.id === tab.id
                ? 'bg-lime-600 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-600 hover:border-lime-300 hover:text-lime-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <Componente />
    </div>
  );
}
