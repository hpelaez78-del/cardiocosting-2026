-- Migración 005: módulo de configuración.
-- Catálogo de permisos, permisos por rol y fórmulas de costos configurables.

CREATE TABLE IF NOT EXISTS permisos (
    clave VARCHAR(80) PRIMARY KEY,
    grupo VARCHAR(60) NOT NULL,
    nombre VARCHAR(120) NOT NULL,
    descripcion TEXT
);

CREATE TABLE IF NOT EXISTS rol_permisos (
    role_id INT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permiso_clave VARCHAR(80) NOT NULL REFERENCES permisos(clave) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permiso_clave)
);

CREATE TABLE IF NOT EXISTS config_formulas (
    clave VARCHAR(60) PRIMARY KEY,
    expresion TEXT NOT NULL,
    actualizado_por INT REFERENCES usuarios(id) ON DELETE SET NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO permisos (clave, grupo, nombre, descripcion) VALUES
('sedes.ver', 'Sedes', 'Ver sedes', 'Consultar sedes y costos fijos.'),
('sedes.editar', 'Sedes', 'Editar sedes', 'Crear y editar sedes, sus costos base y sus costos adicionales.'),
('personal.ver', 'Personal', 'Ver personal', 'Consultar roles y costos de nómina.'),
('personal.editar', 'Personal', 'Editar personal', 'Crear y editar roles y costos de nómina.'),
('examenes.ver', 'Exámenes', 'Ver exámenes', 'Consultar catálogo y parámetros de costos.'),
('examenes.editar', 'Exámenes', 'Editar exámenes', 'Crear, editar y eliminar exámenes y sus roles adicionales.'),
('insumos.ver', 'Insumos', 'Ver insumos', 'Consultar el detalle de insumos.'),
('insumos.editar', 'Insumos', 'Editar insumos', 'Crear, editar y eliminar insumos.'),
('convenios.ver', 'Convenios', 'Ver convenios', 'Consultar convenios y tarifas.'),
('convenios.editar', 'Convenios', 'Editar convenios', 'Crear convenios y modificar tarifas.'),
('volumenes.ver', 'Volúmenes', 'Ver volúmenes', 'Consultar volúmenes por sede y examen.'),
('volumenes.editar', 'Volúmenes', 'Editar volúmenes', 'Actualizar volúmenes por sede y examen.'),
('evaluador.ver', 'Evaluador', 'Ver evaluador', 'Consultar la evaluación financiera por sede.'),
('simulador.ver', 'Simulador', 'Ver simulador', 'Consultar escenarios y proyectar resultados.'),
('simulador.guardar', 'Simulador', 'Guardar escenarios', 'Guardar escenarios en el historial.'),
('auditoria.ver', 'Auditoría', 'Ver auditoría', 'Consultar la auditoría de cambios.'),
('usuarios.ver', 'Configuración', 'Ver usuarios', 'Consultar los usuarios del sistema.'),
('usuarios.editar', 'Configuración', 'Editar usuarios', 'Crear, editar, activar y desactivar usuarios.'),
('roles.ver', 'Configuración', 'Ver roles', 'Consultar roles y sus permisos.'),
('roles.editar', 'Configuración', 'Editar roles', 'Crear, editar y eliminar roles y sus permisos.'),
('formulas.ver', 'Configuración', 'Ver fórmulas', 'Consultar las fórmulas de costos.'),
('formulas.editar', 'Configuración', 'Editar fórmulas', 'Modificar las fórmulas de costos.')
ON CONFLICT (clave) DO NOTHING;

INSERT INTO config_formulas (clave, expresion) VALUES
('costo_minuto', 'sueldo_base * (1 + provisiones_pct / 100) / horas_mes / 60'),
('costo_personal', 'minutos_medico * costo_minuto_medico + minutos_asistencial * costo_minuto_asistencial + costo_minutos_roles'),
('costo_insumos', 'tiene_detalle * insumos_detalle + (1 - tiene_detalle) * insumos_directos'),
('costo_fijo_unitario', 'costos_fijos / volumen'),
('costo_total', 'costo_personal + costo_insumos + depreciacion + costo_fijo_unitario'),
('utilidad', 'tarifa - costo_total'),
('margen_pct', 'utilidad / tarifa * 100')
ON CONFLICT (clave) DO NOTHING;

-- ADMINISTRADOR recibe todos los permisos. El backend además lo trata como superusuario.
INSERT INTO rol_permisos (role_id, permiso_clave)
SELECT r.id, p.clave
FROM roles r
CROSS JOIN permisos p
WHERE r.nombre = 'ADMINISTRADOR'
ON CONFLICT DO NOTHING;

-- FINANZAS: consulta todos los módulos operativos; edita convenios y guarda simulaciones.
INSERT INTO rol_permisos (role_id, permiso_clave)
SELECT r.id, p.clave
FROM roles r
CROSS JOIN permisos p
WHERE r.nombre = 'FINANZAS'
  AND p.clave IN (
    'sedes.ver', 'personal.ver', 'examenes.ver', 'insumos.ver',
    'convenios.ver', 'convenios.editar', 'volumenes.ver',
    'evaluador.ver', 'simulador.ver', 'simulador.guardar'
  )
ON CONFLICT DO NOTHING;

-- COORDINADOR_SEDE: consulta todos los módulos operativos y edita volúmenes.
INSERT INTO rol_permisos (role_id, permiso_clave)
SELECT r.id, p.clave
FROM roles r
CROSS JOIN permisos p
WHERE r.nombre = 'COORDINADOR_SEDE'
  AND p.clave IN (
    'sedes.ver', 'personal.ver', 'examenes.ver', 'insumos.ver',
    'convenios.ver', 'volumenes.ver', 'volumenes.editar',
    'evaluador.ver', 'simulador.ver'
  )
ON CONFLICT DO NOTHING;
