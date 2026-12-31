-- Migración 009: normalizar el ID de la sede Girardot.
-- El registro se creó originalmente con id "chaparral" y luego se renombró a
-- "Girardot". Se actualiza el ID para que coincida con el nombre y se
-- preservan las referencias en las demás tablas.

BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM sedes WHERE id = 'chaparral')
     AND NOT EXISTS (SELECT 1 FROM sedes WHERE id = 'girardot') THEN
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

    UPDATE sedes
       SET id = 'girardot',
           updated_at = CURRENT_TIMESTAMP
     WHERE id = 'chaparral';
  END IF;
END $$;

COMMIT;
