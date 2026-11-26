# CHANGES — Auditoría e Implementación Fase 2 (`Sastre laboral`)

## 1. Qué cambió (por commit)

1. **`6fd85c4` — Extracción por niveles (`required` / `preferred` / `context`), restricciones y Score ATS determinista (`H2`, `H3`, `H7`)**
   - **`src/lib/ats-matcher.ts` *(nuevo)*** y **`src/types/cv.ts`**: Cálculo 100% determinista en código del score ATS (`75%` peso en `required` + `25%` peso en `preferred`), con desglose explícito (`Obligatorias X/Y · Deseables X/Y`). Las menciones informativas del ecosistema del equipo (`tier: 'context'`, ej. *Informatica IDMC, Talend, dbt, Dataiku, Alteryx* en la oferta de Natixis) quedan en `contextMentions`, **no restan puntaje y no generan chips de brecha**.
   - **`src/lib/gemini.ts`**, **`src/pages/api/tailor/[id]/refine.ts`**, **`src/pages/api/tailor/[id]/index.ts`**: `analyzeJobPosting` (`temperature: 0`) extrae keywords clasificadas y `jobConstraints` (`location`, `workMode`, `requiredCvLanguage`, `workAuthorization`, `educationOrExperience`, `isExpired`), cacheando `jobAnalysisSnapshot` por hash `SHA-256` del `jobDescription` para que las re-adaptaciones y ediciones manuales mantengan exactamente el mismo denominador de evaluación.

2. **`611e642` — Guardarraíl anti-invención post-LLM y ajuste de reglas de `resume-ats-optimizer` + `onePage` (`H5`, `A1`, `A2`)**
   - **`src/lib/ats-grounding.ts` *(nuevo)*** integrado en **`src/lib/gemini.ts`**:
     - Descarta empleadores/proyectos no presentes en `MasterProfile` y restaura ubicación real del candidato y `role: ""` cuando el proyecto original no tenía rol asignado.
     - Revierte automáticamente cualquier viñeta donde el LLM introduzca cifras numéricas inexistentes en el `MasterProfile` o en el contexto declarado por el usuario.
     - Filtra `TailoredCV.skills` contra el corpus real del perfil + adiciones confirmadas (evitando que conceptos de la oferta como `ETL/ELT` o `Data Cleaning` se cuelen sin respaldo), corrige el typo `PostgresSQL` → `PostgreSQL` y etiqueta honestamente habilidades en aprendizaje (`(nociones)` / `(foundational)`).
     - En perfiles tempranos (`<= 2` experiencias laborales), preserva proyectos diferenciadores (ej. contribución al *Linux Kernel* y *Constant Digitales*) para evitar podas destructivas en modo de 1 página.
   - **`src/lib/skills/resume-ats-optimizer.ts`**: Eliminada la afirmación sin respaldo del *"75% de rechazo"*, redefinidas las 2–4 menciones como **tope máximo anti-stuffing** (nunca meta), y prohibida la distorsión semántica de métricas (ej. convertir tiempos de atención comercial en latencia de queries SQL).

3. **`84b57e8` — Sugerencias con evidencia del Perfil Maestro y niveles de dominio por habilidad (`H4`)**
   - **`detectSkillBridges` (`src/lib/ats-matcher.ts`)**: Detecta puentes entre brechas de la oferta y herramientas reales del perfil (ej. `Agentic AI` respaldado por `Codex, Antigravity, OpenCode`, o `GCP` con base cloud en `AWS`) y los muestra en un grupo destacado con la evidencia exacta del perfil.
   - **`src/components/TailoredCvWorkspace.tsx`**, **`src/pages/api/tailor/[id]/refine.ts`**, **`src/lib/gemini.ts`**: Reemplazado el chip binario sí/no por un selector accesible de 3 niveles:
     - **No lo conozco** *(por defecto — jamás entra al CV ni al perfil)*,
     - **En aprendizaje** *(se guarda en `MasterProfile.learningSkills`, suma en deseables y se etiqueta como nociones/foundational en el CV)*,
     - **Lo uso** *(entra a `MasterProfile.skills` como dominio activo)*.

4. **`f16d44f` — Diff real contra el Perfil Maestro en el idioma de la UI y bloque *"Antes de postular"* (`H1`, `H6`, `H7`)**
   - **`src/lib/cv-diff.ts` *(nuevo)*** y **`src/pages/tailor/[id].astro`**: El workspace recibe `masterProfile` y `jobDescription` y calcula en código un resumen verificable de cambios **siempre en el idioma activo de la interfaz (`es` / `en`)** — incluyendo titular ajustado, summary reformulado, reordenamiento de cargos, conteo de viñetas adaptadas, proyectos/estudios omitidos o *"Sin cambios necesarios"* cuando coinciden — más un interruptor para **resaltar cambios directamente sobre la hoja de vista previa**.
   - **Bloque *"Antes de postular"* (`buildPreApplyWarnings`)**: Separado del score ATS, advierte restricciones prácticas como modalidad híbrida/presencial en otro país (ej. *Porto / Lisbon, Portugal* frente a *Los Ángeles, Biobío, Chile*), exigencia explícita de idioma del CV (*"We will only consider CVs in English"*), autorización laboral y ofertas vencidas (incluyendo heurísticas retrocompatibles para corridas guardadas previamente en BD).

5. **`54496aa` — Corrección de anchos en `.cv-preview` y mejoras puntuales en `job-scraper.ts` (`H9`, `H8`)**
   - **`src/styles/app.css`**: Añadido `width: 100%; max-width: none;` en `.cv-preview__section h3` y `max-width: none` en `.cv-preview p`, corrigiendo el corte al ~60% (`36ch` / `65ch` heredados de `base.css`) para igualar la vista previa al 100% del ancho de los exportadores PDF y DOCX.
   - **`src/lib/job-scraper.ts`**, **`src/components/JobInputForm.tsx`**, **`src/pages/api/tailor/generate.ts`**: Decodificación completa de entidades HTML nombradas y numéricas (`&rsquo;`, `&ndash;`, etc.), lectura de `validThrough` y `applicantLocationRequirements`/`jobLocation` desde JSON-LD, detección de avisos de vacante cerrada, poda de bloques *"Similar jobs"* en el fallback sin JSON-LD y detección de enlace directo al portal ATS original (Greenhouse, Lever, Workday, SmartRecruiters, Ashby, Workable).

---

## 2. Qué NO se tocó porque ya estaba bien

- **Exportadores `pdf-generator.ts` y `docx-generator.ts`**: Ya generaban texto 100% real y extraíble (`StandardFonts.Helvetica` en PDF 1.7 y `Calibri` en OOXML `.docx`), en una sola columna sin tablas ni headers/footers, con reglas divisorias de margen a margen y auto-ajuste progresivo garantizado a 1 página en PDF.
- **Seguridad multi-tenant, autenticación e infraestructura (`middleware.ts`, `r2.ts`, `supabase.ts`)**: Aislamiento por `clerk_user_id`, prefijos `users/{userId}/...` en R2 y RLS en Supabase ya cumplían todas las garantías requeridas.
- **Protección SSRF, límites de stream (`1 MB`), timeouts (`8s`) y detección anti-bot en `job-scraper.ts`**: Se mantuvieron intactos, extendiendo únicamente el posprocesamiento de entidades, metadatos JSON-LD y limpieza de fallback.
- **Tests existentes (`cv-parser.test.ts`, `exporters.test.ts`, `i18n.test.ts`)**: Conservados sin refactorizaciones innecesarias; solo se añadieron casos nuevos para cubrir los módulos y comportamientos introducidos.

---

## 3. Qué quedó pendiente / oportunidades futuras

- **Persistencia en base de datos del caché de ofertas entre distintos usuarios/sesiones**: Hoy `jobAnalysisSnapshot` se persiste dentro de `tailored_cvs.tailored_data` (garantizando determinismo total al editar o re-adaptar un CV) y se cachea en memoria del Worker por hash `SHA-256`; si en el futuro varios usuarios adaptan la misma URL en instancias frías distintas, una tabla dedicada `job_postings_cache` ahorraría esa primera llamada de análisis.
- **Re-evaluación retroactiva de corridas antiguas en `/dashboard`**: Las corridas guardadas antes de esta actualización conservan el `ats_match_score` histórico en la tabla hasta que el usuario las edita o re-adapta en `/tailor/[id]` (aunque el diff real, los puentes con evidencia del perfil y las alertas *"Antes de postular"* ya funcionan de inmediato incluso sobre corridas antiguas).
- **Detección semántica abierta de puentes poco frecuentes**: `detectSkillBridges` cubre determinísticamente ecosistemas frecuentes (agentes de código ↔ Agentic AI, BI/visualización, pipelines SQL/Python ↔ ETL, nubes equivalentes, bases cuantitativas ↔ ML); para dominios no-tech muy específicos podría complementarse opcionalmente con sugerencias del analizador de oferta.

---

## 4. Supuestos tomados

- **Pesos del score ATS determinista**: Se adoptó **75% `required` + 25% `preferred`** (y `100%` sobre el grupo disponible cuando una oferta solo declara uno de los dos), otorgando crédito completo (`1.0`) en `preferred` y parcial (`0.6`) en `required` a las habilidades marcadas como *"En aprendizaje / nociones"*, y peso **`0%`** a `context`.
- **Retrocompatibilidad sin migraciones destructivas**: Todos los campos nuevos (`learningSkills`, `atsBreakdown`, `jobConstraints`, `suggestedBridges`, `jobAnalysisSnapshot`) se almacenan dentro de las columnas `JSONB` existentes (`profiles.profile_data` y `tailored_cvs.tailored_data`) como propiedades opcionales para no romper registros existentes ni requerir downtime en Supabase.
- **Preservación de proyectos en perfiles tempranos**: Se asumió el umbral `<= 2` experiencias laborales como criterio de perfil temprano/junior para impedir que el modo de 1 página descarte proyectos propios o contribuciones open-source relevantes, delegando el ajuste fino de espacio al escalado tipográfico de `pdf-generator.ts`.
