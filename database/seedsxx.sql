-- Datos iniciales de CardioCosting.
-- Idempotente: puede ejecutarse varias veces sin duplicar catálogos ni tarifas.
-- Los usuarios NO se crean aquí. Usa: npm run create-user -- --email ... --password ...
BEGIN;

-- Carga de Roles del Sistema
INSERT INTO roles (id, nombre, descripcion) VALUES
(1, 'ADMINISTRADOR', 'Acceso total y parametrización de costos fijos y nómina'),
(2, 'FINANZAS', 'Gestión de tarifas, convenios y simulación de escenarios'),
(3, 'COORDINADOR_SEDE', 'Ingreso y consulta de volúmenes de atención por sede')
ON CONFLICT (id) DO NOTHING;

-- Alinear la secuencia de roles con los ids cargados explícitamente.
SELECT setval(
  pg_get_serial_sequence('roles', 'id'),
  COALESCE((SELECT MAX(id) FROM roles), 1),
  (SELECT COUNT(*) > 0 FROM roles)
);

-- Catálogo de permisos del sistema.
INSERT INTO permisos (clave, grupo, nombre, descripcion) VALUES
('sedes.ver', 'Sedes', 'Ver sedes', 'Consultar sedes y costos fijos.'),
('sedes.editar', 'Sedes', 'Editar sedes', 'Crear y editar sedes, sus costos base y sus costos adicionales.'),
('personal.ver', 'Personal', 'Ver personal', 'Consultar roles y costos de nómina.'),
('personal.editar', 'Personal', 'Editar personal', 'Crear y editar roles y costos de nómina.'),
('examenes.ver', 'Exámenes', 'Ver exámenes', 'Consultar catálogo y parámetros de costos.'),
('examenes.editar', 'Exámenes', 'Editar exámenes', 'Crear, editar y eliminar exámenes y sus roles adicionales.'),
('insumos.ver', 'Insumos', 'Ver insumos', 'Consultar el detalle de insumos.'),
('insumos.editar', 'Insumos', 'Editar insumos', 'Crear, editar y eliminar insumos.'),
('equipos.ver', 'Equipos', 'Ver equipos', 'Consultar equipos y depreciaciones.'),
('equipos.editar', 'Equipos', 'Editar equipos', 'Crear, editar y eliminar equipos y sus asignaciones a exámenes.'),
('globales.ver', 'Costos globales', 'Ver costos globales', 'Consultar los costos globales de la compañía y su distribución.'),
('globales.editar', 'Costos globales', 'Editar costos globales', 'Crear, editar y eliminar costos globales de la compañía.'),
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
('formulas.editar', 'Configuración', 'Editar fórmulas', 'Modificar las fórmulas de costos.'),
('catalogos.ver', 'Configuración', 'Ver catálogos', 'Consultar categorías de personal y rubros de costos.'),
('catalogos.editar', 'Configuración', 'Editar catálogos', 'Crear, editar y desactivar categorías de personal y rubros de costos.'),
('parametros.ver', 'Configuración', 'Ver parámetros', 'Consultar los parámetros de costos.'),
('parametros.editar', 'Configuración', 'Editar parámetros', 'Modificar los parámetros de costos.')
ON CONFLICT (clave) DO NOTHING;

-- Fórmulas de costos por defecto.
INSERT INTO config_formulas (clave, expresion) VALUES
('costo_minuto', 'sueldo_base * (1 + provisiones_pct / 100) / horas_mes / 60'),
('costo_personal', 'costo_minutos_directos + costo_honorarios_fijos'),
('costo_insumos', 'tiene_detalle * insumos_detalle + (1 - tiene_detalle) * insumos_directos'),
('costo_fijo_unitario', 'costos_fijos / volumen'),
('costo_total', 'costo_personal + costo_insumos + depreciacion + costo_fijo_unitario'),
('utilidad', 'tarifa - costo_total'),
('margen_pct', 'utilidad / tarifa * 100')
ON CONFLICT (clave) DO NOTHING;

-- Parámetros de costos.
INSERT INTO config_parametros (clave, valor, descripcion) VALUES
(
  'horas_mes_directos',
  '182',
  'Horas mensuales usadas para calcular el costo por minuto del personal directo. Valor inicial 182 (42 horas semanales, Ley 2101 de 2021).'
),
(
  'provisiones_pct_default',
  '52',
  'Porcentaje de provisiones aplicado por defecto a nuevos cargos directos y administrativos. Los cargos por honorarios no usan provisiones.'
),
(
  'sede_inicial',
  'ibague',
  'ID de la sede que se selecciona inicialmente si no hay una sede guardada en el navegador.'
)
ON CONFLICT (clave) DO NOTHING;

-- Categorías de personal.
INSERT INTO categorias_personal (id, nombre, metodo_costo, activo, es_sistema, orden) VALUES
('directos', 'Directos', 'minutos', TRUE, TRUE, 1),
('honorarios', 'Honorarios', 'fijo_examen', TRUE, TRUE, 2),
('administrativos', 'Administrativos', 'nomina_distribuida', TRUE, TRUE, 3)
ON CONFLICT (id) DO NOTHING;

-- Rubros de costos.
INSERT INTO rubros_costos (id, nombre, grupo, activo, es_sistema, orden) VALUES
('honorarios_medicos', 'Honorarios médicos', 'Personal', TRUE, TRUE, 1),
('nomina_asistencial', 'Nómina asistencial', 'Personal', TRUE, TRUE, 2),
('nomina_administrativa', 'Nómina administrativa', 'Personal', TRUE, TRUE, 3),
('bienestar_sgsst', 'Bienestar y SG-SST', 'Personal', TRUE, FALSE, 4),
('insumos', 'Insumos', 'Costos directos', TRUE, TRUE, 5),
('depreciacion', 'Depreciación', 'Costos directos', TRUE, TRUE, 6),
('arrendamiento', 'Arrendamiento', 'Infraestructura', TRUE, TRUE, 7),
('servicios_publicos', 'Servicios públicos', 'Infraestructura', TRUE, TRUE, 8),
('comunicaciones', 'Comunicaciones', 'Infraestructura', TRUE, FALSE, 9),
('seguridad', 'Seguridad', 'Infraestructura', TRUE, FALSE, 10),
('aseo_residuos', 'Aseo y residuos', 'Infraestructura', TRUE, FALSE, 11),
('mantenimiento', 'Mantenimiento', 'Infraestructura', TRUE, TRUE, 12),
('seguros', 'Seguros', 'Administrativo', TRUE, FALSE, 13),
('licencias_tecnologia', 'Licencias y tecnología', 'Administrativo', TRUE, FALSE, 14),
('legales', 'Legales', 'Administrativo', TRUE, FALSE, 15),
('impuestos_contribuciones', 'Impuestos y contribuciones', 'Financiero', TRUE, FALSE, 16),
('financieros', 'Financieros', 'Financiero', TRUE, FALSE, 17),
('otros', 'Otros', 'Otros', TRUE, FALSE, 18)
ON CONFLICT (id) DO NOTHING;

-- Permisos por defecto de los roles del sistema.
INSERT INTO rol_permisos (role_id, permiso_clave)
SELECT r.id, p.clave
FROM roles r
CROSS JOIN permisos p
WHERE r.nombre = 'ADMINISTRADOR'
ON CONFLICT DO NOTHING;

INSERT INTO rol_permisos (role_id, permiso_clave)
SELECT r.id, p.clave
FROM roles r
CROSS JOIN permisos p
WHERE r.nombre = 'FINANZAS'
  AND p.clave IN (
    'sedes.ver', 'personal.ver', 'examenes.ver', 'insumos.ver', 'equipos.ver', 'globales.ver',
    'convenios.ver', 'convenios.editar', 'volumenes.ver',
    'evaluador.ver', 'simulador.ver', 'simulador.guardar'
  )
ON CONFLICT DO NOTHING;

INSERT INTO rol_permisos (role_id, permiso_clave)
SELECT r.id, p.clave
FROM roles r
CROSS JOIN permisos p
WHERE r.nombre = 'COORDINADOR_SEDE'
  AND p.clave IN (
    'sedes.ver', 'personal.ver', 'examenes.ver', 'insumos.ver', 'equipos.ver', 'globales.ver',
    'convenios.ver', 'volumenes.ver', 'volumenes.editar',
    'evaluador.ver', 'simulador.ver'
  )
ON CONFLICT DO NOTHING;

-- Carga de Sedes
INSERT INTO sedes (id, nombre, arriendo_mensual, servicios_publicos, nomina_admin, mantenimiento_otros, volumen_mensual_esperado) VALUES
('ibague', 'Ibagué (Principal)', 12800000, 4200000, 0, 4905436, 2500),
('espinal', 'Espinal', 2500000, 850000, 0, 2500000, 600),
('honda', 'Honda', 1800000, 600000, 0, 1500000, 400),
('girardot', 'Girardot', 1500000, 500000, 0, 1000000, 258)
ON CONFLICT (id) DO NOTHING;

-- Carga de Personal y Provisiones de Ley
INSERT INTO personal_cargos (id, cargo, categoria_id, sueldo_base, porcentaje_provisiones, horas_mes) VALUES
('medico', 'Médico Cardiólogo', 'directos', 8500000, 52.00, 182),
('asistencial', 'Enfermera / Asistencial', 'directos', 1300000, 52.00, 182)
ON CONFLICT (id) DO NOTHING;

-- Carga del Catálogo de Exámenes
INSERT INTO examenes (id, codigo_cups, nombre, minutos_medico, minutos_asistencial, costo_insumos_directos, costo_depreciacion_equipos, tarifa_soat_referencia, volumen_mes_proyectado) VALUES
('till_test', '895101', 'TILL TEST', 22, 69, 6275, 7770, 185000, 20),
('eco_estres', '881201', 'ECO ESTRÉS', 63, 197, 26714, 15231, 310000, 60),
('eco_te', '881203', 'ECO TE', 42, 130, 3122, 26543, 220000, 20),
('eco_tt', '881202', 'ECO TT', 32, 100, 720, 4413, 165000, 700),
('holter_ritmo', '895102', 'HOLTER RITMO', 12, 37, 2559, 971, 130000, 320),
('mapa', '895103', 'MAPA (Holter Presión)', 15, 20, 1207, 4256, 125000, 100),
('p_esfuerzo', '895001', 'PRUEBA ESFUERZO', 16, 50, 5018, 5874, 95000, 96),
('consulta', '890201', 'CONSULTA ESPECIALISTA', 9, 28, 650, 487, 45000, 720),
('rehabilitacion', '931001', 'REHABILITACIÓN CARDIACA', 4, 11, 2634, 5317, 320000, 472),
('ekg', '895100', 'EKG ELECTROCARDIOGRAMA', 1, 2.5, 728, 288, 18000, 1160)
ON CONFLICT (id) DO NOTHING;

-- Carga del Desglose de Insumos (Ficha Técnica MAPA)
INSERT INTO insumos_detalle (examen_id, nombre_insumo, cantidad, valor_unitario)
SELECT v.examen_id, v.nombre_insumo, v.cantidad, v.valor_unitario
FROM (VALUES
  ('mapa', 'Pilas Alcalinas AA', 2, 3500.00),
  ('mapa', 'Cinta Quirúrgica / Fixomull', 1, 1207.00),
  ('mapa', 'Fundas protectoras brazalete', 1, 1500.00)
) AS v(examen_id, nombre_insumo, cantidad, valor_unitario)
WHERE NOT EXISTS (
  SELECT 1
  FROM insumos_detalle i
  WHERE i.examen_id = v.examen_id AND i.nombre_insumo = v.nombre_insumo
);

-- Carga de Convenio EPS con tarifas congeladas
INSERT INTO convenios (nombre_eps, fecha_ultimo_reajuste)
SELECT 'EPS Sanitas / Nueva EPS (Convenio Marco)', DATE '2019-01-15'
WHERE NOT EXISTS (
  SELECT 1
  FROM convenios
  WHERE LOWER(TRIM(nombre_eps)) = LOWER('EPS Sanitas / Nueva EPS (Convenio Marco)')
);

INSERT INTO tarifas_convenios (convenio_id, examen_id, tarifa_acordada)
SELECT c.id, v.examen_id, v.tarifa
FROM convenios c
CROSS JOIN (VALUES
  ('till_test', 134901),
  ('eco_estres', 231482),
  ('eco_te', 157244),
  ('eco_tt', 123695),
  ('holter_ritmo', 92720),
  ('mapa', 92720),
  ('p_esfuerzo', 57460),
  ('consulta', 22750),
  ('rehabilitacion', 265200),
  ('ekg', 10192)
) AS v(examen_id, tarifa)
WHERE LOWER(TRIM(c.nombre_eps)) = LOWER('EPS Sanitas / Nueva EPS (Convenio Marco)')
ON CONFLICT (convenio_id, examen_id) DO NOTHING;

COMMIT;
