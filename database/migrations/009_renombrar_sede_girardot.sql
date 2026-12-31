-- Migración 009: normalizar el ID de la sede Girardot.
-- El registro se creó originalmente con id "chaparral" y luego se renombró a
-- "Girardot". Se actualiza el ID para que coincida con el nombre y se
-- preservan las referencias en las demás tablas.
--
-- Importante: las tablas hijas tienen claves foráneas hacia sedes. Por eso no
-- se puede renombrar directamente la fila mientras existan referencias:
-- primero se crea la nueva sede, luego se mueven las referencias y finalmente
-- se elimina la sede antigua.

BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM sedes WHERE id = 'chaparral')
     AND NOT EXISTS (SELECT 1 FROM sedes WHERE id = 'girardot') THEN
    INSERT INTO sedes (
      id,
      nombre,
      arriendo_mensual,
      servicios_publicos,
      nomina_admin,
      mantenimiento_otros,
      volumen_mensual_esperado,
      updated_at
    )
    SELECT
      'girardot',
      nombre,
      arriendo_mensual,
      servicios_publicos,
      nomina_admin,
      mantenimiento_otros,
      volumen_mensual_esperado,
      CURRENT_TIMESTAMP
    FROM sedes
    WHERE id = 'chaparral';

    UPDATE sedes_costos_adicionales
       SET sede_id = 'girardot'
     WHERE sede_id = 'chaparral';

    UPDATE usuarios
       SET sede_id = 'girardot'
     WHERE sede_id = 'chaparral';

    UPDATE personal_cargos
       SET sede_id = 'girardot'
     WHERE sede_id = 'chaparral';

    UPDATE volumenes_sede_examen
       SET sede_id = 'girardot'
     WHERE sede_id = 'chaparral';

    UPDATE simulaciones_historial
       SET sede_id = 'girardot'
     WHERE sede_id = 'chaparral';

    DELETE FROM sedes
     WHERE id = 'chaparral';
  END IF;
END $$;

COMMIT;
