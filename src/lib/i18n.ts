export type Locale = 'es' | 'en';

export const BRAND_NAME = 'Sastre laboral';
export const LOCALE_COOKIE = 'sl_locale';

export interface ResolvedLocale {
  locale: Locale;
  source: 'cookie' | 'header' | 'default';
}

export function normalizeLocaleTag(tag: string | null | undefined): Locale | null {
  if (!tag) return null;
  const lower = tag.trim().toLowerCase();
  if (lower === 'es' || lower.startsWith('es-') || lower.startsWith('es_')) return 'es';
  if (lower === 'en' || lower.startsWith('en-') || lower.startsWith('en_')) return 'en';
  return null;
}

export function parseCookieLocale(cookieHeader: string | null | undefined): Locale | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx < 0) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key !== LOCALE_COOKIE) continue;
    const val = decodeURIComponent(part.slice(eqIdx + 1).trim());
    return normalizeLocaleTag(val);
  }
  return null;
}

export function parseAcceptLanguage(header: string | null | undefined): Locale | null {
  if (!header) return null;

  const candidates = header
    .split(',')
    .map((raw, index) => {
      const segments = raw.trim().split(';');
      const tag = segments[0]?.trim() || '';
      let q = 1;
      for (let i = 1; i < segments.length; i++) {
        const param = segments[i].trim();
        if (param.startsWith('q=')) {
          const parsed = Number.parseFloat(param.slice(2));
          if (!Number.isNaN(parsed)) {
            q = Math.max(0, Math.min(1, parsed));
          }
        }
      }
      return { tag, q, index };
    })
    .filter((item) => item.tag.length > 0 && item.q > 0)
    .sort((a, b) => (b.q !== a.q ? b.q - a.q : a.index - b.index));

  for (const candidate of candidates) {
    const matched = normalizeLocaleTag(candidate.tag);
    if (matched) return matched;
  }

  return null;
}

export function resolveRequestLocale(request: Request): ResolvedLocale {
  const cookieLocale = parseCookieLocale(request.headers.get('cookie'));
  if (cookieLocale) {
    return { locale: cookieLocale, source: 'cookie' };
  }

  const headerLocale = parseAcceptLanguage(request.headers.get('accept-language'));
  if (headerLocale) {
    return { locale: headerLocale, source: 'header' };
  }

  return { locale: 'en', source: 'default' };
}

const MESSAGES = {
  es: {
    brand: BRAND_NAME,
    slogan: 'CVs a medida',
    meta: {
      defaultDescription:
        'Sube tus CVs una sola vez, pega cualquier oferta laboral y deja que el Sastre Laboral haga tus currículums a medida en PDF y DOCX.',
      homeTitle: 'Sastre laboral: CVs a medida en PDF y DOCX',
      dashboardTitle: 'Panel: Sastre laboral',
      profileTitle: 'Perfil maestro: Sastre laboral',
      tailorTitle: 'Adaptar CV: Sastre laboral',
      tailoredDocSuffix: 'CV a medida | Sastre laboral',
      signInTitle: 'Iniciar sesión: Sastre laboral',
      signUpTitle: 'Crear cuenta: Sastre laboral',
    },
    layout: {
      skipToContent: 'Saltar al contenido',
      homeAria: 'Inicio de Sastre laboral',
      primaryNavAria: 'Navegación principal',
      mobileNavAria: 'Navegación móvil',
      navDashboard: 'Panel',
      navProfile: 'Perfil maestro',
      navTailor: 'Adaptar CV',
      navTailorLocked: 'Adaptar CV (completa tu perfil)',
      navHowItWorks: 'Cómo funciona',
      navFormats: 'Salidas PDF y DOCX',
      signIn: 'Entrar',
      footerCopy:
        'Documentos ATS de una sola columna creados a partir de tu trayectoria real, listos en PDF y DOCX.',
      footerHome: 'Inicio',
      footerDashboard: 'Panel',
      footerProfile: 'Perfil maestro',
      footerTailor: 'Adaptar CV',
    },
    theme: {
      lightLabel: 'Papel claro',
      darkLabel: 'Papel oscuro',
      switchToLight: 'Cambiar a modo claro',
      switchToDark: 'Cambiar a modo oscuro',
    },
    langToggle: {
      targetLabel: 'English',
      targetShort: 'EN',
      ariaLabel: 'Switch site language to English',
    },
    home: {
      heroTitle: 'CVs a medida.',
      heroLead:
        'Sube tus CVs una vez, pega cualquier oferta de trabajo y deja que el Sastre Laboral haga tus currículums a medida en PDF y DOCX.',
      spec1Val: 'PDF + DOCX',
      spec1Desc: 'Una sola columna limpia para portales ATS',
      spec2Val: 'Cero invención',
      spec2Desc: 'Solo hechos reales; brechas informadas aparte',
      spec3Val: 'ES / EN nativo',
      spec3Desc: 'Redactado en el idioma exacto del aviso',
      ctaOpenTailor: 'Adaptar un CV',
      ctaUploadCv: 'Subir mi CV',
      ctaHowItWorks: 'Cómo funciona',
      truthTitle: 'Logros reales para lectores ATS',
      truthLead:
        'Cada línea proviene estrictamente de tus CVs cargados, redactada en el mismo idioma del aviso laboral.',
      pipelineAria: 'Vista del proceso',
      tabAtsSheet: 'Hoja ATS',
      tabMasterRecord: 'Perfil maestro',
      tabSkillCheck: 'Control de habilidades',
      panel1Title: 'Diseño limpio de una columna',
      panel1Copy:
        'Sin tablas multicolumna ni gráficos decorativos para que Workday, Greenhouse y Lever lean cada puesto sin errores.',
      sampleHeadline: 'Ingeniera Fullstack Senior',
      sampleWorkHeading: 'Experiencia laboral',
      sampleRoleCompany: 'Ingeniera Líder, Sur Systems',
      sampleBullet:
        'Implementó almacenamiento documental en R2 y políticas de seguridad multi-tenant en PostgreSQL.',
      panel2Title: 'Unificado desde tus CVs previos',
      panel2Copy:
        'Combina PDFs en inglés, archivos DOCX en español o documentos ODT dentro de un único perfil editable.',
      sampleRolesCount: '4 cargos',
      sampleProjectsCount: '2 proyectos',
      panel3Title: 'Las brechas quedan separadas',
      panel3Copy:
        'Las herramientas que no figuran en tu historial se informan aparte en tus notas, jamás se inventan en tu CV.',
      matchedLabel: 'En tu perfil:',
      flaggedLabel: 'Informadas aparte:',
      formatsTitle: 'Dos archivos listos en cada entrega',
      colDeliverable: 'Entregable',
      colStandard: 'Estándar',
      colPurpose: 'Propósito',
      rowPdfName: 'PDF para ATS',
      rowPdfPurpose: 'Listo para portales de postulación con texto seleccionable.',
      rowDocxName: 'Documento Word',
      rowDocxPurpose: 'Editable en Microsoft Word, Google Docs y LibreOffice.',
      rowVaultName: 'Bóveda privada',
      rowVaultPurpose: 'Aislada por usuario bajo sesión autenticada.',
      stepsTitle: 'Tres pasos para exportar',
      step1Title: 'Sube tus CVs',
      step1Copy: 'Carga archivos PDF, DOCX u ODT una sola vez.',
      step2Title: 'Pega la oferta',
      step2Copy: 'Adjunta el enlace del aviso o el texto completo del puesto.',
      step3Title: 'Ajusta y descarga',
      step3Copy: 'Edita viñetas en vivo y exporta en PDF y DOCX.',
    },
    prompt: {
      cardTitle: 'Prueba con una oferta real',
      cardTag: 'PDF + DOCX',
      sampleGroupAria: 'Cargar una oferta de ejemplo',
      loadSample: 'Ejemplo:',
      samples: [
        {
          label: 'Backend en español',
          url: '',
          text: `Ingeniero/a de Software Backend Senior (Híbrido - Santiago)
Buscamos desarrollador con sólida experiencia en Node.js / TypeScript, bases de datos relacionales PostgreSQL, arquitectura serverless en Cloudflare o AWS y diseño de APIs seguras.
Requisitos:
- Modelado de datos SQL, optimización de consultas y seguridad por tenant.
- Integración con modelos de lenguaje (LLMs) mediante esquemas JSON estructurados.`,
        },
        {
          label: 'Fullstack en inglés',
          url: '',
          text: `Senior Fullstack Engineer (Remote)
We are looking for an engineer experienced with Astro, React, TypeScript, PostgreSQL (Supabase), and Cloudflare Workers + R2 object storage.
Responsibilities:
- Design low-latency SSR web applications and multi-tenant REST APIs.
- Build structured LLM workflows and document generation pipelines.
- Own database migrations, observability, and automated testing.`,
        },
      ],
      jobLinkLabel: 'Enlace de la oferta',
      jobLinkPlaceholder: 'https://boards.greenhouse.io/...',
      jobTextLabel: 'O texto de la oferta laboral',
      jobTextPlaceholder: 'Pega responsabilidades, requisitos y tecnologías del cargo...',
      onePageLabel: 'CV en una sola página',
      defaultHint: 'Respeta el idioma del aviso sin inventar habilidades.',
      validationError:
        'Pega el enlace de una oferta o al menos un par de líneas con la descripción del puesto.',
      submitButton: 'Hacer mi CV a medida',
      modalTitle: 'Crea tu cuenta para adaptar este puesto',
      modalSub:
        'Guardamos tu oferta. Regístrate para subir tu CV base una vez y descargar las versiones PDF y DOCX a medida.',
      modalClose: 'Cerrar',
      modalCloseAria: 'Cerrar ventana de acceso',
      authTabsAria: 'Acceso a tu cuenta',
      tabSignUp: 'Crear cuenta',
      tabSignIn: 'Iniciar sesión',
      fallbackSignUp: 'Registrarme ahora',
      fallbackSignIn: 'Iniciar sesión',
    },
    dashboard: {
      heading: 'Taller de CVs',
      leadReady:
        'Tu perfil maestro está listo. Crea un nuevo CV a medida o descarga tus postulaciones anteriores.',
      leadOnboarding:
        'Paso 1: Sube al menos un CV para armar tu perfil maestro antes de adaptar postulaciones.',
      editProfile: 'Editar perfil',
      createProfile: 'Crear perfil',
      tailorCv: 'Adaptar CV',
      configCheck: 'Revisión de conexión:',
      dbUnavailable: 'Conexión a la base de datos no disponible.',
      onboardingBannerTitle: 'Paso inicial requerido',
      onboardingStepTag: 'Paso 01 / 02',
      onboardingHeading: 'Arma tu perfil maestro primero',
      onboardingCopy:
        'Sube tu CV actual en formato PDF, DOCX u ODT. Extraemos tu experiencia laboral, estudios y habilidades en un perfil maestro verificado para confeccionar cada postulación.',
      uploadCvCta: 'Subir mi CV',
      applicationsHeading: 'Postulaciones a medida',
      runsLabel: 'Entregas:',
      sourceCvsLabel: 'CVs base:',
      emptyReady:
        'Aún no has generado CVs a medida. Abre Adaptar CV para pegar un enlace o descripción de oferta.',
      emptyIncomplete:
        'Aún no has generado CVs a medida. Completa primero tu perfil maestro para comenzar.',
      colRole: 'Cargo y empresa',
      colMatch: 'Ajuste ATS',
      colLang: 'Idioma',
      colActions: 'Descargas y edición',
      editAction: 'Editar',
      onePageBadge: '1 pág.',
    },
    profile: {
      heading: 'Perfil maestro',
      lead: 'Sube uno o más CVs para consolidar tu trayectoria y luego revisa o guarda tus datos.',
      dbErrorPrefix: 'Error de base de datos:',
      loadErrorFallback: 'No se pudo cargar tu perfil.',
      savedPromptBannerStrong: 'Tu oferta está guardada.',
      savedPromptBannerBody:
        'Sube un CV abajo (o completa y guarda tus datos) para habilitar el sastre y continuar de inmediato.',
      uploadTitle: 'Subir CVs existentes para unificar',
      uploadTag: 'PDF, DOCX, ODT',
      uploadCopy:
        'Carga uno o varios CVs. Los archivos originales se guardan en privado y consolidamos cada cargo, proyecto y habilidad en tu perfil maestro.',
      uploadingBtn: 'Extrayendo datos del CV…',
      selectFilesBtn: 'Seleccionar archivos CV',
      openTailorBtn: 'Ir a Adaptar CV',
      uploadingStatus: 'Subiendo CV de forma segura y extrayendo tu historial profesional…',
      mergedContinueStatus: 'CV integrado a tu perfil maestro. Abriendo tu oferta guardada…',
      mergedStatus: 'CV extraído e integrado en tu perfil maestro.',
      uploadFailed: 'Error al subir el archivo.',
      uploadedListAria: 'Archivos CV cargados',
      recordHeading: 'Registro de trayectoria',
      recordCopy:
        'Revisa o afina cualquier campo extraído. Cada CV a medida se construye únicamente con estos datos reales.',
      badgeReady: 'Listo para adaptar',
      badgeIncomplete: 'Requiere nombre, correo y experiencia',
      savingBtn: 'Guardando…',
      saveBtn: 'Guardar perfil',
      savingStatus: 'Guardando perfil maestro…',
      savedStatus: 'Perfil maestro guardado.',
      saveFailed: 'No se pudo guardar el perfil.',
      fullName: 'Nombre completo',
      headline: 'Titular profesional actual',
      email: 'Correo electrónico',
      phone: 'Teléfono',
      location: 'Ubicación',
      linkedin: 'URL de LinkedIn o portafolio',
      summary: 'Resumen profesional base',
      skills: 'Habilidades (separadas por comas)',
      certifications: 'Certificaciones (separadas por comas)',
      experienceHeading: 'Experiencia laboral',
      addRole: 'Agregar cargo',
      emptyExperience: 'Aún no hay cargos registrados. Sube un CV arriba o agrega un cargo manualmente.',
      roleTitle: 'Cargo o puesto',
      company: 'Empresa',
      startDate: 'Inicio (ej. 2022-03)',
      endDate: 'Término (ej. 2025-11)',
      endDateCurrentPlaceholder: 'Actualidad',
      currentRole: 'Trabajo actual',
      highlights: 'Logros principales (una viñeta por línea)',
      removeRole: 'Quitar cargo',
      educationHeading: 'Educación',
      addEducation: 'Agregar estudio',
      emptyEducation: 'Aún no hay estudios registrados. Puedes agregar tu formación académica aquí.',
      institution: 'Institución',
      degree: 'Título o grado',
      fieldOfStudy: 'Área de estudio',
      eduStartDate: 'Año inicio',
      eduEndDate: 'Año término',
      removeEducation: 'Quitar estudio',
    },
    tailor: {
      heading: 'Haz tu CV a medida',
      lead: 'Pega el enlace del aviso o el texto completo de la oferta para generar tus archivos PDF y DOCX optimizados para ATS.',
      reviewProfile: 'Revisar perfil maestro',
      cardTitle: 'Especificación de la oferta objetivo',
      cardTag: 'ATS una columna',
      urlLabel: 'Enlace del aviso (Greenhouse, Lever, portales públicos)',
      urlPlaceholder: 'https://...',
      readingUrlBtn: 'Leyendo enlace…',
      extractUrlBtn: 'Extraer del enlace',
      roleLabel: 'Cargo objetivo (se detecta solo si queda vacío)',
      rolePlaceholder: 'Ingeniero/a Backend Senior',
      companyLabel: 'Empresa (opcional)',
      companyPlaceholder: 'Cordillera Labs',
      descLabel: 'Texto completo de la oferta laboral',
      descPlaceholder:
        'Pega aquí la descripción completa del puesto (responsabilidades, requisitos, tecnologías). El idioma del CV coincidirá automáticamente con el del aviso...',
      onePageLabel: 'Hacer CV de una sola página',
      onePageHint:
        'Prioriza y condensa tus cargos y logros más relevantes para ajustar el CV exactamente a 1 página.',
      defaultHint: 'Genera tanto un PDF listo para enviar como un archivo editable de Word (.docx).',
      loadedDraftNotice: 'Cargamos tu oferta guardada. Revísala abajo y genera tu CV a medida.',
      emptyUrlError: 'Pega primero la URL de una oferta laboral.',
      readingNotice: 'Leyendo la página de la oferta…',
      extractedNotice: 'Datos extraídos del enlace. Puedes editar cualquier texto antes de generar.',
      extractedExpiredNotice:
        'Datos extraídos, pero la oferta parece haber expirado o cerrado postulaciones.',
      originalAtsLinkLabel: 'Portal directo detectado:',
      extractFallbackError:
        'No pudimos leer ese enlace automáticamente. Pega el texto de la oferta directamente abajo.',
      networkUrlError: 'Error de red al consultar el enlace. Pega la descripción del cargo abajo.',
      fetchingBeforeGenerate: 'Consultando enlace de la oferta antes de confeccionar el CV…',
      blockedSiteError:
        'Este portal bloquea la lectura automática. Copia y pega el texto del aviso abajo.',
      minCharsError:
        'Pega al menos 40 caracteres de la oferta laboral para adaptar tu CV con precisión.',
      generatingNotice: 'Confeccionando tu CV a medida y generando archivos PDF + DOCX para ATS…',
      generatingBtn: 'Generando PDF y DOCX a medida…',
      generateBtn: 'Generar CV a medida',
      tailorFailed: 'No se pudo generar el CV a medida.',
    },
    workspace: {
      heading: 'Vista previa y descarga',
      lead: 'Afina cualquier viñeta o habilidad en vivo y descarga tus archivos PDF y DOCX de una sola columna.',
      tailorAnother: 'Adaptar otra oferta',
      atsMatch: 'Ajuste ATS',
      atsMeterAria: 'Progreso del escaneo ATS de 0 a 100 por ciento',
      atsTargetHint: 'Meta recomendada: 80%+',
      onePageBadge: '1 página',
      onePageToggle: 'Ajustar exportación a una sola página',
      highlightDiffToggle: 'Resaltar cambios en vista previa',
      atsNotesLabel: 'Cambios reales respecto a tu Perfil Maestro:',
      preApplyTitle: 'Antes de postular',
      savingBtn: 'Guardando…',
      saveEditsBtn: 'Guardar cambios',
      downloadDocx: 'Descargar DOCX',
      downloadPdf: 'Descargar PDF',
      regeneratingStatus: 'Actualizando archivos PDF y DOCX…',
      savedStatus: 'Cambios guardados. Las descargas PDF y DOCX ya incluyen tu última edición.',
      saveFailed: 'No se pudieron guardar los cambios.',
      matchedLabel: 'Coincidencias de tu perfil: ',
      missingLabel: 'Ausentes en tu perfil (omitidas para mantener un CV veraz): ',
      gapCardTitle: 'Agrega las habilidades que sí tienes pero aún no habías subido a tu perfil',
      gapCardTag: 'Re-adaptar con IA',
      gapPromptLead:
        'Marca las herramientas de la oferta que realmente manejas y, si quieres, escribe brevemente dónde o cómo las aplicaste para integrarlas con contexto real en tu CV.',
      gapHonestyTip:
        'Recuerda ser fiel a las habilidades que realmente dominas: agrega solo herramientas y logros que puedas respaldar con soltura en una entrevista.',
      gapBridgesHeading: 'Sugerencias con respaldo en tu perfil',
      gapEvidencePrefix: 'Evidencia en tu perfil: ',
      gapRequiredGroup: 'Requisitos obligatorios ausentes',
      gapPreferredGroup: 'Deseables (Nice to have) ausentes',
      gapLevelNone: 'No lo conozco',
      gapLevelLearning: 'En aprendizaje',
      gapLevelProficient: 'Lo uso',
      contextEcosystemLabel: 'Ecosistema informativo del equipo (no exigido ni resta puntaje): ',
      breakdownSummary: (reqM: number, reqT: number, prefM: number, prefT: number) =>
        `Obligatorias ${reqM}/${reqT} · Deseables ${prefM}/${prefT}`,
      gapSelectAria: 'Habilidades detectadas en la oferta que aún no figuran en tu perfil',
      gapContextLabel:
        'Habilidades adicionales o contexto real (opcional: en qué cargo o proyecto las usaste)',
      gapContextPlaceholder:
        'Ej.: Usé GCP (BigQuery) y dbt en mi puesto actual para pipelines de datos, armé tableros en Power BI e implementé flujos con LLMs...',
      gapSaveToProfile: 'Guardar también estas habilidades en mi Perfil Maestro para futuras postulaciones',
      gapSubmitBtn: 'Incorporar habilidades y re-adaptar CV',
      gapSubmittingBtn: 'Re-adaptando CV y actualizando PDF + DOCX…',
      gapValidationError:
        'Selecciona al menos una habilidad de la lista o escribe las habilidades y logros que deseas incorporar.',
      gapOpenExtraBtn: 'Agregar habilidades o logros que olvidé mencionar',
      gapHideBtn: 'Ocultar asistente',
      gapSuccessWithProfile: (prevScore: number, nextScore: number) =>
        `CV re-adaptado con tus habilidades adicionales (Ajuste ATS: ${prevScore}% -> ${nextScore}%) y guardado en tu Perfil Maestro.`,
      gapSuccessCvOnly: (prevScore: number, nextScore: number) =>
        `CV re-adaptado con tus habilidades adicionales (Ajuste ATS: ${prevScore}% -> ${nextScore}%).`,
      quickEditHeading: 'Edición rápida de secciones',
      tailoredHeadline: 'Titular adaptado',
      summaryFallback: 'Resumen profesional',
      skillsFallback: 'Habilidades',
      commaSeparated: 'separadas por comas',
      experienceFallback: 'Experiencia laboral',
      bulletsSuffix: '(viñetas)',
      bulletsPerLine: 'Logros adaptados (uno por línea)',
      previewAria: 'Vista previa en vivo del documento ATS',
      present: 'Actualidad',
      degreeIn: ' en ',
      projectsFallback: 'Proyectos destacados',
      certificationsFallback: 'Certificaciones',
      languagesFallback: 'Idiomas',
      educationFallback: 'Educación',
    },
    api: {
      authRequired: 'Autenticación requerida. Inicia sesión para continuar.',
      missingProfile: 'Faltan los datos del perfil.',
      loadProfileFailed: 'No se pudo cargar el perfil.',
      saveProfileFailed: 'No se pudo guardar el perfil.',
      attachCvFile: 'Adjunta un archivo de CV válido (PDF, DOCX, ODT o TXT).',
      processCvFailed: 'No se pudo procesar el CV cargado.',
      provideJobUrl: 'Ingresa el enlace de una oferta para extraer.',
      invalidJobUrl: 'Enlace de oferta no válido.',
      minJobDescription:
        'Incluye al menos 40 caracteres de la descripción del puesto para adaptar tu CV con precisión.',
      completeProfileFirst:
        'Completa primero tu perfil maestro (sube un CV o guarda tus datos) antes de adaptar una oferta.',
      tailoredRoleFallback: 'Puesto a medida',
      generateFailed: 'No se pudo generar el CV a medida.',
      notFound: 'CV a medida no encontrado.',
      missingTailoredData: 'Faltan los datos del CV editado.',
      missingRefinementInput:
        'Selecciona al menos una habilidad o describe la experiencia adicional que deseas incorporar.',
      refineFailed: 'No se pudo re-adaptar el CV con las habilidades adicionales.',
      saveEditsFailed: 'No se pudieron guardar los cambios.',
      deleteFailed: 'No se pudo eliminar el CV.',
      urlProtocolError: 'Ingresa una URL válida que comience con https:// o http://.',
      urlHttpOnlyError: 'Solo se admiten enlaces http:// y https://.',
      urlPrivateHostError: 'No se permiten direcciones de red privada o local.',
      urlBotGate:
        'Este portal requiere iniciar sesión o verificación anti-bots. Copia y pega el texto de la oferta abajo.',
      urlExpiredJob:
        'Esta oferta laboral figura como cerrada o vencida. Si aún deseas adaptarla, pega la descripción abajo.',
      urlTooShort:
        'No se pudo leer suficiente detalle desde este enlace (la página puede cargar dinámicamente o requerir acceso). Pega el texto de la oferta abajo.',
      urlTimeout:
        'El sitio de la oferta no respondió en 8 segundos. Pega el texto del aviso directamente abajo.',
      urlBlockedStatus: (status: number) =>
        `El portal bloqueó la lectura automática (HTTP ${status}). Copia y pega el texto de la oferta abajo.`,
    },
  },
  en: {
    brand: BRAND_NAME,
    slogan: 'Tailored CVs, made to measure',
    meta: {
      defaultDescription:
        'Upload your CVs once, paste any job posting, and let Sastre Laboral craft your tailored resumes in PDF and DOCX.',
      homeTitle: 'Sastre laboral: Bespoke CVs in PDF and DOCX',
      dashboardTitle: 'Workspace: Sastre laboral',
      profileTitle: 'Master profile: Sastre laboral',
      tailorTitle: 'Tailor CV: Sastre laboral',
      tailoredDocSuffix: 'Tailored CV | Sastre laboral',
      signInTitle: 'Sign in: Sastre laboral',
      signUpTitle: 'Create account: Sastre laboral',
    },
    layout: {
      skipToContent: 'Skip to content',
      homeAria: 'Sastre laboral home',
      primaryNavAria: 'Primary navigation',
      mobileNavAria: 'Mobile navigation',
      navDashboard: 'Workspace',
      navProfile: 'Master profile',
      navTailor: 'Tailor CV',
      navTailorLocked: 'Tailor CV (complete profile first)',
      navHowItWorks: 'How it works',
      navFormats: 'PDF and DOCX outputs',
      signIn: 'Sign in',
      footerCopy:
        'Single-column ATS documents crafted strictly from your real career history, ready in PDF and DOCX.',
      footerHome: 'Home',
      footerDashboard: 'Workspace',
      footerProfile: 'Master profile',
      footerTailor: 'Tailor CV',
    },
    theme: {
      lightLabel: 'Light paper',
      darkLabel: 'Dark paper',
      switchToLight: 'Switch to light mode',
      switchToDark: 'Switch to dark mode',
    },
    langToggle: {
      targetLabel: 'Español',
      targetShort: 'ES',
      ariaLabel: 'Cambiar el idioma del sitio a Español',
    },
    home: {
      heroTitle: 'CVs tailored to measure.',
      heroLead:
        'Upload your CVs once, paste any job posting, and let Sastre Laboral craft your tailored resumes in PDF and DOCX.',
      spec1Val: 'PDF + DOCX',
      spec1Desc: 'Clean single-column layout for ATS portals',
      spec2Val: 'Zero fabrication',
      spec2Desc: 'Strictly your real history; gaps listed separately',
      spec3Val: 'Auto language',
      spec3Desc: 'Written in the exact language of the job post',
      ctaOpenTailor: 'Tailor a CV',
      ctaUploadCv: 'Upload CV',
      ctaHowItWorks: 'How it works',
      truthTitle: 'Truthful bullets for ATS parsers',
      truthLead:
        'Every line comes strictly from your uploaded CVs, written in the job post’s exact language.',
      pipelineAria: 'Pipeline view',
      tabAtsSheet: 'ATS sheet',
      tabMasterRecord: 'Master record',
      tabSkillCheck: 'Skill check',
      panel1Title: 'Single-column layout',
      panel1Copy:
        'Built without multi-column tables or graphics so Workday, Greenhouse, and Lever parse every role cleanly.',
      sampleHeadline: 'Senior Fullstack Engineer',
      sampleWorkHeading: 'Work Experience',
      sampleRoleCompany: 'Lead Engineer, Sur Systems',
      sampleBullet: 'Shipped R2 document storage and PostgreSQL tenant policies.',
      panel2Title: 'Merged from your past CVs',
      panel2Copy:
        'Combine English PDFs, Spanish DOCX files, or ODT records into one editable master profile.',
      sampleRolesCount: '4 roles',
      sampleProjectsCount: '2 projects',
      panel3Title: 'Missing skills stay separate',
      panel3Copy:
        'Unmatched tools appear in your workspace notes instead of sneaking onto your resume.',
      matchedLabel: 'Matched:',
      flaggedLabel: 'Flagged separately:',
      formatsTitle: 'Two files ready on every run',
      colDeliverable: 'Deliverable',
      colStandard: 'Standard',
      colPurpose: 'Purpose',
      rowPdfName: 'ATS PDF',
      rowPdfPurpose: 'Ready for applicant portals with selectable text.',
      rowDocxName: 'Editable Word',
      rowDocxPurpose: 'Editable in Microsoft Word, Google Docs, and LibreOffice.',
      rowVaultName: 'Private vault',
      rowVaultPurpose: 'Scoped per user behind authenticated sessions.',
      stepsTitle: 'Three steps to export',
      step1Title: 'Upload CVs',
      step1Copy: 'Drop PDF, DOCX, or ODT files once.',
      step2Title: 'Attach the job',
      step2Copy: 'Paste any job link or description text.',
      step3Title: 'Edit and download',
      step3Copy: 'Tweak bullets live and export PDF and DOCX.',
    },
    prompt: {
      cardTitle: 'Live job prompt',
      cardTag: 'PDF + DOCX',
      sampleGroupAria: 'Load a sample job post',
      loadSample: 'Sample:',
      samples: [
        {
          label: 'TypeScript role',
          url: '',
          text: `Senior Fullstack Engineer (Remote)
We are looking for an engineer experienced with Astro, React, TypeScript, PostgreSQL (Supabase), and Cloudflare Workers + R2 object storage.
Responsibilities:
- Design low-latency SSR web applications and multi-tenant REST APIs.
- Build structured LLM workflows and document generation pipelines.
- Own database migrations, observability, and automated testing.`,
        },
        {
          label: 'Oferta en español',
          url: '',
          text: `Ingeniero/a de Software Backend Senior (Híbrido - Santiago)
Buscamos desarrollador con sólida experiencia en Node.js / TypeScript, bases de datos relacionales PostgreSQL, arquitectura serverless en Cloudflare o AWS y diseño de APIs seguras.
Requisitos:
- Modelado de datos SQL, optimización de consultas y seguridad por tenant.
- Integración con modelos de lenguaje (LLMs) mediante esquemas JSON estructurados.`,
        },
      ],
      jobLinkLabel: 'Job link',
      jobLinkPlaceholder: 'https://boards.greenhouse.io/...',
      jobTextLabel: 'Or job description text',
      jobTextPlaceholder: 'Paste responsibilities and required skills...',
      onePageLabel: 'One-page CV',
      defaultHint: 'Matches job language without inventing skills.',
      validationError:
        'Paste a job posting link or at least a couple of lines from the job description.',
      submitButton: 'Tailor my CV',
      modalTitle: 'Create your account to tailor this role',
      modalSub:
        'Your job prompt is saved. Sign up to upload your base CV once and download your bespoke PDF and DOCX files.',
      modalClose: 'Close',
      modalCloseAria: 'Close registration window',
      authTabsAria: 'Account access',
      tabSignUp: 'Create account',
      tabSignIn: 'Sign in',
      fallbackSignUp: 'Register now',
      fallbackSignIn: 'Sign in',
    },
    dashboard: {
      heading: 'Workspace',
      leadReady:
        'Your Master Profile is ready. Tailor a new application or download previous runs.',
      leadOnboarding:
        'Step 1: Upload at least one CV to build your Master Profile before tailoring.',
      editProfile: 'Edit profile',
      createProfile: 'Create profile',
      tailorCv: 'Tailor CV',
      configCheck: 'Connection check:',
      dbUnavailable: 'Database connection unavailable.',
      onboardingBannerTitle: 'Onboarding step required',
      onboardingStepTag: 'Step 01 / 02',
      onboardingHeading: 'Build your Master Profile first',
      onboardingCopy:
        'Upload your existing CV in PDF, DOCX, or ODT format. We extract your work history, education, and skills into one truthful Master Profile so you can start tailoring.',
      uploadCvCta: 'Upload CV',
      applicationsHeading: 'Tailored applications',
      runsLabel: 'Runs:',
      sourceCvsLabel: 'Source CVs:',
      emptyReady:
        'No tailored CVs generated yet. Open Tailor CV to paste a job link or description.',
      emptyIncomplete:
        'No tailored CVs generated yet. Complete your Master Profile first to start tailoring.',
      colRole: 'Role & company',
      colMatch: 'ATS match',
      colLang: 'Language',
      colActions: 'Downloads & edit',
      editAction: 'Edit',
      onePageBadge: '1 page',
    },
    profile: {
      heading: 'Master profile',
      lead: 'Upload one or more CVs to populate your career record, then review and save.',
      dbErrorPrefix: 'Database error:',
      loadErrorFallback: 'Failed to load profile.',
      savedPromptBannerStrong: 'Your job prompt is ready.',
      savedPromptBannerBody:
        'Upload a CV below (or save your details) to unlock tailoring and continue right away.',
      uploadTitle: 'Upload existing CVs to merge',
      uploadTag: 'PDF, DOCX, ODT',
      uploadCopy:
        'Drop one or multiple CVs. Originals are stored privately and every role, project, and skill is merged into your Master Profile below.',
      uploadingBtn: 'Extracting CV details…',
      selectFilesBtn: 'Select CV files',
      openTailorBtn: 'Open Tailor CV',
      uploadingStatus: 'Uploading CV securely and extracting your career history…',
      mergedContinueStatus: 'CV merged into your Master Profile. Opening your saved job prompt…',
      mergedStatus: 'CV extracted and merged into your Master Profile.',
      uploadFailed: 'Upload failed.',
      uploadedListAria: 'Uploaded CV files',
      recordHeading: 'Master profile record',
      recordCopy:
        'Review or refine any extracted field. Every tailored CV draws strictly from these facts.',
      badgeReady: 'Tailor ready',
      badgeIncomplete: 'Needs name, email & experience',
      savingBtn: 'Saving…',
      saveBtn: 'Save profile',
      savingStatus: 'Saving Master Profile…',
      savedStatus: 'Master Profile saved.',
      saveFailed: 'Save failed.',
      fullName: 'Full name',
      headline: 'Current headline',
      email: 'Email address',
      phone: 'Phone',
      location: 'Location',
      linkedin: 'LinkedIn or portfolio URL',
      summary: 'Base professional summary',
      skills: 'Skills (comma-separated)',
      certifications: 'Certifications (comma-separated)',
      experienceHeading: 'Work experience',
      addRole: 'Add role',
      emptyExperience: 'No roles added yet. Upload a CV above or add a role manually.',
      roleTitle: 'Role title',
      company: 'Company',
      startDate: 'Start date (e.g. 2022-03)',
      endDate: 'End date (e.g. 2025-11)',
      endDateCurrentPlaceholder: 'Present',
      currentRole: 'Current role',
      highlights: 'Key achievements (one bullet per line)',
      removeRole: 'Remove role',
      educationHeading: 'Education',
      addEducation: 'Add education',
      emptyEducation: 'No education entries yet. Add your academic background here.',
      institution: 'Institution',
      degree: 'Degree',
      fieldOfStudy: 'Field of study',
      eduStartDate: 'Start year',
      eduEndDate: 'End year',
      removeEducation: 'Remove education',
    },
    tailor: {
      heading: 'Tailor your CV',
      lead: 'Attach a job posting link or paste the job description text to generate ATS-proof PDF and DOCX files.',
      reviewProfile: 'Review Master profile',
      cardTitle: 'Target job specification',
      cardTag: 'ATS single-column',
      urlLabel: 'Job posting link (Greenhouse, Lever, public boards)',
      urlPlaceholder: 'https://...',
      readingUrlBtn: 'Reading link…',
      extractUrlBtn: 'Extract from link',
      roleLabel: 'Role title (auto-detected if blank)',
      rolePlaceholder: 'Senior Backend Engineer',
      companyLabel: 'Company name (optional)',
      companyPlaceholder: 'Cordillera Labs',
      descLabel: 'Job application body text',
      descPlaceholder:
        'Paste the full job description here (responsibilities, stack, requirements). Output language matches automatically...',
      onePageLabel: 'Build a one-page CV',
      onePageHint:
        'Curates and condenses your most relevant roles and bullets so the exported CV fits strictly on 1 page.',
      defaultHint: 'Generates both a printable PDF and an editable Word (.docx) file.',
      loadedDraftNotice: 'Loaded your saved job prompt. Review it below and generate your tailored CV.',
      emptyUrlError: 'Paste a job posting URL first.',
      readingNotice: 'Reading job posting page…',
      extractedNotice: 'Extracted job details from link. You can edit any text before tailoring.',
      extractedExpiredNotice:
        'Extracted job details, though this posting appears closed or past its deadline.',
      originalAtsLinkLabel: 'Direct ATS link detected:',
      extractFallbackError:
        'Could not read that job link automatically. Paste the job description text directly below.',
      networkUrlError: 'Network error while reading URL. Paste the job description below instead.',
      fetchingBeforeGenerate: 'Fetching job link before tailoring…',
      blockedSiteError:
        'This job site blocks automated fetching. Paste the job description text below.',
      minCharsError:
        'Paste at least 40 characters of the job application text so your CV can be tailored accurately.',
      generatingNotice: 'Tailoring your CV and generating ATS-proof PDF + DOCX files…',
      generatingBtn: 'Generating tailored PDF & DOCX…',
      generateBtn: 'Generate tailored CV',
      tailorFailed: 'Tailoring failed.',
    },
    workspace: {
      heading: 'Tailored CV preview & export',
      lead: 'Fine-tune any bullet or skill below, then download your single-column PDF and DOCX files.',
      tailorAnother: 'Tailor another job',
      atsMatch: 'ATS match',
      atsMeterAria: 'ATS scan match score from 0 to 100 percent',
      atsTargetHint: 'Recommended target: 80%+',
      onePageBadge: '1 page',
      onePageToggle: 'Fit exported CV onto a single page',
      highlightDiffToggle: 'Highlight changes in preview',
      atsNotesLabel: 'Actual changes vs. your Master Profile:',
      preApplyTitle: 'Before applying',
      savingBtn: 'Saving…',
      saveEditsBtn: 'Save edits',
      downloadDocx: 'Download DOCX',
      downloadPdf: 'Download PDF',
      regeneratingStatus: 'Updating PDF and DOCX files…',
      savedStatus: 'Saved. Both PDF and DOCX downloads reflect your latest edits.',
      saveFailed: 'Save failed.',
      matchedLabel: 'Matched from your profile: ',
      missingLabel: 'Not in your profile (left out to keep CV truthful): ',
      gapCardTitle: 'Add the skills you have that aren’t in your profile yet',
      gapCardTag: 'AI re-tailor',
      gapPromptLead:
        'Select any flagged job skills you actually possess and optionally add a brief note on where or how you used them so the AI weaves them truthfully into your CV.',
      gapHonestyTip:
        'Remember to stay faithful to the skills you truly know—only add tools and experience you can confidently back up in an interview.',
      gapBridgesHeading: 'Suggestions backed by your profile',
      gapEvidencePrefix: 'Profile evidence: ',
      gapRequiredGroup: 'Missing required skills',
      gapPreferredGroup: 'Missing nice-to-have skills',
      gapLevelNone: 'Don’t know it',
      gapLevelLearning: 'Learning / basic',
      gapLevelProficient: 'I use it',
      contextEcosystemLabel: 'Team ecosystem context (informational, does not penalize score): ',
      breakdownSummary: (reqM: number, reqT: number, prefM: number, prefT: number) =>
        `Required ${reqM}/${reqT} · Preferred ${prefM}/${prefT}`,
      gapSelectAria: 'Job skills not yet listed in your profile',
      gapContextLabel:
        'Additional skills or real context (optional: which role or project you used them in)',
      gapContextPlaceholder:
        'E.g., Used GCP (BigQuery) and dbt in my current role for analytics pipelines, built Power BI dashboards, and shipped LLM workflows...',
      gapSaveToProfile: 'Also save these skills to my Master Profile for future applications',
      gapSubmitBtn: 'Add skills & re-tailor CV',
      gapSubmittingBtn: 'Re-tailoring CV and updating PDF + DOCX…',
      gapValidationError:
        'Select at least one skill above or describe the additional skills and experience you want to add.',
      gapOpenExtraBtn: 'Add skills or achievements I forgot to mention',
      gapHideBtn: 'Hide prompt',
      gapSuccessWithProfile: (prevScore: number, nextScore: number) =>
        `Re-tailored CV with your added skills (ATS match: ${prevScore}% -> ${nextScore}%) and updated your Master Profile.`,
      gapSuccessCvOnly: (prevScore: number, nextScore: number) =>
        `Re-tailored CV with your added skills (ATS match: ${prevScore}% -> ${nextScore}%).`,
      quickEditHeading: 'Quick-edit sections',
      tailoredHeadline: 'Tailored headline',
      summaryFallback: 'Summary',
      skillsFallback: 'Skills',
      commaSeparated: 'comma-separated',
      experienceFallback: 'Experience',
      bulletsSuffix: 'bullets',
      bulletsPerLine: 'Tailored bullets (one per line)',
      previewAria: 'Live ATS document preview',
      present: 'Present',
      degreeIn: ' in ',
      projectsFallback: 'Selected Projects',
      certificationsFallback: 'Certifications',
      languagesFallback: 'Languages',
      educationFallback: 'Education',
    },
    api: {
      authRequired: 'Authentication required. Please sign in.',
      missingProfile: 'Missing profile payload.',
      loadProfileFailed: 'Failed to load profile.',
      saveProfileFailed: 'Failed to save profile.',
      attachCvFile: 'Attach a CV file (PDF, DOCX, ODT, or TXT).',
      processCvFailed: 'Failed to process uploaded CV.',
      provideJobUrl: 'Provide a job URL to extract.',
      invalidJobUrl: 'Invalid job URL.',
      minJobDescription:
        'Provide at least 40 characters of the job description so your CV can be tailored accurately.',
      completeProfileFirst:
        'Complete your Master Profile first (upload a CV or fill in your details) before tailoring.',
      tailoredRoleFallback: 'Tailored Role',
      generateFailed: 'Failed to generate tailored CV.',
      notFound: 'Tailored CV not found.',
      missingTailoredData: 'Missing tailoredData payload.',
      missingRefinementInput:
        'Select at least one skill or describe the additional experience you want to incorporate.',
      refineFailed: 'Failed to re-tailor CV with additional skills.',
      saveEditsFailed: 'Failed to save edits.',
      deleteFailed: 'Failed to delete tailored CV.',
      urlProtocolError: 'Enter a valid URL starting with https:// or http://.',
      urlHttpOnlyError: 'Only http:// and https:// job links are supported.',
      urlPrivateHostError: 'Private or local network URLs are not allowed.',
      urlBotGate:
        'This job board requires sign-in or bot verification. Paste the job description text below instead.',
      urlExpiredJob:
        'This job posting appears closed or no longer accepting applications. Paste the text below if you still want to tailor.',
      urlTooShort:
        'Could not read enough job details from this link (the page may load dynamically or require login). Paste the job description below.',
      urlTimeout:
        'Could not reach that job URL within 8 seconds. Paste the job description text directly below.',
      urlBlockedStatus: (status: number) =>
        `The job site blocked automated reading (HTTP ${status}). Copy and paste the job text below.`,
    },
  },
} as const;

export type Messages = (typeof MESSAGES)[Locale];

export function getMessages(locale: Locale): Messages {
  return MESSAGES[locale];
}
