# Revisión de la política de costos v3 (propuesta)

Fecha de revisión: diciembre de 2026.

Documento revisado: `Politica_Costos_TDABC_IPS_Multisede_Hibrida_v3.docx`.
Anexos revisados:

- `Modelo_Asignacion_Costos_IPS_Multisede (1).xlsx`
- `Modelo detalle de costos.xlsx`

## 1. Resumen ejecutivo

La propuesta **es metodológicamente coherente** para una IPS ambulatoria de diagnóstico cardiovascular con varias sedes: separa los costos por evento, los costos fijos de capacidad y los gastos administrativos; propone un modelo híbrido de Step-Down para los gastos de la Sede Central y TDABC para la capacidad de los puestos de atención.

Sin embargo, **no está lista para reemplazar el modelo de costos actual de la aplicación**:

1. Requiere datos que hoy no están cargados ni validados: puestos habilitados, horas y turnos reales, capacidad práctica, tiempos estándar por procedimiento, metros cuadrados, headcount, terminales, ingresos netos e inductores por sede.
2. Cambia decisiones estructurales del modelo actual: hoy los costos fijos se prorratean por volumen y el costo de personal directo se calcula por minutos y por rol; la política propone una tasa de capacidad (CCR) por grupo de recursos, Step-Down de pools corporativos y un tratamiento distinto de la capacidad ociosa.
3. Los archivos Excel adjuntos no son una fuente confiable para implementarla:
   - El archivo de asignación usa sedes genéricas (Sede A, B, C y D) y cifras de ejemplo, no los datos reales de 2026.
   - El archivo de detalle usa hojas llamadas `xxxx`, `xx`, `xxx`, contiene errores `#REF!` y parte de datos de 2017.
   - No está incluido el archivo que la propia política cita como herramienta: `Modelo_Costos_TDABC_StepDown_Cardiologia_2026.xlsx`.

**Recomendación:** no implementar todavía el Step-Down/TDABC completo. Sí implementar ahora las bases coherentes con la política y con la solicitud realizada: horas mensuales globales de 182 para directos, categorías de personal configurables y clasificación de costos por rubro. El modelo de capacidad, los pools y el P&L por sede deben quedar para una segunda fase, con datos reales.

**Estado de implementación (fase 1):** implementado el 30 de diciembre de 2026. Se agregaron el parámetro global de 182 horas, las categorías configurables (Directos, Honorarios y Administrativos), el catálogo de rubros, la clasificación obligatoria de costos adicionales, el detalle por rubro en el Evaluador y el formato colombiano de valores. La nómina del personal administrativo se distribuye por volumen entre todas las sedes; la nómina admin base manual quedó en $0. No se reemplazó el modelo de costeo por CCR/TDABC ni se implementó la asignación Step-Down.

## 2. Puntos coherentes de la propuesta

- La división en niveles es clara: gastos corporativos (Nivel 1), capacidad asistencial (Nivel 2), costos por evento (Nivel 3) y tarifa (Nivel 4).
- La secuencia Step-Down de TIC, Gestión Humana, Mantenimiento e Infraestructura y Corporativo es un enfoque válido para asignar gastos centrales.
- La CCR por puesto y la ecuación de tiempo son apropiadas para una IPS de diagnóstico.
- La separación entre honorarios por evento, insumos y nómina de capacidad evita mezclar costos variables con costos de capacidad.
- La capacidad ociosa se identifica y se presenta por separado; es un criterio útil para fijar tarifas y tomar decisiones de agenda.
- La referencia a la jornada de 42 horas semanales de la Ley 2101 de 2021 es pertinente. 42 horas semanales × 52 semanas ÷ 12 meses = **182 horas al mes**.
- La propuesta distingue la CCR operativa de la CCR de reposición y no confunde la depreciación de gestión con la depreciación contable.

## 3. Puntos por resolver antes de implementarla

1. **Nómina asistencial vs. costos por evento.** La CCR incluye la nómina asistencial de planta, pero algunos perfiles (médico general, enfermería por evento) se clasifican como costo por evento. Debe quedar definido, por rol y por sede, si el personal es de planta o se remunera por evento para evitar doble conteo.
2. **Gastos administrativos de sede.** La política los descuenta para obtener el margen operativo propio, pero el modelo actual de la aplicación los incluye en el costo fijo que se prorratea por examen. Son dos criterios distintos y no se pueden mezclar.
3. **Costos fijos actuales.** Hoy la aplicación reparte arriendo, servicios, nómina administrativa, mantenimiento y costos adicionales por volumen. La política reemplaza ese reparto por inductores y por CCR. Es un cambio de modelo, no un ajuste de formula.
4. **Capacidad ociosa.** La política indica que la capacidad ociosa no se carga al costo unitario de los procedimientos. Hoy la aplicación sí distribuye el costo fijo entre el volumen realizado, por lo que el costo unitario sube cuando baja el volumen. El cambio tendría impacto directo en las tarifas y márgenes que ya están cargados.
5. **Tiempos estándar.** El anexo B propone tiempos (por ejemplo, consulta 20 minutos; ecocardiograma de estrés 60 minutos) que no necesariamente coinciden con los minutos médicos y asistenciales que hoy tienen los exámenes. La sustitución debe hacerse de forma controlada y validada.
6. **Depreciación.** La política dice que el presupuesto no incluye depreciación, pero el archivo de asignación sí muestra una línea de depreciación. Hay que aclarar si se trata de presupuesto, de costeo de tarifas o de ambas cosas.
7. **Datos de entrada.** Faltan los datos reales de capacidad, inductores, tiempos y sedes. Sin ellos, el Step-Down y la CCR serían una simulación con datos inventados.

## 4. Revisión de los Excel adjuntos

### 4.1 `Modelo_Asignacion_Costos_IPS_Multisede (1).xlsx`

Sirve como **plantilla metodológica**, no como fuente de datos:

- Usa Sede A, Sede B, Sede C y Sede D, sin corresponder a las sedes reales.
- Las cifras de ingresos, costos y headcount son de ejemplo.
- La matriz de inductores usa ingresos, empleados, metros cuadrados y terminales; sirve para mostrar el concepto, pero no está conectada con los datos de la aplicación.
- No incluye la secuencia Step-Down completa de los cuatro pools; presenta una sola línea de asignación corporativa.

### 4.2 `Modelo detalle de costos.xlsx`

Es un modelo histórico de 2017, con problemas de calidad:

- Hojas con nombres `xxxx`, `xx`, `xxx`.
- Errores `#REF!` en varias fórmulas.
- Datos de cantidades y tarifas de 2017, no de 2026.
- Mezcla centros de costo, presupuesto, ingresos y gastos en varias hojas, sin una estructura uniforme.

Su utilidad principal es **ilustrar la discriminación de rubros** que se busca: personal administrativo, arrendamientos, insumos, mantenimientos, honorarios, servicios, seguros, impuestos, contribuciones, bienestar y SG-SST, entre otros. No debe usarse como fuente de datos.

## 5. Recomendación de implementación por fases

### Fase 1 (ahora)

- Parametrizar las horas mensuales globales de personal directo, con valor inicial 182.
- Crear un catálogo configurable de categorías de personal (incluida la categoría Administrativos).
- Crear un catálogo configurable de rubros de costo.
- Clasificar obligatoriamente cada costo adicional por rubro.
- Mostrar el detalle de costos por rubro en el Evaluador y conservar el detalle actual por personal, insumos, depreciación y costo fijo.
- Formatear los valores monetarios con separador de miles (punto) y decimales con coma.
- Mantener el modelo de costeo actual para los exámenes; no reemplazarlo aún por CCR/TDABC.

### Fase 2 (cuando existan datos reales)

- Crear grupos de recursos y puestos por sede.
- Cargar capacidad práctica, turnos, horas semanales y puestos habilitados.
- Cargar tiempos estándar validados por el HIS.
- Cargar inductores reales: terminales, headcount FTE, metros cuadrados, ingresos netos y logística.
- Implementar los cuatro pools Step-Down y el P&L por sede.
- Agregar la capacidad ociosa y la separación entre CCR operativa y de reposición.
- Evaluar la exclusión de gastos administrativos propios del costo del examen, conforme a la política.

## 6. Conclusión

La política es una buena guía metodológica y vale la pena adoptarla de forma gradual. Implementarla completa en este momento, con los archivos actuales, introduciría supuestos no validados y cambiaría los costos de todos los exámenes y sedes. Lo responsable es tomar primero los elementos que ya son coherentes y están soportados por datos: las 182 horas mensuales, la configuración de categorías y rubros, y la clasificación de los costos adicionales. El Step-Down/TDABC debe implementarse después, cuando la IPS tenga los datos operativos y financieros necesarios.
