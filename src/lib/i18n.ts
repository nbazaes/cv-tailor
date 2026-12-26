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
        'Pega el enlace de una oferta en Get on Board, Chiletrabajos, BNE, Mipleo, Buk o AIRA y genera un CV personalizado para cada postulación en PDF y Word (.docx).',
      homeTitle: 'Adapta tu CV con un link de oferta | Sastre laboral Beta',
      ogImageAlt: 'Sastre laboral Beta: pega el enlace de la oferta en portales de Chile y obtén un CV a medida en PDF y Word',
      dashboardTitle: 'Panel: Sastre laboral Beta',
      profileTitle: 'Perfil maestro: Sastre laboral Beta',
      tailorTitle: 'Adaptar CV: Sastre laboral Beta',
      jobsTitle: 'Explorar ofertas: Sastre laboral Pro',
      jobDetailTitle: 'Detalle de oferta: Sastre laboral Pro',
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
      tabBarAria: 'Navegación de la aplicación',
      tabDashboard: 'Panel',
      tabTailor: 'Adaptar',
      tabProfile: 'Perfil',
      tabJobs: 'Ofertas',
      backToDashboard: 'Volver al panel',
      backToJobs: 'Volver a ofertas',
      navDashboard: 'Panel',
      navProfile: 'Perfil maestro',
      navTailor: 'Adaptar CV',
      navTailorLocked: 'Adaptar CV (completa tu perfil)',
      navJobs: 'Explorar',
      navJobsProTag: 'Pro',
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
      footerGuide: 'Guía: adaptar tu CV',
      footerEnglish: 'English',
      footerDashboard: 'Panel',
      footerProfile: 'Perfil maestro',
      footerTailor: 'Adaptar CV',
      footerTerms: 'Términos y condiciones',
      footerPrivacy: 'Política de privacidad',
      footerCopyright: '© 2026 Sastre laboral',
      footerProductOf: 'Producto de',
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
      heroTitle: 'Pega el enlace de la oferta. Obtén un CV a medida.',
      heroLead:
        'Sube tus CVs una sola vez, pega el enlace de Get on Board, Chiletrabajos, BNE, Mipleo, Buk o AIRA y deja que el Sastre Laboral haga tus currículums a medida para cada postulación en PDF y DOCX.',
      heroPortalsLabel: 'Compatible con portales de empleo en Chile',
      heroPortalsList:
        'Get on Board · Chiletrabajos · BNE · Mipleo · Buk · AIRA · Trabajando.cl · Computrabajo',
      ctaOpenTailor: 'Adaptar un CV',
      ctaUploadCv: 'Subir mi CV gratis',
      ctaHowItWorks: 'Probar con un enlace',
      ctaPricing: 'Acceso Beta',
      truthTitle: 'De un enlace de oferta a un CV personalizado, paso a paso',
      truthLead:
        'Cada enlace genera una versión distinta desde tu Perfil Maestro, en el idioma del aviso y con verificación ATS automática antes de postular.',
      flowDemo: {
        regionAria: 'Demostración animada de cómo se rellena y adapta un CV desde un enlace',
        stepsAria: 'Etapas de la demostración',
        playLabel: 'Reproducir',
        pauseLabel: 'Pausar',
        replayLabel: 'Repetir',
        playAria: 'Reproducir animación de ejemplo',
        pauseAria: 'Pausar animación de ejemplo',
        replayAria: 'Reiniciar animación desde el paso 1',
        tryOwnLinkCta: 'Probar ahora con tu propio enlace',
        steps: [
          '1. Enlace',
          '2. Lectura',
          '3. CV a medida',
          '4. PDF y DOCX',
        ],
        inputHeaderTitle: 'Oferta desde portal chileno',
        inputHeaderTag: 'Enlace → CV',
        urlLabel: 'Enlace pegado',
        sampleUrl: 'https://www.getonbrd.com/jobs/ingeniera-backend-senior-santiago',
        statusTyping: 'Pegando enlace de Get on Board…',
        statusExtracting: 'Extrayendo cargo, ubicación y requisitos clave…',
        statusTailoring: 'Rellenando titular, logros y habilidades desde tu Perfil Maestro…',
        statusReady: 'CV a medida completo · 0 habilidades inventadas',
        extractedPortalBadge: 'Get on Board · Santiago · Híbrido',
        extractedRole: 'Ingeniera Backend Senior',
        extractedMeta: 'Requisitos detectados del aviso',
        extractedSkills: ['TypeScript', 'PostgreSQL', 'APIs REST', 'Cloudflare'],
        extractedContextNote: 'Ley 21.015 detectada · contexto (0% penalización)',
        cvHeaderTagBase: 'Perfil Maestro base',
        cvHeaderTagFilling: 'Rellenando a medida…',
        cvHeaderTagReady: 'CV listo · 1 página',
        cvName: 'Valeria Rojas',
        cvContact: 'Santiago, Chile | valeria@example.com',
        cvHeadlineBase: 'Desarrolladora de Software',
        cvHeadlineTailored: 'Ingeniera Backend Senior · TypeScript & PostgreSQL',
        cvSummaryHeading: 'Resumen profesional',
        cvSummaryBase: 'Profesional en desarrollo de software con experiencia en aplicaciones web y bases de datos.',
        cvSummaryTailored:
          'Ingeniera Backend Senior con 6 años diseñando APIs REST en TypeScript, bases de datos PostgreSQL de alto tráfico y servicios serverless en Cloudflare.',
        cvExpHeading: 'Experiencia priorizada',
        cvExpRole: 'Ingeniera Líder, Sur Systems',
        cvExpPeriod: '2023 - Actualidad',
        cvBullet1:
          'Diseñó servicios multi-tenant en TypeScript y PostgreSQL con almacenamiento privado en R2.',
        cvBullet2:
          'Redujo latencia SQL crítica de 840 ms a 190 ms con índices compuestos y particionado.',
        cvSkillsHeading: 'Habilidades verificadas',
        cvSkills: ['TypeScript', 'PostgreSQL', 'APIs REST', 'Cloudflare Workers', 'SQL'],
        atsScoreLabel: 'Coincidencia con la oferta',
        atsScoreValue: '91%',
        exportPdfBadge: 'PDF (1 pág.)',
        exportDocxBadge: 'Word (.docx)',
        exportHonestBadge: '0 datos inventados',
      },
      pipelineAria: 'Inspección del motor de adaptación ATS',
      carouselPause: 'Pausar',
      carouselResume: 'Reanudar',
      carouselPauseAria: 'Pausar rotación automática de vistas',
      carouselResumeAria: 'Reanudar rotación automática de vistas',
      tabAtsSheet: 'Hoja ATS y cambios',
      tabAtsScore: 'Coincidencia real',
      tabSkillCheck: 'Puentes y brechas',
      tabMasterRecord: 'Antes de postular',
      panel1Title: 'Una columna limpia + cambios resaltados frente a tu CV base',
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
      compareTitle: 'Por qué no es solo otro editor ATS ni un chat genérico',
      compareLead:
        'Casi todos los creadores de CV prometen pasar filtros ATS. La diferencia está en leer ofertas reales de Chile y confeccionar un CV distinto para cada enlace.',
      compareColCriteria: 'Criterio al postular en Chile',
      compareColSastre: 'Sastre laboral',
      compareColAtsBuilders: 'Editores ATS genéricos',
      compareColChat: 'Chat de IA genérico',
      compareRows: [
        {
          criteria: 'Lectura desde enlace y portales chilenos',
          sastre: 'Lee enlaces de Get on Board, Chiletrabajos, BNE, Mipleo, Buk y AIRA + limpia Trabajando.cl y Computrabajo',
          atsBuilders: 'Pensados para EE.UU. o LinkedIn; exigen copiar y editar a mano',
          chat: 'No lee enlaces de portales ni limpia ruido de avisos locales',
        },
        {
          criteria: 'Un CV distinto por oferta desde 1 Perfil Maestro',
          sastre: '1 perfil base unificado genera un CV a medida para cada postulación',
          atsBuilders: 'Duplicas plantillas y ajustas secciones manualmente en cada cargo',
          chat: 'Debes pegar tu historial y volver a dar instrucciones cada vez',
        },
        {
          criteria: 'Fidelidad a tu experiencia y métricas reales',
          sastre: 'Guardarraíl post-IA que revierte cifras o cargos no respaldados',
          atsBuilders: 'Sugieren palabras clave genéricas sin validar respaldo real',
          chat: 'Tiende a exagerar logros o inventar tecnologías del aviso',
        },
        {
          criteria: 'Score ATS calibrado para avisos chilenos',
          sastre: 'Score determinista (75% obligatorias / 25% deseables / 0% Ley 21.015 y renta)',
          atsBuilders: 'Penalizan cláusulas locales o exigen métricas de mercado anglosajón',
          chat: 'Estimaciones subjetivas que cambian en cada intento',
        },
        {
          criteria: 'Adaptación de idioma (Español ↔ Inglés)',
          sastre: 'Automática según el idioma de la oferta desde un mismo perfil',
          atsBuilders: 'Debes mantener dos versiones separadas y traducir a mano',
          chat: 'Requiere copiar, traducir y revisar formato cada vez',
        },
        {
          criteria: 'Archivos finales ATS (PDF + DOCX) y privacidad',
          sastre: '1 columna en PDF seleccionable + Word (.docx) editable, sin venta de datos',
          atsBuilders: 'Suelen cobrar por exportar DOCX o mostrar avisos y perfiles públicos',
          chat: 'Texto plano sin maquetación lista para enviar y retenido en historial externo',
        },
      ],
      chileTitle: 'Diseñado para postular en portales de empleo de Chile',
      chileLead:
        'Mientras otros editores solo revisan formato ATS con textos en inglés, Sastre laboral lee enlaces de portales chilenos y adapta tu CV a cada aviso.',
      chilePortalMatrix: [
        {
          mode: 'Lectura directa por enlace',
          boards: 'Get on Board · Chiletrabajos · BNE · Mipleo · Buk · AIRA · Greenhouse · Lever',
        },
        {
          mode: 'Pegado inteligente (sin ruido)',
          boards: 'Trabajando.cl · Computrabajo · LinkedIn',
        },
      ],
      chileRows: [
        {
          name: 'Un enlace, un CV personalizado',
          detail:
            'Pega el enlace desde Get on Board, Chiletrabajos, BNE (Bolsa Nacional de Empleo), Mipleo, Buk o AIRA: extraemos requisitos, comuna, región y modalidad para adaptar tu CV a esa oferta.',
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
      step3Title: 'Revisa los cambios y exporta',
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
        '5 CVs a medida completos con coincidencia real y cambios resaltados',
        'Opción de condensación exacta a 1 página y adaptación automática ES / EN',
        'Descargas ilimitadas en PDF y Word (.docx) de tus CVs generados',
      ],
      freePlanCtaSignedOut: 'Crear cuenta gratis',
      freePlanCtaSignedIn: 'Ir a mi panel',
      proPlanTitle: 'Pase de Búsqueda Pro',
      proPlanTag: 'Próximamente',
      proPlanDesc:
        'Un portal completo de búsqueda de trabajo sobre tu Perfil Maestro: descubre vacantes reales en Chile y remoto, mide afinidad sin gastar créditos y confecciona tu CV bajo demanda.',
      proPlanFeatures: [
        'Portal completo de búsqueda de trabajo: radar en Chile, LATAM, remoto y ATS directos sin duplicados',
        'Match determinista contra tu Perfil Maestro y confección de CV bajo demanda en 1 clic por vacante',
        '5 estilos de CV 100% ATS (Clásico, Harvard, Ejecutivo, Moderno Tech y Minimalista) con selector de color de acento personalizable',
        'Seguimiento (CRM) de postulaciones con estados, notas de entrevistas y respuestas rápidas chilenas',
        'Volumen ampliado de CVs a medida y acceso anticipado con precio preferencial para usuarios Beta',
      ],
      faqTitle: 'Preguntas frecuentes sobre personalización por oferta y portales en Chile',
      faqLead:
        'Respuestas claras sobre cómo leemos ofertas de portales chilenos, personalizamos cada CV y cuidamos tu credibilidad.',
      faqItems: [
        {
          question: '¿Con qué portales de empleo de Chile funciona Sastre laboral?',
          answer:
            'Puedes pegar enlaces directos de Get on Board, Chiletrabajos, Mipleo, BNE (Bolsa Nacional de Empleo) y portales corporativos como Buk, AIRA, Greenhouse o Lever. En portales que bloquean lectura automática desde servidor (como Computrabajo, Trabajando.cl o LinkedIn) simplemente copias y pegas el texto del aviso: el motor detecta comuna y región, modalidad, ignora “Empresa confidencial” y no te penaliza por cláusulas como Ley 21.015 o pretensiones de renta.',
        },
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
      cardTitle: 'Pega el enlace de la oferta',
      cardTag: 'Enlace → CV',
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
      jobLinkLabel: 'Enlace directo (Get on Board, Chiletrabajos, BNE, Mipleo, Buk, AIRA)',
      jobLinkPlaceholder: 'https://www.getonbrd.com/jobs/…',
      jobTextLabel: 'O pega el texto del aviso (Trabajando.cl, Computrabajo, LinkedIn)',
      jobTextPlaceholder: 'Pega responsabilidades, requisitos y tecnologías del cargo...',
      onePageLabel: 'CV en una sola página',
      defaultHint: 'Crea una versión distinta de tu CV para esta oferta, en su idioma y sin inventar experiencia.',
      validationError:
        'Pega el enlace de una oferta o al menos un par de líneas con la descripción del puesto.',
      submitButton: 'Hacer mi CV a medida',
      guestCardTitle: 'Prueba gratis sin registro',
      guestCardTag: '1 CV gratis',
      guestReadyTitle: 'Tu CV a medida está listo',
      guestReadyTag: 'Prueba 1 / 1',
      guestUsedTitle: 'Prueba sin registro utilizada',
      guestUsedTag: '1 / 1 usada',
      guestCvLabel: 'Tu CV actual (PDF, DOCX u ODT · máx. 8 MB)',
      guestCvSelectBtn: 'Subir mi CV',
      guestCvChangeBtn: 'Cambiar archivo',
      guestCvHint: 'Lo usamos solo para generar esta prueba; no necesitas crear cuenta.',
      guestCvRequiredError: 'Adjunta tu CV actual (PDF, DOCX u ODT) para iniciar la prueba.',
      guestFileTooLargeError: 'El archivo supera el máximo de 8 MB.',
      guestSubmitButton: 'Probar gratis sin registro',
      guestDefaultHint:
        'Sube tu CV y pega el enlace de la oferta. Tu primera prueba es sin registro y te entrega PDF y DOCX listos.',
      guestResultAtsLabel: 'Coincidencia con la oferta',
      guestDownloadPdf: 'Descargar PDF',
      guestDownloadDocx: 'Descargar Word (.docx)',
      guestOpenWorkspaceBtn: 'Abrir mi CV, cambios y habilidades',
      guestMatchedLabel: 'Coincidencias',
      guestMissingLabel: 'Brechas detectadas',
      guestDiffHeading: 'Cambios respecto a tu CV original',
      guestRefineTag: '1 ajuste incluido',
      guestRefineUsedNote:
        'Ya aplicaste el ajuste de habilidades de esta prueba. Crea tu cuenta gratis para seguir editando y guardando tu Perfil Maestro.',
      guestUpsellTitle: '¿Quieres adaptar otro CV o editar secciones?',
      guestUpsellBody:
        'Ya usaste tu prueba sin registro (1/1). Crea tu cuenta gratis para guardar tu Perfil Maestro y generar hasta 5 CVs en la Beta.',
      guestUpsellCta: 'Crear cuenta gratis',
      guestTryAnotherBtn: 'Probar otra oferta',
      guestUsedHeading: 'Ya usaste tu prueba gratuita sin registro',
      guestUsedBody:
        'Para confeccionar otro CV a medida, guardar tu Perfil Maestro y editar cada postulación, crea tu cuenta gratis (5 CVs incluidos en la Beta).',
      guestLimitModalTitle: 'Regístrate gratis para adaptar otro CV',
      guestLimitModalSub:
        'Ya utilizaste tu prueba sin registro (1/1). Crea tu cuenta en la Beta gratuita para seguir generando CVs a medida en PDF y DOCX.',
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
      colMatch: 'Coincidencia',
      colLang: 'Idioma',
      colDate: 'Fecha',
      colActions: 'Acciones',
      editAction: 'Abrir CV',
      renameAction: 'Editar datos',
      deleteAction: 'Eliminar',
      viewJobLink: 'Ver oferta',
      onePageBadge: '1 pág.',
      searchLabel: 'Buscar postulación',
      searchPlaceholder: 'Filtrar por cargo o empresa…',
      filterLangAria: 'Filtrar por idioma',
      filterAll: 'Todos',
      sortLabel: 'Ordenar por',
      sortNewest: 'Más recientes',
      sortScore: 'Mayor coincidencia con la oferta',
      sortTitle: 'Cargo (A–Z)',
      filteredCount: (shown: number, total: number) => `Mostrando ${shown} de ${total}`,
      emptyFilter: 'No hay postulaciones que coincidan con tu búsqueda.',
      clearFiltersBtn: 'Limpiar filtros',
      editModalTitle: 'Editar datos de la postulación',
      editModalSub: 'Actualiza el nombre del cargo, la empresa o el enlace del aviso para organizar tu panel.',
      editJobTitleLabel: 'Cargo objetivo',
      editCompanyLabel: 'Empresa (opcional)',
      editJobUrlLabel: 'Enlace de la oferta (opcional)',
      editSaveBtn: 'Guardar cambios',
      editSavingBtn: 'Guardando…',
      cancelBtn: 'Cancelar',
      deleteModalTitle: '¿Eliminar este CV a medida?',
      deleteModalBody: (title: string) =>
        `Se eliminará “${title}” junto con sus archivos PDF y DOCX almacenados. Esta acción no se puede deshacer.`,
      deleteConfirmBtn: 'Sí, eliminar CV',
      deletingBtn: 'Eliminando…',
      toastUpdated: 'Datos de la postulación actualizados.',
      toastDeleted: 'CV eliminado correctamente.',
      toastErrorGeneric: 'No pudimos completar la acción. Intenta nuevamente.',
      closeToastAria: 'Cerrar notificación',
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
      savedToastTitle: 'Perfil maestro guardado',
      savedToastReadyDetail: 'Tus cambios ya están activos para confeccionar nuevos CVs a medida.',
      savedToastIncompleteDetail: 'Cambios guardados. Agrega nombre, correo y al menos 1 cargo para habilitar Adaptar CV.',
      saveFailedTitle: 'No se pudo guardar el perfil',
      saveFailed: 'No se pudo guardar el perfil. Intenta nuevamente.',
      dismissNoticeAria: 'Cerrar aviso',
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
      projectsHeading: 'Proyectos',
      addProject: 'Agregar proyecto',
      emptyProjects: 'Aún no hay proyectos registrados. Agrega proyectos propios, open-source o portafolio.',
      projectName: 'Nombre del proyecto',
      projectRole: 'Rol (opcional)',
      projectUrl: 'URL (opcional)',
      projectHighlights: 'Logros y detalles técnicos (una viñeta por línea)',
      removeProject: 'Quitar proyecto',
      untitledProject: 'Proyecto sin título',
      moveUp: 'Subir',
      moveDown: 'Bajar',
      dragToReorder: 'Arrastra para reordenar',
      languagesHeading: 'Idiomas',
      addLanguage: 'Agregar idioma',
      emptyLanguages: 'Aún no hay idiomas registrados. Agrega los idiomas que manejas y tu nivel.',
      languageName: 'Idioma',
      languageNamePlaceholder: 'Ej. Español, Inglés',
      languageProficiency: 'Nivel o certificación',
      languageProficiencyPlaceholder: 'Ej. Nativo, Avanzado (C1), TOEFL 105',
      removeLanguage: 'Quitar idioma',
      catContact: 'Datos de contacto',
      catSummary: 'Resumen profesional',
      catSkills: 'Habilidades y certificaciones',
      catUploads: 'CVs fuente',
      catEmptyContact: 'Agrega nombre y correo',
      catEmptySummary: 'Sin resumen todavía',
      catEmptySkills: 'Sin habilidades cargadas',
      catSkillsSummary: (skills: number, certs: number) =>
        certs > 0
          ? `${skills} habilidades · ${certs} cert.`
          : `${skills} ${skills === 1 ? 'habilidad' : 'habilidades'}`,
      catRolesSummary: (n: number) =>
        n === 0 ? 'Sin cargos aún' : `${n} ${n === 1 ? 'cargo' : 'cargos'}`,
      catEduSummary: (n: number) =>
        n === 0 ? 'Sin estudios aún' : `${n} ${n === 1 ? 'estudio' : 'estudios'}`,
      catProjectsSummary: (n: number) =>
        n === 0 ? 'Sin proyectos aún' : `${n} ${n === 1 ? 'proyecto' : 'proyectos'}`,
      catLanguagesSummary: (n: number) =>
        n === 0 ? 'Sin idiomas aún' : `${n} ${n === 1 ? 'idioma' : 'idiomas'}`,
      catFilesSummary: (n: number) =>
        n === 0 ? 'Sube un PDF o Word' : `${n} ${n === 1 ? 'archivo' : 'archivos'}`,
      untitledRole: 'Cargo sin título',
      untitledEdu: 'Estudio sin título',
      unsavedChanges: 'Cambios sin guardar',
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
      waitTips: [
        'Formato ATS de una sola columna para que Workday, Buk y AIRA lean cada línea en orden.',
        'Cero inventos: cada logro, métrica y herramienta se verifica contra tu Perfil Maestro.',
        'Priorizamos tus experiencias y palabras clave más relevantes para esta oferta.',
        'Generamos PDF seleccionable y Word (.docx) editable listos para descargar al instante.',
      ],
      errorTag: 'Pausa',
      retryBtn: 'Intentar de nuevo',
      closeBtn: 'Cerrar',
      backBtn: 'Volver al formulario',
      errors: {
        AI_RATE_LIMITED: {
          title: 'El servidor está con mucha demanda ahora',
          message:
            'Nuestro motor de IA alcanzó su capacidad momentánea por alta demanda. Por favor, espera un par de minutos e inténtalo nuevamente.',
          hint: 'No perdiste nada: tus datos siguen guardados en pantalla.',
        },
        AI_OVERLOADED: {
          title: 'El servicio de IA está saturado temporalmente',
          message:
            'El servidor de generación está ocupado en este momento. Espera unos segundos y vuelve a intentarlo.',
          hint: 'Tus datos y selección siguen intactos para reintentar al instante.',
        },
        AI_TIMEOUT: {
          title: 'La solicitud tardó más de lo esperado',
          message:
            'Procesar esta oferta o documento tomó demasiado tiempo y la conexión se cerró por seguridad.',
          hint: 'Intenta nuevamente. Si la oferta es muy extensa, prueba pegar solo requisitos y responsabilidades.',
        },
        AI_CONTENT_BLOCKED: {
          title: 'No pudimos estructurar este contenido',
          message:
            'El motor de IA no logró interpretar el texto de forma limpia y segura.',
          hint: 'Revisa que la descripción del puesto o tu CV tenga texto claro y legible, sin caracteres corruptos.',
        },
        AI_MODEL_ERROR: {
          title: 'Servicio de IA en mantenimiento momentáneo',
          message:
            'Estamos presentando un inconveniente temporal con el motor de IA. Por favor, intenta nuevamente más tarde.',
          hint: 'Tus CVs anteriores siguen disponibles para editar y descargar sin problemas.',
        },
        FILE_UNREADABLE: {
          title: 'No pudimos leer este archivo',
          message:
            'El documento parece estar dañado, protegido con contraseña o escaneado como imagen sin texto seleccionable.',
          hint: 'Exporta tu CV como PDF con texto seleccionable, Word (.docx), .odt o .txt (máximo 8 MB) y súbelo de nuevo.',
        },
        STORAGE_OR_DB_ERROR: {
          title: 'No pudimos guardar el resultado ahora',
          message:
            'Hubo un error temporal al comunicarnos con el almacenamiento seguro de tu cuenta.',
          hint: 'Espera unos segundos y presiona “Intentar de nuevo”.',
        },
        NETWORK_ERROR: {
          title: 'Se interrumpió la conexión',
          message:
            'No pudimos comunicarnos con el servidor. Revisa tu conexión a internet e inténtalo otra vez.',
          hint: 'Tus datos siguen escritos en la página.',
        },
        DAILY_AI_LIMIT_REACHED: {
          title: 'El servidor está saturado en este momento',
          message:
            'Estamos recibiendo una demanda muy alta y nuestro motor de IA está temporalmente saturado. Por favor, intenta nuevamente más tarde.',
          hint: 'Tus datos siguen a salvo y tus CVs ya generados continúan disponibles para editar y descargar.',
        },
        UNKNOWN_ERROR: {
          title: 'No pudimos completar esta operación',
          message:
            'Ocurrió un inconveniente inesperado al procesar tu solicitud.',
          hint: 'Intenta de nuevo en unos segundos. Si persiste, prueba recargar la página.',
        },
      },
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
            ? `PDF y DOCX confeccionados con éxito · Coincidencia con la oferta: ${Math.round(score)}%. Abriendo vista previa…`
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
            ? `Coincidencia con la oferta actualizada de ${Math.round(prevScore)}% a ${Math.round(nextScore)}%.`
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
      lead: 'Edita cualquier sección del documento en vivo y descarga tus archivos PDF y DOCX de una sola columna.',
      tailorAnother: 'Adaptar otra oferta',
      atsMatch: 'Coincidencia con la oferta',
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
      quickEditHeading: 'Editar secciones del CV',
      tabsAria: 'Herramientas del taller',
      tabEdit: 'Editar CV',
      tabPreview: 'Vista previa',
      tabAts: 'Análisis ATS',
      tabChat: 'Preguntas',
      previewToolbarLabel: 'Vista previa',
      atsBreakdownTitle: 'Diagnóstico ATS y cambios',
      atsScoreJumpAria: 'Ver diagnóstico ATS completo',
      sectionHeadingLabel: 'Título de la sección en el CV',
      contactSectionTitle: 'Datos de contacto',
      templatePickerLabel: 'Estilo ATS del CV',
      templateProBadge: 'Pro',
      templateAccentLabel: 'Color de acento',
      templateCustomColorAria: 'Elegir color personalizado',
      templateProLockedNotice:
        'Los 4 estilos adicionales y el selector de color son exclusivos del Pase de Búsqueda Pro. Tu plan gratuito exporta con Clásico ATS.',
      templateProCta: 'Ver Pase Pro',
      templateNames: {
        classic: 'Clásico ATS',
        harvard: 'Harvard',
        executive: 'Ejecutivo',
        modern: 'Moderno Tech',
        minimal: 'Minimalista',
      },
      templateSwatchNames: {
        navy: 'Marino',
        teal: 'Petróleo',
        forest: 'Bosque',
        burgundy: 'Burdeos',
        indigo: 'Índigo',
        slate: 'Pizarra',
      },
      fullNameLabel: 'Nombre completo',
      tailoredHeadline: 'Titular adaptado',
      emailLabel: 'Correo electrónico',
      phoneLabel: 'Teléfono',
      locationLabel: 'Ubicación',
      linkedinLabel: 'LinkedIn',
      portfolioLabel: 'Portafolio / Web',
      summaryFallback: 'Resumen profesional',
      summaryContentLabel: 'Texto del resumen',
      skillsFallback: 'Habilidades',
      commaSeparated: 'separadas por comas',
      experienceFallback: 'Experiencia laboral',
      roleLabel: 'Cargo',
      companyLabel: 'Empresa',
      startDateLabel: 'Inicio',
      endDateLabel: 'Término',
      endDateCurrentPlaceholder: 'Actualidad',
      currentRoleLabel: 'Trabajo actual',
      bulletsSuffix: '(viñetas)',
      bulletsPerLine: 'Logros adaptados (uno por línea)',
      addExperienceBtn: '+ Agregar experiencia',
      removeItemBtn: 'Eliminar',
      moveUpAria: 'Subir elemento',
      moveDownAria: 'Bajar elemento',
      emptyExperience: 'Sin experiencias en este CV. Agrega un cargo si lo necesitas.',
      projectsFallback: 'Proyectos destacados',
      projectNameLabel: 'Nombre del proyecto',
      projectRoleLabel: 'Rol o alcance',
      projectUrlLabel: 'Enlace (opcional)',
      projectHighlightsLabel: 'Puntos clave (uno por línea)',
      addProjectBtn: '+ Agregar proyecto',
      emptyProjects: 'Sin proyectos incluidos. Agrega uno para mostrarlo en el CV.',
      educationFallback: 'Educación',
      institutionLabel: 'Institución',
      degreeLabel: 'Título o grado',
      fieldLabel: 'Especialidad / Carrera',
      eduDetailsLabel: 'Detalles adicionales (opcional)',
      addEducationBtn: '+ Agregar educación',
      emptyEducation: 'Sin formación académica incluida. Agrega un estudio si corresponde.',
      certificationsFallback: 'Certificaciones',
      certificationsPerLine: 'Certificaciones (una por línea)',
      languagesFallback: 'Idiomas',
      languageNameLabel: 'Idioma',
      languageProficiencyLabel: 'Nivel',
      addLanguageBtn: '+ Agregar idioma',
      emptyLanguages: 'Sin idiomas incluidos. Agrega uno si es relevante para la oferta.',
      previewAria: 'Vista previa en vivo del documento ATS',
      present: 'Actualidad',
      degreeIn: ' en ',
      chat: {
        title: 'Asistente para preguntas de postulación',
        tag: 'Basado en tu CV',
        lead: 'Pega o escribe cualquier pregunta del formulario de postulación y redactaremos una respuesta veraz en primera persona usando tu trayectoria real y esta oferta.',
        suggestionsLabel: 'Preguntas frecuentes:',
        suggestionsAria: 'Preguntas frecuentes de postulación',
        promptWhyCompany: (company?: string) =>
          company
            ? `¿Por qué te interesa trabajar en ${company}?`
            : '¿Por qué te interesa trabajar en esta empresa?',
        promptExperienceWith: (skill: string) => `¿Cuál es tu experiencia con ${skill}?`,
        promptRelevantAchievement: '¿Cuál es tu logro más relevante para este cargo?',
        promptWhyHire: '¿Por qué deberíamos considerarte para este puesto?',
        inputLabel: 'Pregunta de la postulación',
        inputPlaceholder:
          'Ej.: ¿Por qué te interesa trabajar en esta empresa? o ¿Cuál es tu experiencia con...?',
        sendBtn: 'Responder',
        sendingBtn: 'Redactando…',
        thinkingText: 'Redactando respuesta con tu perfil y esta oferta…',
        copyBtn: 'Copiar',
        copiedBtn: 'Copiado',
        clearBtn: 'Limpiar conversación',
        youLabel: 'Tú',
        assistantLabel: 'Respuesta sugerida',
        threadAria: 'Conversación del asistente de postulación',
        emptyHint: 'Tip: puedes pedir ajustes de seguimiento como “hazla más corta” o “respóndela en inglés”.',
        genericError: 'No pudimos generar una respuesta ahora. Intenta nuevamente en unos segundos.',
      },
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
        'Nuestro motor de IA está temporalmente saturado por alta demanda. Por favor, intenta nuevamente más tarde o sigue editando y descargando tus CVs existentes.',
      invalidWaitlistEmail: 'Ingresa un correo electrónico válido para registrarte en la lista Pro.',
      waitlistSaveFailed: 'No se pudo guardar tu registro en la lista Pro.',
      guestTrialUsed:
        'Ya utilizaste tu prueba gratuita sin registro (1/1). Crea una cuenta gratis para seguir adaptando CVs.',
      guestRefineLimitReached:
        'Ya usaste el ajuste de habilidades incluido en tu prueba sin registro. Crea tu cuenta gratis para seguir afinando y guardando tus CVs.',
      guestNeedJobLinkOrText:
        'Pega el enlace de la oferta o al menos 40 caracteres con la descripción del puesto.',
      guestUrlFallback:
        'No pudimos leer automáticamente ese enlace. Pega el texto de la oferta abajo e intenta de nuevo (no consume tu prueba).',
      tailoredRoleFallback: 'Puesto a medida',
      generateFailed: 'No se pudo generar el CV a medida.',
      notFound: 'CV a medida no encontrado.',
      missingJobTitle: 'Ingresa un nombre de cargo válido (al menos 2 caracteres).',
      missingTailoredData: 'Faltan los datos del CV editado.',
      missingRefinementInput:
        'Selecciona al menos una habilidad o describe la experiencia adicional que deseas incorporar.',
      missingChatQuestion: 'Escribe una pregunta de postulación para poder ayudarte.',
      chatQuestionTooLong: 'La pregunta es demasiado extensa (máximo 2.000 caracteres).',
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
        'Paste a job link from Get on Board, Chiletrabajos, BNE, Mipleo, Buk, or AIRA to tailor a unique CV for every application in PDF and Word (.docx).',
      homeTitle: 'Tailor Your CV from Any Job Link | Sastre laboral Beta',
      ogImageAlt: 'Sastre laboral Beta: paste a job link from Chilean boards and get a bespoke CV in PDF and Word',
      dashboardTitle: 'Workspace: Sastre laboral Beta',
      profileTitle: 'Master profile: Sastre laboral Beta',
      tailorTitle: 'Tailor CV: Sastre laboral Beta',
      jobsTitle: 'Explore jobs: Sastre laboral Pro',
      jobDetailTitle: 'Job detail: Sastre laboral Pro',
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
      tabBarAria: 'Application navigation',
      tabDashboard: 'Home',
      tabTailor: 'Tailor',
      tabProfile: 'Profile',
      tabJobs: 'Jobs',
      backToDashboard: 'Back to workspace',
      backToJobs: 'Back to jobs',
      navDashboard: 'Workspace',
      navProfile: 'Master profile',
      navTailor: 'Tailor CV',
      navTailorLocked: 'Tailor CV (complete profile first)',
      navJobs: 'Jobs',
      navJobsProTag: 'Pro',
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
      footerGuide: 'Guide: tailor your CV',
      footerEnglish: 'Español',
      footerDashboard: 'Workspace',
      footerProfile: 'Master profile',
      footerTailor: 'Tailor CV',
      footerTerms: 'Terms and Conditions',
      footerPrivacy: 'Privacy Policy',
      footerCopyright: '© 2026 Sastre laboral',
      footerProductOf: 'A product by',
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
      heroTitle: 'Paste the job link. Get a CV tailored to that role.',
      heroLead:
        'Upload your CVs once, paste a link from Get on Board, Chiletrabajos, BNE, Mipleo, Buk, or AIRA, and get a bespoke resume for every application in PDF and DOCX.',
      heroPortalsLabel: 'Built for Chilean job boards',
      heroPortalsList:
        'Get on Board · Chiletrabajos · BNE · Mipleo · Buk · AIRA · Trabajando.cl · Computrabajo',
      ctaOpenTailor: 'Tailor a CV',
      ctaUploadCv: 'Upload my CV free',
      ctaHowItWorks: 'Try with a job link',
      ctaPricing: 'Beta access',
      truthTitle: 'From one job link to a tailored CV, step by step',
      truthLead:
        'Every job link produces a distinct CV from your Master Profile, in the posting’s language and backed by automatic ATS checks before you apply.',
      flowDemo: {
        regionAria: 'Animated demonstration showing how a CV is filled and tailored from a job link',
        stepsAria: 'Demonstration stages',
        playLabel: 'Play',
        pauseLabel: 'Pause',
        replayLabel: 'Replay',
        playAria: 'Play example animation',
        pauseAria: 'Pause example animation',
        replayAria: 'Restart animation from step 1',
        tryOwnLinkCta: 'Try now with your own link',
        steps: [
          '1. Link',
          '2. Parse',
          '3. Tailored CV',
          '4. PDF & DOCX',
        ],
        inputHeaderTitle: 'Chilean job board posting',
        inputHeaderTag: 'Link → CV',
        urlLabel: 'Pasted job link',
        sampleUrl: 'https://www.getonbrd.com/jobs/senior-backend-engineer-santiago',
        statusTyping: 'Pasting Get on Board job link…',
        statusExtracting: 'Extracting role, location, and required skills…',
        statusTailoring: 'Filling headline, bullets, and skills from your Master Profile…',
        statusReady: 'Tailored CV complete · 0 invented skills',
        extractedPortalBadge: 'Get on Board · Santiago · Hybrid',
        extractedRole: 'Senior Backend Engineer',
        extractedMeta: 'Requirements extracted from posting',
        extractedSkills: ['TypeScript', 'PostgreSQL', 'REST APIs', 'Cloudflare'],
        extractedContextNote: 'Ley 21.015 detected · context only (0% penalty)',
        cvHeaderTagBase: 'Base Master Profile',
        cvHeaderTagFilling: 'Tailoring live…',
        cvHeaderTagReady: 'CV ready · 1 page',
        cvName: 'Valeria Rojas',
        cvContact: 'Santiago, Chile | valeria@example.com',
        cvHeadlineBase: 'Software Developer',
        cvHeadlineTailored: 'Senior Backend Engineer · TypeScript & PostgreSQL',
        cvSummaryHeading: 'Professional Summary',
        cvSummaryBase: 'Software developer with experience building web applications and relational databases.',
        cvSummaryTailored:
          'Senior Backend Engineer with 6 years building TypeScript REST APIs, high-throughput PostgreSQL databases, and serverless services on Cloudflare.',
        cvExpHeading: 'Prioritized Experience',
        cvExpRole: 'Lead Engineer, Sur Systems',
        cvExpPeriod: '2023 - Present',
        cvBullet1:
          'Architected multi-tenant TypeScript and PostgreSQL services with private R2 storage.',
        cvBullet2:
          'Cut critical SQL query latency from 840 ms to 190 ms via composite indexing and partitioning.',
        cvSkillsHeading: 'Verified Skills',
        cvSkills: ['TypeScript', 'PostgreSQL', 'REST APIs', 'Cloudflare Workers', 'SQL'],
        atsScoreLabel: 'Verified job match',
        atsScoreValue: '91%',
        exportPdfBadge: 'PDF (1 page)',
        exportDocxBadge: 'Word (.docx)',
        exportHonestBadge: '0 invented facts',
      },
      pipelineAria: 'ATS tailoring engine inspection',
      carouselPause: 'Pause',
      carouselResume: 'Resume',
      carouselPauseAria: 'Pause automatic view rotation',
      carouselResumeAria: 'Resume automatic view rotation',
      tabAtsSheet: 'ATS sheet & changes',
      tabAtsScore: 'Real job match',
      tabSkillCheck: 'Skill bridges',
      tabMasterRecord: 'Before applying',
      panel1Title: 'Single-column sheet + highlighted changes vs. your base CV',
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
      compareTitle: 'Why it isn’t just another ATS builder or generic AI chat',
      compareLead:
        'Almost every resume builder promises ATS compliance. The difference is reading real Chilean job links and tailoring a unique CV for each role.',
      compareColCriteria: 'Applying in Chile',
      compareColSastre: 'Sastre laboral',
      compareColAtsBuilders: 'Generic ATS builders',
      compareColChat: 'Generic AI chat',
      compareRows: [
        {
          criteria: 'Direct job link reading & Chilean boards',
          sastre: 'Reads Get on Board, Chiletrabajos, BNE, Mipleo, Buk & AIRA links + cleans Trabajando.cl & Computrabajo',
          atsBuilders: 'Built for US / LinkedIn only; requires manual copy-paste and edits',
          chat: 'Cannot fetch job board links or strip local board clutter',
        },
        {
          criteria: 'A unique CV per job from 1 Master Profile',
          sastre: 'One unified profile tailors a distinct CV for every posting',
          atsBuilders: 'Duplicate templates and manually tweak bullets for each role',
          chat: 'Re-paste your history and re-prompt from scratch every time',
        },
        {
          criteria: 'Truthfulness to your real metrics & roles',
          sastre: 'Post-AI grounding reverts unsupported numbers or employers',
          atsBuilders: 'Suggests generic keywords without verifying real profile evidence',
          chat: 'Prone to embellishing metrics or sneaking in unowned skills',
        },
        {
          criteria: 'ATS scoring calibrated for Chilean postings',
          sastre: 'Deterministic score (75% required / 25% preferred / 0% Ley 21.015 & salary clauses)',
          atsBuilders: 'Penalizes local legal clauses or assumes US-only resume norms',
          chat: 'Subjective guesses that shift on every prompt',
        },
        {
          criteria: 'Cross-language tailoring (Spanish ↔ English)',
          sastre: 'Automatic in the job post’s language from one unified profile',
          atsBuilders: 'Requires maintaining separate files and translating manually',
          chat: 'Manual copy-paste, translation, and re-formatting every run',
        },
        {
          criteria: 'Ready-to-submit ATS PDF + DOCX & privacy',
          sastre: 'Single-column selectable PDF + editable Word (.docx), zero data sales',
          atsBuilders: 'Often gate DOCX exports or require public profiles and ad trackers',
          chat: 'Raw text with no submission layout and retained in external chat logs',
        },
      ],
      chileTitle: 'Built for Chilean job boards and local hiring',
      chileLead:
        'While generic resume builders stop at English ATS checklists, Sastre laboral reads Chilean job links and tailors a dedicated CV for each posting.',
      chilePortalMatrix: [
        {
          mode: 'Direct link extraction',
          boards: 'Get on Board · Chiletrabajos · BNE · Mipleo · Buk · AIRA · Greenhouse · Lever',
        },
        {
          mode: 'Smart paste (noise-filtered)',
          boards: 'Trabajando.cl · Computrabajo · LinkedIn',
        },
      ],
      chileRows: [
        {
          name: 'One link, one tailored CV',
          detail:
            'Paste a link from Get on Board, Chiletrabajos, BNE (National Employment Board), Mipleo, Buk, or AIRA: we extract requirements, comuna, region, and work mode to tailor your CV to that exact role.',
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
      step3Title: 'Review changes and export',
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
        '5 complete tailored CVs with real job match and highlighted changes',
        'Guaranteed 1-page condensation option & automatic ES / EN matching',
        'Unlimited PDF and Word (.docx) downloads of your generated CVs',
      ],
      freePlanCtaSignedOut: 'Create free account',
      freePlanCtaSignedIn: 'Open my workspace',
      proPlanTitle: 'Pro Job-Search Pass',
      proPlanTag: 'Coming soon',
      proPlanDesc:
        'A complete job-search portal built around your Master Profile: discover fresh Chile & remote roles, check deterministic fit first, and tailor CVs on demand.',
      proPlanFeatures: [
        'Complete job-search portal: deduplicated radar across Chile boards, remote hubs, and direct ATS',
        'Deterministic match against your Master Profile plus 1-click on-demand CV tailoring per role',
        '5 ATS-safe CV styles (Classic, Harvard, Executive, Modern Tech & Minimal) with customizable accent color picker',
        'Application tracker (CRM) with stages, interview notes, and one-click quick answers',
        'Expanded tailored CV allowance and early beta-member pricing when Pro launches',
      ],
      faqTitle: 'Frequently asked questions about job-link tailoring in Chile',
      faqLead:
        'Clear answers on how we read Chilean job boards, tailor a unique CV per posting, and protect your credibility.',
      faqItems: [
        {
          question: 'Which Chilean and international job boards does Sastre laboral support?',
          answer:
            'You can paste direct links from Get on Board, Chiletrabajos, Mipleo, BNE (Chile’s National Employment Board), and ATS portals like Buk, AIRA, Greenhouse, or Lever. For boards that block automated server reading (such as Computrabajo, Trabajando.cl, or LinkedIn), simply paste the job text: the engine still parses location and work mode, filters out “Empresa confidencial”, and never penalizes Chilean legal clauses like Ley 21.015 or salary expectations.',
        },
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
      cardTitle: 'Paste a job posting link',
      cardTag: 'Link → CV',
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
      jobLinkLabel: 'Direct job link (Get on Board, Chiletrabajos, BNE, Mipleo, Buk, AIRA)',
      jobLinkPlaceholder: 'https://www.getonbrd.com/jobs/…',
      jobTextLabel: 'Or paste job text (Trabajando.cl, Computrabajo, LinkedIn)',
      jobTextPlaceholder: 'Paste responsibilities and required skills...',
      onePageLabel: 'One-page CV',
      defaultHint: 'Builds a distinct tailored CV for this role, in its language and without inventing skills.',
      validationError:
        'Paste a job posting link or at least a couple of lines from the job description.',
      submitButton: 'Tailor my CV',
      guestCardTitle: 'Try free without signing up',
      guestCardTag: '1 free CV',
      guestReadyTitle: 'Your tailored CV is ready',
      guestReadyTag: 'Trial 1 / 1',
      guestUsedTitle: 'Free guest trial used',
      guestUsedTag: '1 / 1 used',
      guestCvLabel: 'Your current CV (PDF, DOCX, or ODT · max 8 MB)',
      guestCvSelectBtn: 'Upload my CV',
      guestCvChangeBtn: 'Change file',
      guestCvHint: 'Used only to build this trial CV—no account required.',
      guestCvRequiredError: 'Attach your current CV (PDF, DOCX, or ODT) to start the free trial.',
      guestFileTooLargeError: 'File exceeds the 8 MB maximum size.',
      guestSubmitButton: 'Try free without signing up',
      guestDefaultHint:
        'Upload your CV and paste a job link. Your first tailored CV needs no sign-up and includes PDF and DOCX downloads.',
      guestResultAtsLabel: 'Job match',
      guestDownloadPdf: 'Download PDF',
      guestDownloadDocx: 'Download Word (.docx)',
      guestOpenWorkspaceBtn: 'Open my CV, changes & skills',
      guestMatchedLabel: 'Matched',
      guestMissingLabel: 'Detected gaps',
      guestDiffHeading: 'Changes vs. your original CV',
      guestRefineTag: '1 refinement included',
      guestRefineUsedNote:
        'You have used the skill refinement included in this guest trial. Create a free account for unlimited edits and to save your Master Profile.',
      guestUpsellTitle: 'Want to tailor another CV or edit sections?',
      guestUpsellBody:
        'You have used your 1 free guest trial. Create a free account to save your Master Profile and tailor up to 5 CVs in the Beta.',
      guestUpsellCta: 'Create free account',
      guestTryAnotherBtn: 'Tailor another job',
      guestUsedHeading: 'You already used your free guest trial',
      guestUsedBody:
        'To tailor another CV, save your Master Profile, and edit each application, create a free account (5 CVs included in the Beta).',
      guestLimitModalTitle: 'Sign up free to tailor another CV',
      guestLimitModalSub:
        'You have already used your 1 guest trial. Create a free Beta account to keep tailoring CVs in PDF and DOCX.',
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
      colMatch: 'Job match',
      colLang: 'Language',
      colDate: 'Date',
      colActions: 'Actions',
      editAction: 'Open CV',
      renameAction: 'Edit details',
      deleteAction: 'Delete',
      viewJobLink: 'View post',
      onePageBadge: '1 page',
      searchLabel: 'Search applications',
      searchPlaceholder: 'Filter by role or company…',
      filterLangAria: 'Filter by language',
      filterAll: 'All',
      sortLabel: 'Sort by',
      sortNewest: 'Newest first',
      sortScore: 'Highest job match',
      sortTitle: 'Role (A–Z)',
      filteredCount: (shown: number, total: number) => `Showing ${shown} of ${total}`,
      emptyFilter: 'No applications match your current search or filter.',
      clearFiltersBtn: 'Clear filters',
      editModalTitle: 'Edit application details',
      editModalSub: 'Update the role title, company name, or posting link to keep your workspace organized.',
      editJobTitleLabel: 'Target role',
      editCompanyLabel: 'Company (optional)',
      editJobUrlLabel: 'Job posting link (optional)',
      editSaveBtn: 'Save changes',
      editSavingBtn: 'Saving…',
      cancelBtn: 'Cancel',
      deleteModalTitle: 'Delete this tailored CV?',
      deleteModalBody: (title: string) =>
        `“${title}” and its stored PDF and DOCX files will be permanently removed. This cannot be undone.`,
      deleteConfirmBtn: 'Delete CV',
      deletingBtn: 'Deleting…',
      toastUpdated: 'Application details updated.',
      toastDeleted: 'Tailored CV deleted.',
      toastErrorGeneric: 'Could not complete that action. Please try again.',
      closeToastAria: 'Dismiss notification',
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
      savedToastTitle: 'Master Profile saved',
      savedToastReadyDetail: 'Your updates are now live for future tailored CVs.',
      savedToastIncompleteDetail: 'Changes saved. Add name, email, and at least 1 role to unlock Tailor CV.',
      saveFailedTitle: 'Could not save your profile',
      saveFailed: 'Save failed. Please try again.',
      dismissNoticeAria: 'Dismiss notice',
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
      projectsHeading: 'Projects',
      addProject: 'Add project',
      emptyProjects: 'No projects yet. Add personal, open-source, or portfolio projects here.',
      projectName: 'Project name',
      projectRole: 'Role (optional)',
      projectUrl: 'URL (optional)',
      projectHighlights: 'Key outcomes & technical details (one bullet per line)',
      removeProject: 'Remove project',
      untitledProject: 'Untitled project',
      moveUp: 'Move up',
      moveDown: 'Move down',
      dragToReorder: 'Drag to reorder',
      languagesHeading: 'Languages',
      addLanguage: 'Add language',
      emptyLanguages: 'No languages yet. Add the languages you speak and your proficiency level.',
      languageName: 'Language',
      languageNamePlaceholder: 'e.g. Spanish, English',
      languageProficiency: 'Proficiency or certification',
      languageProficiencyPlaceholder: 'e.g. Native, C1 Proficient, TOEFL 105',
      removeLanguage: 'Remove language',
      catContact: 'Contact details',
      catSummary: 'Professional summary',
      catSkills: 'Skills & certifications',
      catUploads: 'Source CVs',
      catEmptyContact: 'Add name and email',
      catEmptySummary: 'No summary yet',
      catEmptySkills: 'No skills added yet',
      catSkillsSummary: (skills: number, certs: number) =>
        certs > 0
          ? `${skills} skills · ${certs} cert.`
          : `${skills} ${skills === 1 ? 'skill' : 'skills'}`,
      catRolesSummary: (n: number) =>
        n === 0 ? 'No roles yet' : `${n} ${n === 1 ? 'role' : 'roles'}`,
      catEduSummary: (n: number) =>
        n === 0 ? 'No education yet' : `${n} ${n === 1 ? 'entry' : 'entries'}`,
      catProjectsSummary: (n: number) =>
        n === 0 ? 'No projects yet' : `${n} ${n === 1 ? 'project' : 'projects'}`,
      catLanguagesSummary: (n: number) =>
        n === 0 ? 'No languages yet' : `${n} ${n === 1 ? 'language' : 'languages'}`,
      catFilesSummary: (n: number) =>
        n === 0 ? 'Upload PDF or Word' : `${n} ${n === 1 ? 'file' : 'files'}`,
      untitledRole: 'Untitled role',
      untitledEdu: 'Untitled entry',
      unsavedChanges: 'Unsaved changes',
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
      waitTips: [
        'Single-column ATS layout so Workday, Greenhouse, and Lever parse every line cleanly.',
        'Zero fabrication: every bullet, metric, and tool is grounded against your Master Profile.',
        'Prioritizing your strongest matching experience and keywords for this exact role.',
        'Generating both a text-selectable PDF and an editable Word (.docx) file.',
      ],
      errorTag: 'Paused',
      retryBtn: 'Try again',
      closeBtn: 'Close',
      backBtn: 'Back to form',
      errors: {
        AI_RATE_LIMITED: {
          title: 'Our server is busy right now',
          message:
            'Our AI engine hit temporary capacity due to high demand. Please wait a couple of minutes and try again.',
          hint: 'Nothing was lost—your inputs are still safely on screen.',
        },
        AI_OVERLOADED: {
          title: 'AI service is temporarily overloaded',
          message:
            'The generation server is congested at the moment. Give it a few seconds and try again.',
          hint: 'Your details are still ready so you can retry right away.',
        },
        AI_TIMEOUT: {
          title: 'This took longer than expected',
          message:
            'Processing this posting or document timed out before finishing.',
          hint: 'Try again. If the job posting is unusually long, paste only the role requirements and responsibilities.',
        },
        AI_CONTENT_BLOCKED: {
          title: 'We couldn’t structure this content',
          message:
            'The AI engine couldn’t parse the provided text cleanly.',
          hint: 'Make sure the job description or CV contains clear, readable text without garbled characters.',
        },
        AI_MODEL_ERROR: {
          title: 'AI service temporarily unavailable',
          message:
            'We’re experiencing a brief technical issue with the AI engine. Please try again later.',
          hint: 'Your existing tailored CVs remain available to edit and download.',
        },
        FILE_UNREADABLE: {
          title: 'We couldn’t read this CV file',
          message:
            'The file appears corrupted, password-protected, or scanned as an image without selectable text.',
          hint: 'Export your CV as a text-selectable PDF, Word (.docx), .odt, or .txt file (under 8 MB) and upload again.',
        },
        STORAGE_OR_DB_ERROR: {
          title: 'Couldn’t save right now',
          message:
            'There was a temporary issue reaching your private account storage.',
          hint: 'Wait a few seconds and click “Try again”.',
        },
        NETWORK_ERROR: {
          title: 'Connection interrupted',
          message:
            'We couldn’t reach the server. Check your internet connection and try again.',
          hint: 'Your form inputs are still intact on this page.',
        },
        DAILY_AI_LIMIT_REACHED: {
          title: 'The AI server is busy right now',
          message:
            'We’re experiencing unusually high demand and our AI engine is temporarily saturated. Please try again later.',
          hint: 'Your data is safe and your existing CVs remain available to edit and download.',
        },
        UNKNOWN_ERROR: {
          title: 'We couldn’t finish this request',
          message:
            'Something unexpected happened while processing your request.',
          hint: 'Please try again in a few seconds.',
        },
      },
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
            ? `PDF & DOCX crafted successfully · Job match: ${Math.round(score)}%. Opening live preview…`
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
            ? `Job match updated from ${Math.round(prevScore)}% to ${Math.round(nextScore)}%.`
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
      lead: 'Edit any section of your document live, then download your single-column PDF and DOCX files.',
      tailorAnother: 'Tailor another job',
      atsMatch: 'Job match',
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
      quickEditHeading: 'Edit CV sections',
      tabsAria: 'Workspace tools',
      tabEdit: 'Edit CV',
      tabPreview: 'Preview',
      tabAts: 'ATS & Gaps',
      tabChat: 'Q&A Chat',
      previewToolbarLabel: 'Live preview',
      atsBreakdownTitle: 'ATS diagnosis & changes',
      atsScoreJumpAria: 'Open full ATS diagnosis',
      sectionHeadingLabel: 'Section heading in CV',
      contactSectionTitle: 'Contact details',
      templatePickerLabel: 'ATS CV style',
      templateProBadge: 'Pro',
      templateAccentLabel: 'Accent color',
      templateCustomColorAria: 'Pick custom accent color',
      templateProLockedNotice:
        'The 4 additional ATS styles and custom accent colors are part of the Pro Job-Search Pass. Your free plan exports with ATS Classic.',
      templateProCta: 'Explore Pro Pass',
      templateNames: {
        classic: 'ATS Classic',
        harvard: 'Harvard',
        executive: 'Executive',
        modern: 'Modern Tech',
        minimal: 'Minimal',
      },
      templateSwatchNames: {
        navy: 'Navy',
        teal: 'Teal',
        forest: 'Forest',
        burgundy: 'Burgundy',
        indigo: 'Indigo',
        slate: 'Slate',
      },
      fullNameLabel: 'Full name',
      tailoredHeadline: 'Tailored headline',
      emailLabel: 'Email',
      phoneLabel: 'Phone',
      locationLabel: 'Location',
      linkedinLabel: 'LinkedIn',
      portfolioLabel: 'Portfolio / Website',
      summaryFallback: 'Summary',
      summaryContentLabel: 'Summary text',
      skillsFallback: 'Skills',
      commaSeparated: 'comma-separated',
      experienceFallback: 'Experience',
      roleLabel: 'Role',
      companyLabel: 'Company',
      startDateLabel: 'Start date',
      endDateLabel: 'End date',
      endDateCurrentPlaceholder: 'Present',
      currentRoleLabel: 'Current role',
      bulletsSuffix: 'bullets',
      bulletsPerLine: 'Tailored bullets (one per line)',
      addExperienceBtn: '+ Add experience',
      removeItemBtn: 'Remove',
      moveUpAria: 'Move item up',
      moveDownAria: 'Move item down',
      emptyExperience: 'No experience entries in this CV. Add a role if needed.',
      projectsFallback: 'Selected Projects',
      projectNameLabel: 'Project name',
      projectRoleLabel: 'Role or scope',
      projectUrlLabel: 'Link (optional)',
      projectHighlightsLabel: 'Highlights (one per line)',
      addProjectBtn: '+ Add project',
      emptyProjects: 'No projects included. Add one to feature it in this CV.',
      educationFallback: 'Education',
      institutionLabel: 'Institution',
      degreeLabel: 'Degree',
      fieldLabel: 'Field of study',
      eduDetailsLabel: 'Additional details (optional)',
      addEducationBtn: '+ Add education',
      emptyEducation: 'No education entries included. Add one if relevant.',
      certificationsFallback: 'Certifications',
      certificationsPerLine: 'Certifications (one per line)',
      languagesFallback: 'Languages',
      languageNameLabel: 'Language',
      languageProficiencyLabel: 'Proficiency',
      addLanguageBtn: '+ Add language',
      emptyLanguages: 'No languages included. Add one if relevant to the role.',
      previewAria: 'Live ATS document preview',
      present: 'Present',
      degreeIn: ' in ',
      chat: {
        title: 'Application Q&A assistant',
        tag: 'Grounded in your CV',
        lead: 'Paste or type any screening question from the application form to get a truthful, ready-to-paste first-person answer based strictly on your real profile and this role.',
        suggestionsLabel: 'Quick prompts:',
        suggestionsAria: 'Common application questions',
        promptWhyCompany: (company?: string) =>
          company
            ? `Why do you want to work at ${company}?`
            : 'Why do you want to work at this company?',
        promptExperienceWith: (skill: string) => `What is your experience with ${skill}?`,
        promptRelevantAchievement: 'What is your most relevant achievement for this role?',
        promptWhyHire: 'Why should we hire you for this position?',
        inputLabel: 'Application question',
        inputPlaceholder:
          'E.g., Why do you want to work at this company? or What is your experience with...?',
        sendBtn: 'Answer',
        sendingBtn: 'Drafting…',
        thinkingText: 'Drafting answer from your profile and this job posting…',
        copyBtn: 'Copy',
        copiedBtn: 'Copied',
        clearBtn: 'Clear chat',
        youLabel: 'You',
        assistantLabel: 'Suggested answer',
        threadAria: 'Application assistant conversation',
        emptyHint: 'Tip: you can ask follow-ups like “make it shorter” or “translate to Spanish”.',
        genericError: 'Could not generate an answer right now. Please try again in a moment.',
      },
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
        'Our AI engine is temporarily saturated due to high demand. Please try again later or continue editing and downloading your existing CVs.',
      invalidWaitlistEmail: 'Enter a valid email address to join the Pro waitlist.',
      waitlistSaveFailed: 'Failed to save your Pro waitlist request.',
      guestTrialUsed:
        'You have already used your 1 free guest trial. Create a free account to keep tailoring CVs.',
      guestRefineLimitReached:
        'You have already used the skill refinement included in your guest trial. Create a free account to keep refining and saving your CVs.',
      guestNeedJobLinkOrText:
        'Paste a job link or at least 40 characters of the job description.',
      guestUrlFallback:
        'We could not automatically read that job link. Paste the job description below and try again (your free trial was not used).',
      tailoredRoleFallback: 'Tailored Role',
      generateFailed: 'Failed to generate tailored CV.',
      notFound: 'Tailored CV not found.',
      missingJobTitle: 'Enter a valid role title (at least 2 characters).',
      missingTailoredData: 'Missing tailoredData payload.',
      missingRefinementInput:
        'Select at least one skill or describe the additional experience you want to incorporate.',
      missingChatQuestion: 'Enter an application question so we can draft an answer.',
      chatQuestionTooLong: 'Your question is too long (maximum 2,000 characters).',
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
