import { useEffect, useState } from 'react';
import api from '../../api/axiosConfig';
import AyudaPantalla from '../AyudaPantalla';
import { useAuth } from '../../context/AuthContext';

const usuarioVacio = (roles = []) => ({
  nombre: '',
  email: '',
  password: '',
  role_id: roles[0]?.id ?? '',
  sede_id: '',
  activo: true,
});

export default function ConfiguracionUsuarios() {
  const { usuario, tienePermiso } = useAuth();
  const [usuarios, setUsuarios] = useState([]);
  const [roles, setRoles] = useState([]);
  const [sedes, setSedes] = useState([]);
  const [form, setForm] = useState(usuarioVacio());
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const puedeEditar = tienePermiso('usuarios.editar');

  useEffect(() => {
    let activo = true;

    const cargar = async () => {
      try {
        const [usuariosRes, rolesRes, referenciasRes] = await Promise.all([
          api.get('/usuarios'),
          api.get('/roles'),
          api.get('/referencias'),
        ]);

        if (!activo) return;

        const rolesList = Array.isArray(rolesRes?.data) ? rolesRes.data : [];
        setUsuarios(Array.isArray(usuariosRes?.data) ? usuariosRes.data : []);
        setRoles(rolesList);
        setSedes(Array.isArray(referenciasRes?.data?.sedes) ? referenciasRes.data.sedes : []);
        setForm((actual) => ({
          ...actual,
          role_id: actual.role_id || rolesList[0]?.id || '',
        }));
        setError('');
      } catch (err) {
        if (activo) {
          setError(err?.response?.data?.error || 'No se pudieron cargar los usuarios.');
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

  const resetForm = () => {
    setEditingId(null);
    setForm(usuarioVacio(roles));
  };

  const handleChange = (campo, valor) => {
    setForm((actual) => ({ ...actual, [campo]: valor }));
  };

  const handleEdit = (usuarioEditado) => {
    setEditingId(usuarioEditado.id);
    setForm({
      nombre: usuarioEditado.nombre || '',
      email: usuarioEditado.email || '',
      password: '',
      role_id: usuarioEditado.role_id ?? '',
      sede_id: usuarioEditado.sede_id || '',
      activo: Boolean(usuarioEditado.activo),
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
        email: form.email,
        role_id: Number(form.role_id),
        sede_id: form.sede_id || null,
        activo: form.activo,
      };

      if (form.password) {
        payload.password = form.password;
      }

      let respuesta;

      if (editingId) {
        respuesta = await api.put(`/usuarios/${editingId}`, payload);
      } else {
        respuesta = await api.post('/usuarios', payload);
      }

      const usuarioGuardado = respuesta?.data?.data;

      if (usuarioGuardado) {
        setUsuarios((current) =>
          editingId
            ? current.map((item) => (item.id === usuarioGuardado.id ? usuarioGuardado : item))
            : [...current, usuarioGuardado]
        );
      }

      setSuccess(editingId ? 'Usuario actualizado correctamente.' : 'Usuario creado correctamente.');
      resetForm();
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo guardar el usuario.');
    } finally {
      setSaving(false);
    }
  };

  const desactivarUsuario = async (usuarioObjetivo) => {
    const confirmar = window.confirm(
      `¿Desactivar la cuenta de ${usuarioObjetivo.nombre}? No podrá iniciar sesión, pero se conservará su historial.`
    );

    if (!confirmar) return;

    setError('');
    setSuccess('');

    try {
      const respuesta = await api.delete(`/usuarios/${usuarioObjetivo.id}`);
      const actualizado = respuesta?.data?.data;
      if (actualizado) {
        setUsuarios((current) =>
          current.map((item) => (item.id === actualizado.id ? actualizado : item))
        );
      }
      setSuccess('Usuario desactivado correctamente.');
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo desactivar el usuario.');
    }
  };

  const reactivarUsuario = async (usuarioObjetivo) => {
    setError('');
    setSuccess('');

    try {
      const respuesta = await api.put(`/usuarios/${usuarioObjetivo.id}`, { activo: true });
      const actualizado = respuesta?.data?.data;
      if (actualizado) {
        setUsuarios((current) =>
          current.map((item) => (item.id === actualizado.id ? actualizado : item))
        );
      }
      setSuccess('Usuario reactivado correctamente.');
    } catch (err) {
      setError(err?.response?.data?.error || 'No se pudo reactivar el usuario.');
    }
  };

  if (loading) {
    return <div className="rounded-2xl border border-slate-200 bg-white p-8 text-slate-600">Cargando usuarios...</div>;
  }

  return (
    <div>
      <AyudaPantalla titulo="Ayuda · Usuarios">
        <p>
          Gestiona quién puede ingresar al sistema, con qué rol y en qué sede. Las cuentas no se eliminan físicamente: se desactivan para conservar su historial y auditoría.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Nombre:</strong> nombre completo del usuario.</li>
          <li><strong>Correo:</strong> con este correo inicia sesión.</li>
          <li><strong>Contraseña:</strong> mínimo 10 caracteres, con letras y números. Al editar, déjala vacía para conservarla.</li>
          <li><strong>Rol:</strong> define los permisos del usuario.</li>
          <li><strong>Sede:</strong> sede asociada; puede quedar vacía.</li>
          <li><strong>Activo:</strong> si está desactivado, no puede iniciar sesión.</li>
        </ul>
        <p>
          No puedes desactivar tu propia cuenta ni dejar el sistema sin al menos un administrador activo. Los cambios quedan registrados en Auditoría.
        </p>
      </AyudaPantalla>

      {error && <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
      {success && <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{success}</div>}

      {!puedeEditar && (
        <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
          Tu rol solo permite consultar los usuarios.
        </div>
      )}

      {puedeEditar && (
        <form onSubmit={handleSubmit} className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900">
              {editingId ? 'Editar usuario' : 'Nuevo usuario'}
            </h3>
            {editingId && (
              <button type="button" onClick={resetForm} className="text-sm font-medium text-slate-500 hover:text-slate-700">
                Cancelar edición
              </button>
            )}
          </div>

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="usuario-nombre">Nombre</label>
              <input
                id="usuario-nombre"
                value={form.nombre}
                onChange={(event) => handleChange('nombre', event.target.value)}
                required
                title="Nombre completo del usuario."
                className="w-full rounded border border-slate-200 bg-slate-50 p-2 text-sm text-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="usuario-email">Correo electrónico</label>
              <input
                id="usuario-email"
                type="email"
                value={form.email}
                onChange={(event) => handleChange('email', event.target.value)}
                required
                title="Correo electrónico con el que el usuario inicia sesión."
                className="w-full rounded border border-slate-200 bg-slate-50 p-2 text-sm text-slate-800"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="usuario-password">
                {editingId ? 'Nueva contraseña (opcional)' : 'Contraseña'}
              </label>
              <input
                id="usuario-password"
                type="password"
                autoComplete="new-password"
                value={form.password}
                onChange={(event) => handleChange('password', event.target.value)}
                required={!editingId}
                title={editingId ? 'Déjala vacía para conservar la contraseña actual.' : 'Contraseña inicial: mínimo 10 caracteres, con letras y números.'}
                className="w-full rounded border border-slate-200 bg-slate-50 p-2 text-sm text-slate-800"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                {editingId ? 'Déjala vacía para conservar la contraseña actual.' : 'Mínimo 10 caracteres, con letras y números.'}
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="usuario-rol">Rol</label>
              <select
                id="usuario-rol"
                value={form.role_id}
                onChange={(event) => handleChange('role_id', event.target.value)}
                required
                title="Rol que determina los permisos del usuario."
                className="w-full rounded border border-slate-200 bg-slate-50 p-2 text-sm text-slate-800"
              >
                {roles.length === 0 && <option value="">Sin roles disponibles</option>}
                {roles.map((rol) => (
                  <option key={rol.id} value={rol.id}>{rol.nombre}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600" htmlFor="usuario-sede">Sede</label>
              <select
                id="usuario-sede"
                value={form.sede_id}
                onChange={(event) => handleChange('sede_id', event.target.value)}
                title="Sede asociada al usuario; puede quedar sin sede."
                className="w-full rounded border border-slate-200 bg-slate-50 p-2 text-sm text-slate-800"
              >
                <option value="">Sin sede</option>
                {sedes.map((sede) => (
                  <option key={sede.id} value={sede.id}>{sede.nombre}</option>
                ))}
              </select>
            </div>

            <div className="flex items-end">
              <label className="flex h-[38px] w-full items-center gap-2 rounded border border-slate-200 bg-slate-50 px-3 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={form.activo}
                  onChange={(event) => handleChange('activo', event.target.checked)}
                  title="Si está desactivado, el usuario no puede iniciar sesión."
                  className="h-4 w-4"
                />
                Usuario activo
              </label>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-lime-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-600 disabled:opacity-60"
            >
              {saving ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Crear usuario'}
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
              <th className="p-3">Nombre</th>
              <th className="p-3">Correo</th>
              <th className="p-3">Rol</th>
              <th className="p-3">Sede</th>
              <th className="p-3">Estado</th>
              {puedeEditar && <th className="p-3 text-center">Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {usuarios.map((usuarioItem) => (
              <tr key={usuarioItem.id} className="border-t border-slate-200">
                <td className="p-3 font-medium text-slate-900">
                  {usuarioItem.nombre}
                  {usuarioItem.id === usuario?.id && (
                    <span className="ml-2 rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-sky-700 ring-1 ring-sky-200">
                      Tú
                    </span>
                  )}
                </td>
                <td className="p-3 text-slate-600">{usuarioItem.email}</td>
                <td className="p-3 text-slate-600">{usuarioItem.rol || 'Sin rol'}</td>
                <td className="p-3 text-slate-600">{usuarioItem.sede || 'Sin sede'}</td>
                <td className="p-3">
                  <span
                    className={`inline-flex rounded-full px-2 py-1 text-[11px] font-semibold ${
                      usuarioItem.activo
                        ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                        : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'
                    }`}
                  >
                    {usuarioItem.activo ? 'Activo' : 'Inactivo'}
                  </span>
                </td>
                {puedeEditar && (
                  <td className="p-3">
                    <div className="flex flex-wrap justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleEdit(usuarioItem)}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                      >
                        Editar
                      </button>
                      {usuarioItem.activo ? (
                        <button
                          type="button"
                          onClick={() => desactivarUsuario(usuarioItem)}
                          disabled={usuarioItem.id === usuario?.id}
                          title={usuarioItem.id === usuario?.id ? 'No puedes desactivar tu propia cuenta.' : 'Desactivar cuenta.'}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-2 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Desactivar
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => reactivarUsuario(usuarioItem)}
                          className="rounded-lg border border-lime-200 bg-lime-50 px-2 py-1.5 text-xs font-medium text-lime-700 hover:bg-lime-100"
                        >
                          Reactivar
                        </button>
                      )}
                    </div>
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
