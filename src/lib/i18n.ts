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
        'Adapta tu CV ATS para Chile con enlaces de Get on Board, Chiletrabajos, BNE o Buk sin inventar habilidades. Descarga gratis en PDF y Word (.docx).',
      homeTitle: 'CV ATS para Chile en PDF y DOCX | Sastre laboral Beta',
      ogImageAlt: 'Sastre laboral Beta: CVs a medida para filtros ATS en Chile en PDF y Word',
      dashboardTitle: 'Panel: Sastre laboral Beta',
      profileTitle: 'Perfil maestro: Sastre laboral Beta',
      tailorTitle: 'Adaptar CV: Sastre laboral Beta',
      tailoredDocSuffix: 'CV a medida | Sastre laboral',
      signInTitle: 'Iniciar sesión: Sastre laboral',
      signUpTitle: 'Crear cuenta: Sastre laboral',
    },
    layout: {
      betaBadge: 'Beta',
      skipToContent: 'Saltar al contenido',
      homeAria: 'Inicio de Sastre laboral',
      primaryNavAria: 'Navegación principal',
      mobileNavAria: 'Navegación móvil',
      navDashboard: 'Panel',
      navProfile: 'Perfil maestro',
      navTailor: 'Adaptar CV',
      navTailorLocked: 'Adaptar CV (completa tu perfil)',
      navHowItWorks: 'Cómo funciona',
      navChile: 'Portales Chile',
      navWhySastre: 'Comparativa',
      navFormats: 'Salidas PDF y DOCX',
      navPricing: 'Acceso Beta',
      navFaq: 'Preguntas',
      signIn: 'Entrar',
      footerCopy:
        'Documentos ATS de una sola columna creados estrictamente a partir de tu trayectoria real, listos en PDF y DOCX.',
      footerPrivacyPledge:
        'Tus datos solo se usan para operar la herramienta. No vendemos ni cedemos tus CVs.',
      footerGroupProduct: 'Producto',
      footerGroupApp: 'Aplicación',
      footerGroupLegal: 'Legal',
      footerNavAria: 'Enlaces del pie de página',
      footerHome: 'Inicio',
      footerEnglish: 'English',
      footerDashboard: 'Panel',
      footerProfile: 'Perfil maestro',
      footerTailor: 'Adaptar CV',
      footerTerms: 'Términos y condiciones',
      footerPrivacy: 'Política de privacidad',
      footerCopyright: '© 2026 Sastre laboral',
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
      heroTitle: 'CVs a medida para postular en Chile.',
      heroLead:
        'Sube tus CVs una vez, pega una oferta de Get on Board, Chiletrabajos, BNE o Buk y deja que el Sastre Laboral haga tus currículums a medida en PDF y DOCX.',
      ctaOpenTailor: 'Adaptar un CV',
      ctaUploadCv: 'Subir mi CV gratis',
      ctaHowItWorks: 'Ver motor ATS',
      ctaPricing: 'Acceso Beta',
      truthTitle: 'Un motor ATS verificable, línea por línea',
      truthLead:
        'Cada postulación se construye solo con hechos de tu Perfil Maestro, en el idioma del aviso y con auditoría automática antes de enviar.',
      pipelineAria: 'Inspección del motor de adaptación ATS',
      carouselPause: 'Pausar',
      carouselResume: 'Reanudar',
      carouselPauseAria: 'Pausar rotación automática de vistas',
      carouselResumeAria: 'Reanudar rotación automática de vistas',
      tabAtsSheet: 'Hoja ATS y diff',
      tabAtsScore: 'Score ATS real',
      tabSkillCheck: 'Puentes y brechas',
      tabMasterRecord: 'Antes de postular',
      panel1Title: 'Una columna limpia + diff real contra tu CV base',
      panel1Copy:
        'Sin tablas multicolumna ni gráficos que rompan Workday, Greenhouse, Lever, Buk o AIRA. Ves exactamente qué cambió respecto a tu Perfil Maestro antes de descargar.',
      sampleHeadline: 'Ingeniera Backend & Datos Senior',
      sampleWorkHeading: 'Experiencia laboral',
      sampleRoleCompany: 'Ingeniera Líder, Sur Systems',
      sampleBullet1:
        'Diseñó servicios multi-tenant en TypeScript y PostgreSQL con almacenamiento documental privado en R2.',
      sampleBullet2:
        'Redujo tiempos de consulta crítica de 840 ms a 190 ms mediante índices compuestos y particionado.',
      diffSummaryTitle: 'Cambios verificados frente al Perfil Maestro',
      diffBadge1: 'Titular alineado al cargo objetivo',
      diffBadge2: '2 viñetas priorizadas por impacto SQL',
      diffBadge3: '0 métricas o herramientas inventadas',
      panelScoreTitle: 'Puntaje determinista sin castigos artificiales',
      panelScoreCopy:
        'Separamos requisitos obligatorios (75% del puntaje) de deseables (25%). Las herramientas mencionadas solo como contexto informativo del equipo no restan puntos ni inflan brechas.',
      scoreDemoValue: '86%',
      scoreDemoBreakdown: 'Obligatorias 6/7 · Deseables 3/4',
      scoreReqLabel: 'Obligatorias (peso 75%)',
      scoreReqItems: 'TypeScript, PostgreSQL, APIs REST, Cloud Serverless, SQL, Inglés B2+',
      scorePrefLabel: 'Deseables (peso 25%)',
      scorePrefItems: 'Cloudflare R2, Esquemas JSON LLM, Observabilidad',
      scoreCtxLabel: 'Contexto del equipo (0% penalización)',
      scoreCtxItems: 'Dataiku, Alteryx, Informatica (mención descriptiva, no exigida)',
      panel3Title: 'Puentes con evidencia real y 3 niveles honestos',
      panel3Copy:
        'Si una herramienta falta en tu CV pero tienes base equivalente, sugerimos el puente con evidencia real. Tú eliges entre No lo conozco, En aprendizaje o Lo uso.',
      bridgeSkillName: 'Pipelines ETL / Datos',
      bridgeEvidence: 'Evidencia en tu perfil: PostgreSQL + Python + automatización SQL',
      gapSkillName: 'Kubernetes',
      gapNoEvidence: 'Requisito deseable no registrado aún en tu Perfil Maestro',
      levelNone: 'No lo conozco',
      levelLearning: 'En aprendizaje',
      levelProficient: 'Lo uso',
      matchedLabel: 'En tu perfil:',
      flaggedLabel: 'Informadas aparte:',
      panel2Title: 'Unifica tus CVs previos y revisa alertas prácticas',
      panel2Copy:
        'Combina PDFs en inglés, DOCX en español u ODT en un solo Perfil Maestro y detecta restricciones críticas del aviso antes de invertir tiempo postulando.',
      sampleRolesCount: '4 cargos unificados',
      sampleProjectsCount: '2 proyectos clave',
      preApplyDemoHeading: 'Alertas detectadas antes de postular',
      preApplyDemo1: 'Idioma exigido: el aviso solicita postular con CV en inglés (adaptado automáticamente).',
      preApplyDemo2: 'Modalidad verificada: híbrido en Santiago coincide con tu ubicación actual.',
      compareTitle: 'Por qué no basta con un chat genérico ni una plantilla visual',
      compareLead:
        'Comparativa técnica entre Sastre laboral, pedirle un CV a un chat de IA y usar plantillas decorativas de dos columnas.',
      compareColCriteria: 'Criterio en selección real',
      compareColSastre: 'Sastre laboral',
      compareColChat: 'Chat de IA genérico',
      compareColTemplates: 'Plantillas de 2 columnas',
      compareRows: [
        {
          criteria: 'Lectura en Workday, Greenhouse, Lever, Buk y AIRA',
          sastre: '1 columna nativa sin tablas ni cajas flotantes',
          chat: 'Texto plano sin maquetación lista para entregar',
          templates: 'Suele mezclar columnas y perder fechas o cargos',
        },
        {
          criteria: 'Fidelidad a tu experiencia y métricas reales',
          sastre: 'Guardarraíl post-IA que revierte cifras o cargos no respaldados',
          chat: 'Tiende a exagerar logros o inventar tecnologías del aviso',
          templates: 'Manual; reescribes desde cero cada postulación',
        },
        {
          criteria: 'Evaluación de palabras clave ATS',
          sastre: 'Score determinista (75% obligatorias / 25% deseables / 0% contexto y Ley 21.015)',
          chat: 'Estimaciones subjetivas que cambian en cada intento',
          templates: 'Sin análisis de la oferta laboral',
        },
        {
          criteria: 'Adaptación de idioma (Español ↔ Inglés)',
          sastre: 'Automática según el idioma de la oferta desde un mismo perfil',
          chat: 'Requiere copiar, traducir y revisar formato cada vez',
          templates: 'Debes mantener dos o más archivos separados a mano',
        },
        {
          criteria: 'Archivos finales listos para enviar o retocar',
          sastre: 'PDF seleccionable + Word (.docx) editable al instante',
          chat: 'Requiere maquetar aparte en un procesador de texto',
          templates: 'Casi siempre solo PDF con texto fragmentado',
        },
        {
          criteria: 'Privacidad y control de tus CVs',
          sastre: 'Almacenamiento privado por cuenta, cero venta de datos y sin rastreadores',
          chat: 'Historial en chats externos con retención según el plan',
          templates: 'Suelen pedir perfil público, cookies publicitarias o cesión a terceros',
        },
      ],
      chileTitle: 'Pensado para los portales de empleo de Chile',
      chileLead:
        'Construido desde cero para los portales, sistemas ATS y reglas con las que se postula en Chile y en roles remotos bilingües.',
      chileRows: [
        {
          name: 'Lectura directa por enlace',
          detail:
            'Extrae ofertas desde Get on Board, Chiletrabajos, BNE (Bolsa Nacional de Empleo), Mipleo, Buk y AIRA, detectando comuna, región y modalidad.',
          figure: '6 portales',
        },
        {
          name: 'Listo para Trabajando.cl y Computrabajo',
          detail:
            'En portales con protección anti-bot (incluidos portales universitarios de Trabajando.cl y LinkedIn) pegas el aviso y el motor filtra “Empresa confidencial” y ruido lateral.',
          figure: 'Sin ruido',
        },
        {
          name: 'Score ATS calibrado para avisos chilenos',
          detail:
            'Cláusulas locales como Ley 21.015 (Inclusión), pretensiones de renta o Art. 22 se tratan como contexto informativo y nunca te restan puntaje.',
          figure: 'Ley 21.015',
        },
      ],
      formatsTitle: 'Dos archivos listos en cada entrega',
      colDeliverable: 'Entregable',
      colStandard: 'Estándar',
      colPurpose: 'Propósito',
      rowPdfName: 'PDF para portales ATS',
      rowPdfPurpose:
        'PDF de una sola columna con texto 100% seleccionable y opción de ajuste exacto a 1 página.',
      rowDocxName: 'Documento Word editable',
      rowDocxPurpose:
        'OOXML nativo (.docx) listo para abrir en Microsoft Word, Google Docs o LibreOffice sin perder estructura.',
      stepsTitle: 'Tres pasos desde tu CV actual hasta la descarga',
      step1Title: 'Consolida tu Perfil Maestro',
      step1Copy: 'Sube uno o varios CVs existentes en PDF, DOCX, ODT o TXT una sola vez.',
      step2Title: 'Pega el enlace o aviso',
      step2Copy:
        'Extrae enlaces de Get on Board, Chiletrabajos, BNE o Mipleo en un clic, o pega el texto desde Trabajando.cl, Computrabajo o LinkedIn.',
      step3Title: 'Revisa el diff y exporta',
      step3Copy: 'Confirma brechas reales, edita en vivo y descarga en PDF y Word (.docx).',
      pricingTitle: 'Empieza gratis en la Beta pública',
      pricingLead:
        'Prueba el flujo completo con tus postulaciones reales hoy mismo. Estamos diseñando pases temporales para búsqueda activa sin suscripciones eternas.',
      freePlanTitle: 'Acceso Beta Gratuito',
      freePlanTag: 'Disponible hoy',
      freePlanPrice: '$0',
      freePlanPeriod: 'durante la beta pública',
      freePlanDesc:
        'Todo el motor de Sastre laboral para consolidar tu trayectoria y postular con CVs verificables.',
      freePlanFeatures: [
        'Perfil Maestro unificado desde múltiples archivos PDF, DOCX, ODT o TXT',
        '5 CVs a medida completos con Score ATS determinista y diff en vivo',
        'Opción de condensación exacta a 1 página y adaptación automática ES / EN',
        'Descargas ilimitadas en PDF y Word (.docx) de tus CVs generados',
      ],
      freePlanCtaSignedOut: 'Crear cuenta gratis',
      freePlanCtaSignedIn: 'Ir a mi panel',
      proPlanTitle: 'Pase de Búsqueda Pro',
      proPlanTag: 'Próximamente',
      proPlanDesc:
        'Pensado para semanas intensas de postulación: un pase acotado sin cobros mensuales olvidados cuando ya conseguiste empleo.',
      proPlanFeatures: [
        'Volumen ampliado de CVs a medida para campañas activas de búsqueda',
        'Re-adaptaciones rápidas al incorporar nuevas habilidades y proyectos',
        'Prioridad en extracción y análisis de ofertas extensas en ES / EN',
        'Acceso anticipado y precio preferencial para usuarios de la Beta',
      ],
      faqTitle: 'Preguntas frecuentes sobre CVs y filtros ATS',
      faqLead:
        'Respuestas claras sobre cómo leen tu currículum las plataformas de selección y cómo protege Sastre laboral tu credibilidad.',
      faqItems: [
        {
          question: '¿Qué es un sistema ATS y por qué fallan muchas plantillas de dos columnas?',
          answer:
            'Plataformas como Workday, Greenhouse, Lever, SmartRecruiters o Buk extraen el texto de tu CV en orden secuencial para indexar cargos, fechas y tecnologías. Los diseños de múltiples columnas, tablas invisibles o barras gráficas suelen mezclar líneas de distintas secciones, haciendo que el reclutador vea fechas o puestos desordenados. Sastre laboral exporta siempre en una sola columna limpia con jerarquía estándar.',
        },
        {
          question: '¿Sastre laboral inventa experiencia o agrega palabras clave falsas para subir el puntaje?',
          answer:
            'No. Aplicamos un guardarraíl determinista después del modelo de lenguaje que cruza cada empleador, proyecto, habilidad y cifra numérica contra tu Perfil Maestro. Las tecnologías del aviso que no dominas nunca se infiltran en el CV: quedan separadas para que indiques honestamente si las usas, si estás aprendiéndolas (etiquetadas como nociones) o si prefieres omitirlas.',
        },
        {
          question: '¿Puedo tener mi CV base en español y postular a una oferta en inglés (o al revés)?',
          answer:
            'Sí. Puedes subir CVs previos en español, inglés o ambos para consolidar un único Perfil Maestro. Al pegar una oferta en inglés, Sastre laboral redacta automáticamente el CV adaptado, sus encabezados y viñetas en inglés; si la oferta está en español, lo genera en español.',
        },
        {
          question: '¿Por qué entrega tanto PDF como Microsoft Word (.docx) en cada postulación?',
          answer:
            'El archivo PDF con texto seleccionable asegura que cualquier portal o reclutador vea exactamente la misma maquetación (incluyendo el modo de 1 página exacta). El archivo .docx nativo te permite hacer retoques de último minuto en Word, Google Docs o LibreOffice y cumplir con portales que exigen formato Word.',
        },
        {
          question: '¿Qué incluye el Acceso Beta Gratuito y qué pasa al usar mis 5 CVs?',
          answer:
            'Crear tu cuenta y consolidar tu Perfil Maestro es gratis e incluye 5 CVs a medida completos. Los CVs que ya generaste siguen siendo tuyos siempre: puedes editarlos manualmente y descargarlos en PDF o DOCX cuantas veces quieras sin consumir cupo. Si necesitas más adaptaciones, podrás anotarte con prioridad para el próximo Pase de Búsqueda Pro.',
        },
        {
          question: '¿Qué pasa con mis CVs y datos personales? ¿Los venden o comparten con terceros?',
          answer:
            'No vendemos ni cedemos tus CVs a reclutadores, bolsas de empleo ni anunciantes. Tus archivos se guardan de forma privada y aislada bajo tu cuenta (sin enlaces públicos ni rastreadores publicitarios) y solo se procesan para generar tus adaptaciones. Puedes editar tu perfil, eliminar CVs o cerrar tu cuenta cuando quieras; el detalle técnico completo está en nuestra Política de privacidad.',
        },
        {
          question: '¿Con qué portales de empleo de Chile funciona Sastre laboral?',
          answer:
            'Puedes pegar enlaces directos de Get on Board, Chiletrabajos, Mipleo, BNE (Bolsa Nacional de Empleo) y portales corporativos como Buk, AIRA, Greenhouse o Lever. En portales que bloquean lectura automática desde servidor (como Computrabajo, Trabajando.cl o LinkedIn) simplemente copias y pegas el texto del aviso: el motor detecta comuna y región, modalidad, ignora “Empresa confidencial” y no te penaliza por cláusulas como Ley 21.015 o pretensiones de renta.',
        },
      ],
    },
    waitlist: {
      heading: '¿Necesitarás más de 5 adaptaciones?',
      sub: 'Déjanos tu correo para avisarte apenas abramos el Pase de Búsqueda Pro con beneficio Beta.',
      emailLabel: 'Correo electrónico para aviso prioritario',
      emailPlaceholder: 'tu@correo.com',
      submitBtn: 'Avísame cuando salga Pro',
      oneClickBtn: 'Anotarme con mi cuenta actual',
      submittingBtn: 'Registrando interés…',
      successMsg: '¡Listo! Registramos tu interés prioritario para el Pase Pro.',
      invalidEmailError: 'Ingresa un correo electrónico válido.',
      genericError: 'No pudimos registrar tu solicitud ahora. Intenta de nuevo en unos segundos.',
      privacyHint: 'Un solo aviso cuando esté disponible. Cero spam.',
    },
    quota: {
      badgeFree: (used: number, max: number) => `Beta gratuita · ${used} / ${max} CVs usados`,
      badgePro: 'Pase Pro activo',
      limitBannerTitle: 'Alcanzaste los 5 CVs incluidos en la Beta gratuita',
      limitBannerBody:
        'Tus CVs ya creados siguen disponibles para editar texto manualmente y descargar en PDF o DOCX sin límite. Anótate abajo para recibir acceso prioritario al Pase de Búsqueda Pro.',
    },
    auth: {
      signInHeading: 'Retoma tu taller de postulaciones',
      signInLead:
        'Accede a tu Perfil Maestro, tus CVs adaptados y tus descargas en PDF y DOCX desde cualquier dispositivo.',
      signUpHeading: 'Abre tu Perfil Maestro gratis',
      signUpLead:
        'Sube tus CVs previos una sola vez y genera postulaciones a medida en la Beta gratuita (5 CVs incluidos).',
      panelSignInTitle: 'Iniciar sesión',
      panelSignUpTitle: 'Crear cuenta',
      panelSignInTag: 'PDF + DOCX',
      panelSignUpTag: 'Beta · 5 CVs',
      switchAria: 'Cambiar entre iniciar sesión y crear cuenta',
      tabSignIn: 'Iniciar sesión',
      tabSignUp: 'Crear cuenta',
      factsAria: 'Garantías de Sastre laboral',
      facts: [
        {
          label: 'Perfil Maestro único',
          detail: 'Unifica PDF, DOCX u ODT previos sin reescribir tu trayectoria.',
        },
        {
          label: 'Score ATS sin inventos',
          detail: 'Cada adaptación usa solo hechos verificados de tu perfil.',
        },
        {
          label: 'Privacidad por cuenta',
          detail: 'Tus documentos se guardan de forma aislada en Cloudflare R2.',
        },
      ],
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
      jobLinkPlaceholder: 'https://www.getonbrd.com/jobs/…',
      jobTextLabel: 'O texto de la oferta laboral',
      jobTextPlaceholder: 'Pega responsabilidades, requisitos y tecnologías del cargo...',
      onePageLabel: 'CV en una sola página',
      defaultHint: 'Respeta el idioma del aviso sin inventar habilidades.',
      validationError:
        'Pega el enlace de una oferta o al menos un par de líneas con la descripción del puesto.',
      submitButton: 'Hacer mi CV a medida',
      modalTitle: 'Crea tu cuenta para adaptar este puesto',
      modalSub:
        'Guardamos tu oferta. Regístrate en la Beta gratuita (5 CVs incluidos) para subir tu CV base una vez y descargar PDF y DOCX a medida.',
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
      emptyExperience:
        'Aún no hay cargos registrados. Sube un CV arriba o agrega un cargo manualmente.',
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
      urlLabel: 'Enlace del aviso (Get on Board, Chiletrabajos, BNE, Greenhouse, Lever…)',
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
      extractedFromBoardNotice: (board: string) =>
        `Datos extraídos desde ${board}. Puedes editar cualquier texto antes de generar.`,
      extractedNeedsReviewNotice:
        'Extracción parcial detectada: verifica que el texto de la oferta abajo esté completo antes de generar tu CV.',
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
    overlay: {
      dialogAria: 'Progreso de confección de tu CV',
      pleaseWaitHint: 'Mantén esta ventana abierta unos segundos mientras terminamos.',
      generate: {
        headerTitle: 'Sastre en trabajo',
        steps: [
          'Leyendo la oferta laboral y detectando requisitos clave…',
          'Seleccionando tu mejor perfil, cargos y logros relevantes…',
          'Alineando palabras clave ATS sin inventar habilidades…',
          'Verificando métricas y respaldo real contra tu Perfil Maestro…',
          'Maquetando tus archivos PDF y Word (.docx) en una columna…',
        ],
        successTitle: '¡Tu CV a medida está listo!',
        successSub: (score?: number) =>
          typeof score === 'number'
            ? `PDF y DOCX confeccionados con éxito · Ajuste ATS: ${Math.round(score)}%. Abriendo vista previa…`
            : 'PDF y DOCX confeccionados con éxito. Abriendo tu vista previa…',
      },
      refine: {
        headerTitle: 'Re-adaptando tu CV',
        steps: [
          'Analizando las habilidades y el contexto que agregaste…',
          'Integrando evidencia veraz en tu resumen y experiencia…',
          'Recalculando tu puntaje ATS determinista…',
          'Actualizando tus archivos descargables PDF y Word (.docx)…',
        ],
        successTitle: '¡CV re-adaptado con éxito!',
        successSub: (prevScore?: number, nextScore?: number) =>
          typeof prevScore === 'number' && typeof nextScore === 'number'
            ? `Ajuste ATS actualizado de ${Math.round(prevScore)}% a ${Math.round(nextScore)}%.`
            : 'Tus archivos PDF y DOCX ya incluyen tus nuevas habilidades.',
      },
      upload: {
        headerTitle: 'Consolidando Perfil Maestro',
        steps: [
          'Leyendo la estructura de tu documento de CV…',
          'Extrayendo experiencia laboral, estudios y habilidades…',
          'Unificando y verificando datos en tu Perfil Maestro…',
        ],
        successTitle: '¡Perfil Maestro actualizado!',
        successSub: () => 'Tu trayectoria quedó consolidada y lista para confeccionar CVs a medida.',
      },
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
      fileTooLarge: 'El archivo supera el tamaño máximo permitido de 8 MB.',
      processCvFailed: 'No se pudo procesar el CV cargado.',
      provideJobUrl: 'Ingresa el enlace de una oferta para extraer.',
      invalidJobUrl: 'Enlace de oferta no válido.',
      minJobDescription:
        'Incluye al menos 40 caracteres de la descripción del puesto para adaptar tu CV con precisión.',
      completeProfileFirst:
        'Completa primero tu perfil maestro (sube un CV o guarda tus datos) antes de adaptar una oferta.',
      freeCvLimitReached: (limit: number) =>
        `Alcanzaste los ${limit} CVs a medida incluidos en el Acceso Beta Gratuito. Tus CVs anteriores siguen listos para editar y descargar sin límite.`,
      dailyAiLimitReached:
        'Alcanzaste el límite diario de operaciones con IA para proteger el servicio. Intenta nuevamente mañana o sigue editando y descargando tus CVs existentes.',
      invalidWaitlistEmail: 'Ingresa un correo electrónico válido para registrarte en la lista Pro.',
      waitlistSaveFailed: 'No se pudo guardar tu registro en la lista Pro.',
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
      urlBoardProtected: (board: string) =>
        `${board} protege sus avisos contra lectura automática. Copia y pega el texto de la oferta directamente abajo.`,
      urlSearchListingError: (board: string) =>
        `Este enlace parece ser un listado de búsqueda de ${board}, no una oferta individual. Abre el aviso específico y pega ese enlace o copia el texto abajo.`,
    },
  },
  en: {
    brand: BRAND_NAME,
    slogan: 'Tailored CVs, made to measure',
    meta: {
      defaultDescription:
        'Tailor your ATS resume for Chile and LATAM from Get on Board, Chiletrabajos, BNE, or Buk without inventing skills. Export free in PDF and Word (.docx).',
      homeTitle: 'Tailored ATS CVs for Chile & LATAM | Sastre laboral Beta',
      ogImageAlt: 'Sastre laboral Beta: Tailored single-column ATS resumes for Chile and LATAM in PDF and Word',
      dashboardTitle: 'Workspace: Sastre laboral Beta',
      profileTitle: 'Master profile: Sastre laboral Beta',
      tailorTitle: 'Tailor CV: Sastre laboral Beta',
      tailoredDocSuffix: 'Tailored CV | Sastre laboral',
      signInTitle: 'Sign in: Sastre laboral',
      signUpTitle: 'Create account: Sastre laboral',
    },
    layout: {
      betaBadge: 'Beta',
      skipToContent: 'Skip to content',
      homeAria: 'Sastre laboral home',
      primaryNavAria: 'Primary navigation',
      mobileNavAria: 'Mobile navigation',
      navDashboard: 'Workspace',
      navProfile: 'Master profile',
      navTailor: 'Tailor CV',
      navTailorLocked: 'Tailor CV (complete profile first)',
      navHowItWorks: 'How it works',
      navChile: 'Chile boards',
      navWhySastre: 'Comparison',
      navFormats: 'PDF & DOCX outputs',
      navPricing: 'Beta access',
      navFaq: 'FAQ',
      signIn: 'Sign in',
      footerCopy:
        'Single-column ATS documents crafted strictly from your real career history, ready in PDF and DOCX.',
      footerPrivacyPledge:
        'Your data is only used to run the service. We never sell or share your resumes.',
      footerGroupProduct: 'Product',
      footerGroupApp: 'Workspace',
      footerGroupLegal: 'Legal',
      footerNavAria: 'Footer links',
      footerHome: 'Home (EN)',
      footerEnglish: 'Español',
      footerDashboard: 'Workspace',
      footerProfile: 'Master profile',
      footerTailor: 'Tailor CV',
      footerTerms: 'Terms and Conditions',
      footerPrivacy: 'Privacy Policy',
      footerCopyright: '© 2026 Sastre laboral',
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
      heroTitle: 'Tailored ATS resumes built for Chile.',
      heroLead:
        'Upload your CVs once, paste any job from Get on Board, Chiletrabajos, BNE, or Buk, and let Sastre Laboral craft your tailored resumes in PDF and DOCX.',
      ctaOpenTailor: 'Tailor a CV',
      ctaUploadCv: 'Upload my CV free',
      ctaHowItWorks: 'Inspect ATS engine',
      ctaPricing: 'Beta access',
      truthTitle: 'A verifiable ATS engine, line by line',
      truthLead:
        'Every application draws strictly from your Master Profile facts, matches the job language, and runs pre-apply checks before you submit.',
      pipelineAria: 'ATS tailoring engine inspection',
      carouselPause: 'Pause',
      carouselResume: 'Resume',
      carouselPauseAria: 'Pause automatic view rotation',
      carouselResumeAria: 'Resume automatic view rotation',
      tabAtsSheet: 'ATS sheet & diff',
      tabAtsScore: 'Real ATS score',
      tabSkillCheck: 'Skill bridges',
      tabMasterRecord: 'Before applying',
      panel1Title: 'Single-column sheet + live diff against your base CV',
      panel1Copy:
        'Built without multi-column tables or decorative charts that break Workday, Greenhouse, or Lever. Inspect every exact change against your Master Profile before downloading.',
      sampleHeadline: 'Senior Backend & Data Engineer',
      sampleWorkHeading: 'Work Experience',
      sampleRoleCompany: 'Lead Engineer, Sur Systems',
      sampleBullet1:
        'Architected multi-tenant TypeScript and PostgreSQL services with private R2 document storage.',
      sampleBullet2:
        'Cut critical SQL query latency from 840 ms to 190 ms via composite indexing and partitioning.',
      diffSummaryTitle: 'Verified edits vs. Master Profile',
      diffBadge1: 'Headline aligned to target role',
      diffBadge2: '2 bullets prioritized for SQL impact',
      diffBadge3: '0 invented metrics or unverified tools',
      panelScoreTitle: 'Deterministic scoring without artificial penalties',
      panelScoreCopy:
        'We weight required skills (75%) separately from nice-to-haves (25%). Tools mentioned purely as team ecosystem context never penalize your score or clutter your gap list.',
      scoreDemoValue: '86%',
      scoreDemoBreakdown: 'Required 6/7 · Preferred 3/4',
      scoreReqLabel: 'Required (75% weight)',
      scoreReqItems: 'TypeScript, PostgreSQL, REST APIs, Serverless Cloud, SQL, English C1',
      scorePrefLabel: 'Preferred (25% weight)',
      scorePrefItems: 'Cloudflare R2, Structured LLM JSON, Observability',
      scoreCtxLabel: 'Team context (0% penalty)',
      scoreCtxItems: 'Dataiku, Alteryx, Informatica (informational mention, not required)',
      panel3Title: 'Profile-backed bridges and honest 3-tier proficiency',
      panel3Copy:
        'When a required concept is missing verbatim but backed by adjacent tools in your history, we surface the bridge with evidence. You choose Don’t know it, Learning, or I use it.',
      bridgeSkillName: 'ETL / Data Pipelines',
      bridgeEvidence: 'Profile evidence: PostgreSQL + Python + SQL automation',
      gapSkillName: 'Kubernetes',
      gapNoEvidence: 'Preferred skill not yet listed in your Master Profile',
      levelNone: 'Don’t know it',
      levelLearning: 'Learning',
      levelProficient: 'I use it',
      matchedLabel: 'Matched:',
      flaggedLabel: 'Flagged separately:',
      panel2Title: 'Unify past CVs and catch dealbreakers before applying',
      panel2Copy:
        'Merge English PDFs, Spanish DOCX files, or ODT records into one Master Profile and surface practical job constraints before spending time on an application.',
      sampleRolesCount: '4 unified roles',
      sampleProjectsCount: '2 key projects',
      preApplyDemoHeading: 'Pre-apply checks detected automatically',
      preApplyDemo1: 'Required CV language: posting requests English CVs only (matched automatically).',
      preApplyDemo2: 'Work mode verified: remote Americas matches your declared location.',
      compareTitle: 'Why generic AI chats and two-column templates fall short',
      compareLead:
        'Technical comparison across Sastre laboral, prompting a generic AI chat, and editing visual two-column resume templates.',
      compareColCriteria: 'Hiring reality check',
      compareColSastre: 'Sastre laboral',
      compareColChat: 'Generic AI chat',
      compareColTemplates: '2-column visual templates',
      compareRows: [
        {
          criteria: 'Parsing in Workday, Greenhouse, and Lever',
          sastre: 'Native single column without tables or floating text boxes',
          chat: 'Raw text with no submission-ready document layout',
          templates: 'Often scrambles columns, dates, and job titles',
        },
        {
          criteria: 'Truthfulness to your real metrics & roles',
          sastre: 'Post-AI grounding reverts unsupported numbers or employers',
          chat: 'Prone to embellishing metrics or sneaking in unowned skills',
          templates: 'Manual—you rewrite every application from scratch',
        },
        {
          criteria: 'ATS keyword match evaluation',
          sastre: 'Deterministic score (75% required / 25% preferred / 0% context)',
          chat: 'Subjective guesses that shift on every prompt',
          templates: 'No job description analysis',
        },
        {
          criteria: 'Cross-language tailoring (Spanish ↔ English)',
          sastre: 'Automatic in the job post’s language from one unified profile',
          chat: 'Manual copy-paste, translation, and re-formatting every run',
          templates: 'Requires maintaining separate files per language',
        },
        {
          criteria: 'Ready-to-submit & editable deliverables',
          sastre: 'Selectable PDF + native editable Word (.docx) every time',
          chat: 'Requires manual typesetting in a separate editor',
          templates: 'Usually locked to PDF with fragmented text boxes',
        },
        {
          criteria: 'Privacy and control over your CVs',
          sastre: 'Private per-account storage, zero data sales, and no ad trackers',
          chat: 'External chat history with retention varying by plan',
          templates: 'Often require public profiles, ad cookies, or third-party sharing',
        },
      ],
      chileTitle: 'Built for Chilean job boards and local ATS workflows',
      chileLead:
        'Purpose-built for the job boards, ATS platforms, and hiring conventions used across Chile and bilingual remote roles.',
      chileRows: [
        {
          name: 'Direct link extraction',
          detail:
            'Reads postings directly from Get on Board, Chiletrabajos, BNE (National Employment Board), Mipleo, Buk, and AIRA, capturing comuna, region, and work mode.',
          figure: '6 boards',
        },
        {
          name: 'Ready for Trabajando.cl and Computrabajo',
          detail:
            'For bot-protected portals (including Chilean university Trabajando.cl boards and LinkedIn), paste the posting text and the engine filters “Empresa confidencial” and sidebar noise.',
          figure: 'Clean text',
        },
        {
          name: 'ATS score calibrated for Chilean postings',
          detail:
            'Local clauses like Ley 21.015 (Inclusion Law), salary expectations, or Art. 22 are classified as context so they never penalize your ATS score.',
          figure: 'Ley 21.015',
        },
      ],
      formatsTitle: 'Two files ready on every run',
      colDeliverable: 'Deliverable',
      colStandard: 'Standard',
      colPurpose: 'Purpose',
      rowPdfName: 'ATS-ready PDF',
      rowPdfPurpose:
        'Single-column PDF with 100% selectable text and optional guaranteed 1-page auto-fit.',
      rowDocxName: 'Editable Word document',
      rowDocxPurpose:
        'Native OOXML (.docx) ready for Microsoft Word, Google Docs, and LibreOffice without broken tables.',
      stepsTitle: 'Three steps from your current CV to export',
      step1Title: 'Build your Master Profile',
      step1Copy: 'Drop one or multiple PDF, DOCX, ODT, or TXT resumes once.',
      step2Title: 'Attach the target job',
      step2Copy:
        'Extract links from Get on Board, Chiletrabajos, BNE, or Mipleo in one click, or paste job text from Trabajando.cl, Computrabajo, or LinkedIn.',
      step3Title: 'Verify diff and export',
      step3Copy: 'Confirm honest skill gaps, fine-tune live, and download PDF & Word (.docx).',
      pricingTitle: 'Start free in Public Beta',
      pricingLead:
        'Test the complete workflow on real job applications today. We are building time-boxed job-search passes instead of forgotten recurring subscriptions.',
      freePlanTitle: 'Free Beta Access',
      freePlanTag: 'Available today',
      freePlanPrice: '$0',
      freePlanPeriod: 'during public beta',
      freePlanDesc:
        'Full access to the Sastre laboral engine to unify your career history and ship verifiable applications.',
      freePlanFeatures: [
        'Unified Master Profile merged from multiple PDF, DOCX, ODT, or TXT files',
        '5 complete tailored CVs with deterministic ATS score and live diff',
        'Guaranteed 1-page condensation option & automatic ES / EN matching',
        'Unlimited PDF and Word (.docx) downloads of your generated CVs',
      ],
      freePlanCtaSignedOut: 'Create free account',
      freePlanCtaSignedIn: 'Open my workspace',
      proPlanTitle: 'Pro Job-Search Pass',
      proPlanTag: 'Coming soon',
      proPlanDesc:
        'Built for active application sprints: a time-boxed pass with zero lingering monthly charges once you land your next role.',
      proPlanFeatures: [
        'Expanded tailored CV allowance for active job-hunting campaigns',
        'Fast re-tailoring as you add newly remembered skills and projects',
        'Priority extraction and analysis on long bilingual job descriptions',
        'Early access and beta-member pricing when Pro launches',
      ],
      faqTitle: 'Frequently asked questions about ATS resumes',
      faqLead:
        'Clear answers on how applicant tracking systems parse resumes and how Sastre laboral protects your credibility.',
      faqItems: [
        {
          question: 'What is an ATS and why do two-column visual resume templates fail?',
          answer:
            'Applicant Tracking Systems like Workday, Greenhouse, Lever, and SmartRecruiters parse resume text sequentially to index employers, dates, and skills. Multi-column layouts, invisible tables, and skill progress bars frequently scramble lines across columns, causing recruiters to see broken timelines or missing roles. Sastre laboral always exports a clean single-column hierarchy.',
        },
        {
          question: 'Does Sastre laboral invent experience or stuff fake keywords to inflate my score?',
          answer:
            'Never. A deterministic post-LLM grounding layer verifies every employer, project, skill, and numeric metric against your Master Profile. Unmatched job keywords stay out of your resume and appear in a separate review panel where you can mark whether you use them, are learning them (labeled honestly as foundational), or don’t know them.',
        },
        {
          question: 'Can I upload Spanish CVs and tailor applications for English job postings (or vice versa)?',
          answer:
            'Yes. Upload Spanish, English, or mixed resumes once to build one unified Master Profile. When you paste an English job description, Sastre laboral writes the tailored resume, section headings, and bullets in English; when the job post is in Spanish, it outputs Spanish.',
        },
        {
          question: 'Why does every run generate both a PDF and an editable Microsoft Word (.docx) file?',
          answer:
            'Selectable PDF guarantees identical typography and optional strict 1-page fit on any recruiter screen, while native OOXML (.docx) lets you make last-minute tweaks in Microsoft Word, Google Docs, or LibreOffice and satisfy portals that specifically request Word files.',
        },
        {
          question: 'What is included in Free Beta Access and what happens after 5 tailored CVs?',
          answer:
            'Creating an account and building your Master Profile is free and includes 5 complete tailored CVs. Every CV you generate remains yours permanently—you can manually edit sections and download PDF and DOCX files as many times as you like without using quota. When you need additional runs, you can join the priority list for the upcoming Pro Job-Search Pass.',
        },
        {
          question: 'What happens to my CVs and personal data? Do you sell or share them?',
          answer:
            'We never sell or share your resumes with recruiters, job boards, or advertisers. Your files stay privately isolated under your account (with no public links and no ad trackers) and are processed only to generate your tailored applications. You can edit your profile, delete resumes, or close your account at any time. Full technical details are listed in our Privacy Policy.',
        },
        {
          question: 'Which Chilean and international job boards does Sastre laboral support?',
          answer:
            'You can paste direct links from Get on Board, Chiletrabajos, Mipleo, BNE (Chile’s National Employment Board), and ATS portals like Buk, AIRA, Greenhouse, or Lever. For boards that block automated server reading (such as Computrabajo, Trabajando.cl, or LinkedIn), simply paste the job text: the engine still parses location and work mode, filters out “Empresa confidencial”, and never penalizes Chilean legal clauses like Ley 21.015 or salary expectations.',
        },
      ],
    },
    waitlist: {
      heading: 'Need more than 5 tailored applications?',
      sub: 'Leave your email for priority notification and beta-member pricing when the Pro Pass opens.',
      emailLabel: 'Email for priority access',
      emailPlaceholder: 'you@example.com',
      submitBtn: 'Notify me when Pro launches',
      oneClickBtn: 'Join waitlist with my account',
      submittingBtn: 'Saving your spot…',
      successMsg: 'You’re on the priority list! We’ll notify you as soon as Pro opens.',
      invalidEmailError: 'Enter a valid email address.',
      genericError: 'Could not save your request right now. Please try again in a moment.',
      privacyHint: 'One email when Pro launches. Zero spam.',
    },
    quota: {
      badgeFree: (used: number, max: number) => `Free Beta · ${used} / ${max} CVs used`,
      badgePro: 'Pro Pass active',
      limitBannerTitle: 'You’ve used all 5 CVs included in Free Beta',
      limitBannerBody:
        'Your existing tailored CVs remain unlocked for unlimited manual edits and PDF / DOCX downloads. Join below for priority access to the upcoming Pro Job-Search Pass.',
    },
    auth: {
      signInHeading: 'Return to your tailoring desk',
      signInLead:
        'Access your Master Profile, tailored resumes, and single-column PDF and DOCX downloads.',
      signUpHeading: 'Open your Master Profile',
      signUpLead:
        'Upload your existing resumes once and tailor truthful applications in the Free Beta (5 CVs included).',
      panelSignInTitle: 'Sign in',
      panelSignUpTitle: 'Create account',
      panelSignInTag: 'PDF + DOCX',
      panelSignUpTag: 'Beta · 5 CVs',
      switchAria: 'Switch between sign in and create account',
      tabSignIn: 'Sign in',
      tabSignUp: 'Create account',
      factsAria: 'Sastre laboral guarantees',
      facts: [
        {
          label: 'Single Master Profile',
          detail: 'Merge existing PDF, DOCX, or ODT resumes without starting over.',
        },
        {
          label: 'Truthful ATS scoring',
          detail: 'Every tailored CV draws strictly from verified facts in your profile.',
        },
        {
          label: 'Per-account privacy',
          detail: 'Uploaded documents stay isolated per account on Cloudflare R2.',
        },
      ],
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
        'Your job prompt is saved. Sign up for Free Beta (5 CVs included) to upload your base CV once and download your bespoke PDF and DOCX files.',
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
      extractedFromBoardNotice: (board: string) =>
        `Extracted job details from ${board}. You can edit any text before tailoring.`,
      extractedNeedsReviewNotice:
        'Partial extraction detected: double-check that the full job description is present below before tailoring.',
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
    overlay: {
      dialogAria: 'CV tailoring progress',
      pleaseWaitHint: 'Keep this tab open for a few seconds while we finish.',
      generate: {
        headerTitle: 'Tailoring in progress',
        steps: [
          'Reading job posting and extracting core requirements…',
          'Selecting your strongest profile roles and achievements…',
          'Aligning ATS keywords without inventing skills…',
          'Verifying metrics and grounding against your Master Profile…',
          'Typesetting single-column PDF and Word (.docx) files…',
        ],
        successTitle: 'Your tailored CV is ready!',
        successSub: (score?: number) =>
          typeof score === 'number'
            ? `PDF & DOCX crafted successfully · ATS match: ${Math.round(score)}%. Opening live preview…`
            : 'PDF & DOCX crafted successfully. Opening your live preview…',
      },
      refine: {
        headerTitle: 'Re-tailoring your CV',
        steps: [
          'Analyzing your added skills and career context…',
          'Weaving truthful evidence into your summary and bullets…',
          'Recalculating your deterministic ATS match score…',
          'Regenerating downloadable PDF and Word (.docx) files…',
        ],
        successTitle: 'CV re-tailored successfully!',
        successSub: (prevScore?: number, nextScore?: number) =>
          typeof prevScore === 'number' && typeof nextScore === 'number'
            ? `ATS match updated from ${Math.round(prevScore)}% to ${Math.round(nextScore)}%.`
            : 'Your PDF and DOCX files now include your added skills.',
      },
      upload: {
        headerTitle: 'Building Master Profile',
        steps: [
          'Reading your uploaded resume document…',
          'Extracting work history, education, and skills…',
          'Merging verified details into your Master Profile…',
        ],
        successTitle: 'Master Profile updated!',
        successSub: () => 'Your career history is unified and ready to tailor applications.',
      },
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
      fileTooLarge: 'File exceeds the 8 MB maximum upload size.',
      processCvFailed: 'Failed to process uploaded CV.',
      provideJobUrl: 'Provide a job URL to extract.',
      invalidJobUrl: 'Invalid job URL.',
      minJobDescription:
        'Provide at least 40 characters of the job description so your CV can be tailored accurately.',
      completeProfileFirst:
        'Complete your Master Profile first (upload a CV or fill in your details) before tailoring.',
      freeCvLimitReached: (limit: number) =>
        `You have used all ${limit} tailored CVs included in Free Beta Access. Your existing CVs remain unlocked for unlimited edits and downloads.`,
      dailyAiLimitReached:
        'You reached today’s AI operation limit to keep the service reliable. Please try again tomorrow or continue editing and downloading your existing CVs.',
      invalidWaitlistEmail: 'Enter a valid email address to join the Pro waitlist.',
      waitlistSaveFailed: 'Failed to save your Pro waitlist request.',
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
      urlBoardProtected: (board: string) =>
        `${board} protects its listings against automated reading. Copy and paste the job description directly below.`,
      urlSearchListingError: (board: string) =>
        `This link looks like a ${board} search listing rather than a single job posting. Open the specific role and paste that URL, or paste the job text below.`,
    },
  },
} as const;

export type Messages = (typeof MESSAGES)[Locale];

export function getMessages(locale: Locale): Messages {
  return MESSAGES[locale];
}
