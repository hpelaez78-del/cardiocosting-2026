import { useEffect, useMemo, useState } from 'react';
import api from '../../api/axiosConfig';
import AyudaPantalla from '../AyudaPantalla';
import { useAuth } from '../../context/AuthContext';

const rolVacio = () => ({
  nombre: '',
  descripcion: '',
  permisos: [],
});

const permisosDependientesDeVista = (permiso) => {
  if (!permiso.endsWith('.ver')) return [];
  const base = permiso.slice(0, -4);
  return [ `${base}.editar`, ...(permiso === 'simulador.ver' ? ['simulador.guardar'] : []) ];
};

const vistaRequeridaPorPermiso = (permiso) => {
  if (permiso.endsWith('.editar')) return permiso.replace(/\.editar$/, '.ver');
  if (permiso === 'simulador.guardar') return 'simulador.ver';
  return null;
};

export default function ConfiguracionRoles() {
  const [roles, setRoles] = useState([]);
  const [permisos, setPermisos] = useState([]);
  const [form, setForm] = useState(rolVacio);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const { tienePermiso } = useAuth();
  const puedeEditar = tienePermiso('roles.editar');

  useEffect(() => {
    let activo = true;

    const cargar = async () => {
      try {
        const [rolesRes, permisosRes] = await Promise.all([
          api.get('/roles'),
          api.get('/permisos'),
        ]);

        if (!activo) return;
        setRoles(Array.isArray(rolesRes?.data) ? rolesRes.data : []);
        setPermisos(Array.isArray(permisosRes?.data) ? permisosRes.data : []);
        setError('');
      } catch (err) {
        if (activo) {
          setError(err?.response?.data?.error || 'No se pudieron cargar los roles.');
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

  const gruposPermisos = useMemo(() => {
    const mapa = new Map();
    permisos.forEach((permiso) => {
      if (!mapa.has(permiso.grupo)) {
        mapa.set(permiso.grupo, []);
      }
      mapa.get(permiso.grupo).push(permiso);
    });
    return Array.from(mapa.entries()).map(([grupo, items]) => ({ grupo, items }));
  }, [permisos]);

  const resetForm = () => {
    setEditingId(null);
    setForm(rolVacio());
  };

  const alternarPermiso = (clave) => {
    setForm((actual) => {
      const seleccionados = new Set(actual.permisos);

      if (seleccionados.has(clave)) {
        seleccionados.delete(clave);
        permisosDependientesDeVista(clave).forEach((dependiente) => seleccionados.delete(dependiente));
      } else {
        seleccionados.add(clave);
        const vista = vistaRequeridaPorPermiso(clave);
        if (vista) seleccionados.add(vista);
      }

      return { ...actual, permisos: Array.from(seleccionados) };
    });
  };

  const handleEdit = (rol) => {
    setEditingId(rol.id);
    setForm({
      nombre: rol.nombre || '',
      descripcion: rol.descripcion || '',
      permisos: Array.isArray(rol.permisos) ? rol.permisos : [],
    });
    setError('');
    setSuccess('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const payload = {
        nombre: form.nombre,
        descripcion: form.descripcion,
        permisos: form.permisos,
      };

      const respuesta = editingId
        ? await api.put(`/roles/${editingId}`, payload)
        : await api.post('/roles', payload);

      const rolGuardado = respuesta?.data?.data;

      if (rolGuardado) {
        setRoles((current) =>
          editingId
            ? current.map((item) => (item.id === rolGuardado.id ? rolGuardado : item))
            : [...current, rolGuardado]
        );
      }

      setSuccess(editingId ? 'Rol actualizado correctamente.' : 'Rol creado correctamente.');
      resetForm();
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo guardar el rol.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rol) => {
    const confirmar = window.confirm(
      `¿Eliminar el rol "${rol.nombre}"? Solo se puede eliminar si no tiene usuarios asignados.`
    );

    if (!confirmar) return;

    setError('');
    setSuccess('');

    try {
      await api.delete(`/roles/${rol.id}`);
      setRoles((current) => current.filter((item) => item.id !== rol.id));
      setSuccess('Rol eliminado correctamente.');
      if (editingId === rol.id) {
        resetForm();
      }
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo eliminar el rol.');
    }
  };

  if (loading) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-slate-600">Cargando roles...</div>;
  }

  return (
    <div>
      <AyudaPantalla titulo="Ayuda · Roles y permisos">
        <p>
          Los roles determinan qué módulos puede ver y editar cada usuario. El rol ADMINISTRADOR es del sistema: no se puede renombrar, eliminar ni quitar sus permisos.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Nombre:</strong> identificador del rol; debe ser único.</li>
          <li><strong>Descripción:</strong> texto para explicar el propósito del rol.</li>
          <li><strong>Permisos:</strong> marca los módulos y acciones que puede realizar. Al marcar una acción de edición se agrega automáticamente el permiso de lectura.</li>
          <li><strong>NO puedes eliminar</strong> un rol que tenga usuarios asignados; primero reasígnalos.</li>
        </ul>
        <p>
          Los roles con permiso de edición pueden modificar datos; los de solo lectura pueden consultar. Los cambios quedan registrados en Auditoría.
        </p>
      </AyudaPantalla>

      {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
      {success && <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{success}</div>}

      {!puedeEditar && (
        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
          Tu rol solo permite consultar los roles y sus permisos.
        </div>
      )}

      {puedeEditar && (
        <form onSubmit={handleSubmit} className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900">
              {editingId ? 'Editar rol' : 'Nuevo rol'}
            </h3>
            {editingId && (
              <button type="button" onClick={resetForm} className="text-sm font-medium text-slate-500 hover:text-slate-700">
                Cancelar edición
              </button>
            )}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="rol-nombre">Nombre</label>
              <input
                id="rol-nombre"
                value={form.nombre}
                onChange={(event) => setForm({ ...form, nombre: event.target.value })}
                required
                title="Nombre único del rol. No puede ser ADMINISTRADOR."
                className="w-full rounded border border-slate-200 bg-slate-50 p-2 text-sm text-slate-800"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="rol-descripcion">Descripción</label>
              <input
                id="rol-descripcion"
                value={form.descripcion}
                onChange={(event) => setForm({ ...form, descripcion: event.target.value })}
                title="Descripción opcional del propósito del rol."
                className="w-full rounded border border-slate-200 bg-slate-50 p-2 text-sm text-slate-800"
              />
            </div>
          </div>

          <div className="mt-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Permisos</p>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {gruposPermisos.map(({ grupo, items }) => (
                <fieldset key={grupo} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <legend className="px-1 text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
                    {grupo}
                  </legend>
                  <div className="mt-2 space-y-2">
                    {items.map((permiso) => (
                      <label key={permiso.clave} className="flex items-start gap-2 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          checked={form.permisos.includes(permiso.clave)}
                          onChange={() => alternarPermiso(permiso.clave)}
                          title={`${permiso.nombre}: ${permiso.descripcion || ''}`}
                          className="mt-0.5 h-4 w-4"
                        />
                        <span>
                          <span className="font-medium">{permiso.nombre}</span>
                          <span className="block text-[11px] leading-4 text-slate-500">{permiso.descripcion}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-lime-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-600 disabled:opacity-60"
            >
              {saving ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Crear rol'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:border-slate-300"
              >
                Cancelar
              </button>
            )}
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="min-w-full text-left text-sm text-slate-700">
          <thead className="bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
            <tr>
              <th className="p-3">Rol</th>
              <th className="p-3">Descripción</th>
              <th className="p-3">Permisos</th>
              {puedeEditar && <th className="p-3 text-center">Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {roles.map((rol) => (
              <tr key={rol.id} className="border-t border-slate-200">
                <td className="p-3 font-semibold text-slate-900">
                  {rol.nombre}
                  {rol.protegido && (
                    <span className="ml-2 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-amber-700 ring-1 ring-amber-200">
                      Sistema
                    </span>
                  )}
                </td>
                <td className="p-3 text-slate-600">{rol.descripcion || '-'}</td>
                <td className="p-3 text-slate-600">
                  {Array.isArray(rol.permisos) ? rol.permisos.length : 0} permisos
                </td>
                {puedeEditar && (
                  <td className="p-3">
                    {!rol.protegido ? (
                      <div className="flex flex-wrap justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleEdit(rol)}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(rol)}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-2 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                        >
                          Eliminar
                        </button>
                      </div>
                    ) : (
                      <span className="block text-center text-xs text-slate-500">Protegido</span>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
