import { useEffect, useState } from 'react';
import api from '../../api/axiosConfig';
import AyudaPantalla from '../AyudaPantalla';
import { useAuth } from '../../context/AuthContext';

export default function ConfiguracionFormulas() {
  const [formulas, setFormulas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [guardando, setGuardando] = useState('');
  const { tienePermiso } = useAuth();
  const puedeEditar = tienePermiso('formulas.editar');

  useEffect(() => {
    let activo = true;

    const cargar = async () => {
      try {
        const res = await api.get('/formulas');
        if (!activo) return;
        setFormulas(Array.isArray(res?.data) ? res.data : []);
        setError('');
      } catch (err) {
        if (activo) {
          setError(err?.response?.data?.error || 'No se pudieron cargar las fórmulas.');
        }
      } finally {
        if (activo) setLoading(false);
      }
    };

    cargar();

    return () => {
      activo = false;
    };
  }, []);

  const actualizarExpresion = (clave, expresion) => {
    setFormulas((current) =>
      current.map((formula) =>
        formula.clave === clave ? { ...formula, expresion } : formula
      )
    );
    setSuccess('');
  };

  const guardarFormula = async (formula) => {
    setGuardando(formula.clave);
    setError('');
    setSuccess('');

    try {
      const res = await api.put(`/formulas/${encodeURIComponent(formula.clave)}`, {
        expresion: formula.expresion,
      });
      const actualizada = res?.data?.data;
      setFormulas((current) =>
        current.map((item) =>
          item.clave === formula.clave ? { ...item, ...actualizada } : item
        )
      );
      setSuccess(`Fórmula "${formula.nombre}" actualizada correctamente.`);
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo guardar la fórmula.');
    } finally {
      setGuardando('');
    }
  };

  if (loading) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-slate-600">Cargando fórmulas...</div>;
  }

  return (
    <div>
      <AyudaPantalla titulo="Ayuda · Fórmulas de costos">
        <p>
          Las fórmulas se evalúan en el servidor y alimentan el Evaluador, el Dashboard y el Simulador.
          Escribe una expresión matemática usando solo las variables permitidas de cada fórmula.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Operadores:</strong> <code>+ - * / ^ %</code> y paréntesis.</li>
          <li><strong>Funciones:</strong> <code>min</code>, <code>max</code>, <code>abs</code>, <code>floor</code>, <code>ceil</code> y <code>round</code>.</li>
          <li><strong>Variables:</strong> cada fórmula muestra las suyas; no se permiten variables externas ni código JavaScript.</li>
          <li><strong>Personal directo y honorarios:</strong> <code>costo_personal</code> combina <code>costo_minutos_directos</code> y <code>costo_honorarios_fijos</code>. El personal directo usa <code>costo_minuto</code>; los honorarios tienen un costo fijo configurado por examen. La nómina del personal administrativo se suma al costo fijo de la sede.</li>
          <li><strong>Seguridad:</strong> si una expresión guardada falla al ejecutarse, el sistema usa la fórmula por defecto y deja el cálculo operativo.</li>
        </ul>
        <p>
          Los cambios quedan registrados en Auditoría. La fórmula se valida antes de guardarse; si hay un error, no se aplica.
        </p>
      </AyudaPantalla>

      {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
      {success && <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{success}</div>}

      {!puedeEditar && (
        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
          Tu rol solo permite consultar las fórmulas.
        </div>
      )}

      <div className="space-y-4">
        {formulas.map((formula) => (
          <section key={formula.clave} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{formula.nombre}</h3>
                <p className="mt-1 text-sm text-slate-500">{formula.descripcion}</p>
              </div>
              <code className="rounded-lg bg-slate-100 px-2 py-1 text-xs text-slate-600">{formula.clave}</code>
            </div>

            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Variables disponibles</p>
              <div className="flex flex-wrap gap-2">
                {formula.variables.map((variable) => (
                  <span
                    key={variable.clave}
                    title={`${variable.descripcion}`}
                    className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs text-sky-800"
                  >
                    <code>{variable.clave}</code>
                    <span className="text-slate-500">{variable.nombre}</span>
                  </span>
                ))}
              </div>
            </div>

            <label className="mt-4 block">
              <span className="mb-1 block text-sm font-medium text-slate-700">Expresión</span>
              <textarea
                value={formula.expresion}
                onChange={(event) => actualizarExpresion(formula.clave, event.target.value)}
                disabled={!puedeEditar}
                rows={2}
                spellCheck={false}
                aria-label={`Expresión de ${formula.nombre}`}
                title={`Expresión de ${formula.nombre}. Usa solo las variables permitidas y operadores matemáticos.`}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-800 focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-100 disabled:cursor-not-allowed disabled:opacity-60"
              />
            </label>

            <p className="mt-2 text-xs text-slate-500">
              Por defecto: <code>{formula.expresionPorDefecto}</code>
            </p>

            {puedeEditar && (
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => guardarFormula(formula)}
                  disabled={guardando === formula.clave}
                  className="rounded-xl bg-lime-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-600 disabled:opacity-60"
                >
                  {guardando === formula.clave ? 'Guardando...' : 'Guardar fórmula'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    actualizarExpresion(formula.clave, formula.expresionPorDefecto);
                    setSuccess('Expresión por defecto cargada. Pulsa Guardar fórmula para aplicarla.');
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:border-slate-300"
                >
                  Usar fórmula por defecto
                </button>
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
