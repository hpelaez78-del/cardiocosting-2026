-- Migración 010: nómina administrativa distribuida por volumen.
-- Los cargos administrativos dejan de asociarse a una sola sede. Su nómina
-- mensual (sueldo + provisiones) forma un pool global que se reparte entre
-- todas las sedes según su volumen.
--
-- También se reemplaza la "Nómina admin base" manual por esta distribución:
-- los valores base existentes se llevan a 0 para no duplicar la nómina.

BEGIN;

-- 1. Permitir el nuevo método de costo ---------------------------------------
ALTER TABLE categorias_personal
  DROP CONSTRAINT IF EXISTS categorias_personal_metodo_costo_check;

ALTER TABLE categorias_personal
  ADD CONSTRAINT categorias_personal_metodo_costo_check
  CHECK (metodo_costo IN ('minutos', 'fijo_examen', 'nomina_sede', 'nomina_distribuida'));

-- La categoría de sistema "Administrativos" pasa a distribución global.
UPDATE categorias_personal
   SET metodo_costo = 'nomina_distribuida',
       updated_at = CURRENT_TIMESTAMP
 WHERE id = 'administrativos'
   AND metodo_costo = 'nomina_sede';

-- 2. Clasificar los cargos administrativos -----------------------------------
-- Se incluyen los cargos compartidos de gerencia, auditoría, administración,
-- facturación, contabilidad, HSEQ, SIAU, aprendizaje y servicios generales.
UPDATE personal_cargos
   SET categoria_id = 'administrativos',
       sede_id = NULL,
       tipo_vinculacion = 'administrativo',
       horas_mes = 0
 WHERE id IN (
   'gerente',
   'auditoria_interna',
   'auxiliar_administrativo_1',
   'auxiliar_administrativo_2',
   'auxiliar_administrativo_3',
   'auxiliar_contable_1',
   'auxiliar_de_facturacion',
   'coordinador_administrativo_y_financiero',
   'coordinador_de_servicio',
   'lider_hseq',
   'lider_siau',
   'aprendiz_sena',
   'servicios_generales_1',
   'servicios_generales_2',
   'servicios_generales_3',
   'servicios_generales_4'
 );

-- Un cargo administrativo ya no participa en el costeo por minutos ni por
-- honorarios fijos por examen.
DELETE FROM examen_roles_minutos
 WHERE rol_id IN (
   'gerente',
   'auditoria_interna',
   'auxiliar_administrativo_1',
   'auxiliar_administrativo_2',
   'auxiliar_administrativo_3',
   'auxiliar_contable_1',
   'auxiliar_de_facturacion',
   'coordinador_administrativo_y_financiero',
   'coordinador_de_servicio',
   'lider_hseq',
   'lider_siau',
   'aprendiz_sena',
   'servicios_generales_1',
   'servicios_generales_2',
   'servicios_generales_3',
   'servicios_generales_4'
 );

DELETE FROM examen_honorarios
 WHERE rol_id IN (
   'gerente',
   'auditoria_interna',
   'auxiliar_administrativo_1',
   'auxiliar_administrativo_2',
   'auxiliar_administrativo_3',
   'auxiliar_contable_1',
   'auxiliar_de_facturacion',
   'coordinador_administrativo_y_financiero',
   'coordinador_de_servicio',
   'lider_hseq',
   'lider_siau',
   'aprendiz_sena',
   'servicios_generales_1',
   'servicios_generales_2',
   'servicios_generales_3',
   'servicios_generales_4'
 );

-- 3. Reemplazar la nómina admin base manual ---------------------------------
UPDATE sedes
   SET nomina_admin = 0,
       updated_at = CURRENT_TIMESTAMP
 WHERE COALESCE(nomina_admin, 0) <> 0;

COMMIT;
