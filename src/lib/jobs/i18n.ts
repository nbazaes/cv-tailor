import type { ApplicationStatus, JobFeedTab, JobModality } from '../../types/jobs';
import type { Locale } from '../i18n';

export interface JobsMessages {
  heading: string;
  lead: string;
  proBadge: string;
  gate: {
    title: string;
    subtitle: string;
    freeNotice: string;
    featuresTitle: string;
    features: string[];
    backDashboard: string;
    goTailor: string;
  };
  tabs: Record<JobFeedTab, string>;
  statuses: Record<ApplicationStatus, string>;
  modalities: Record<JobModality, string>;
  filters: {
    searchPlaceholder: string;
    allPortals: string;
    allModalities: string;
    atsOnly: string;
    showAllCatalog: string;
    minScoreLabel: string;
    preferencesBtn: string;
    refreshBtn: string;
  };
  kpis: {
    discover: string;
    saved: string;
    applied: string;
    interviews: string;
  };
  card: {
    atsDirect: string;
    mirrors: (n: number) => string;
    matchLabel: string;
    tailorOnDemand: string;
    viewTailoredCv: string;
    save: string;
    saved: string;
    dismiss: string;
    viewDetail: string;
    applyDirect: string;
    emptyDiscover: string;
    emptyTab: string;
    loading: string;
    loadError: string;
  };
  preferences: {
    title: string;
    subtitle: string;
    includeLabel: string;
    includeHelp: string;
    excludeLabel: string;
    excludeHelp: string;
    locationsLabel: string;
    allowRemoteLabel: string;
    maxAgeLabel: string;
    quickAnswersHeading: string;
    salaryLabel: string;
    availabilityLabel: string;
    workAuthLabel: string;
    yearsExpLabel: string;
    portfolioLabel: string;
    saveBtn: string;
    savingBtn: string;
    savedNotice: string;
    closeBtn: string;
  };
  detail: {
    backToJobs: string;
    matchBreakdown: string;
    roleFit: string;
    skillsFit: string;
    contextFit: string;
    matchedSkills: string;
    missingSignals: string;
    applyLinksTitle: string;
    primaryApplyBtn: string;
    mirrorsTitle: string;
    crmTitle: string;
    statusLabel: string;
    notesLabel: string;
    notesPlaceholder: string;
    saveNotesBtn: string;
    notesSaved: string;
    timelineTitle: string;
    timelineEmpty: string;
    quickAnswersTitle: string;
    quickAnswersEmpty: string;
    copyBtn: string;
    copiedBtn: string;
    descriptionTitle: string;
    onDemandNote: string;
  };
  dashboardBanner: {
    title: string;
    subtitle: string;
    openHub: string;
  };
}

const ES_JOBS: JobsMessages = {
  heading: 'Explorar ofertas',
  lead: 'Vacantes recién detectadas en Chile, LATAM y remoto, deduplicadas y ordenadas según tu Perfil Maestro. Confecciona el CV solo cuando decidas postular.',
  proBadge: 'Pase Pro',
  gate: {
    title: 'Portal completo de búsqueda de trabajo',
    subtitle:
      'Tu cuenta Beta gratuita conserva todas las funciones de Perfil Maestro y confección de CVs a medida. El buscador multi-portal y el seguimiento de postulaciones forman parte del Pase de Búsqueda Pro.',
    freeNotice:
      'Puedes seguir pegando cualquier enlace o texto de oferta en Adaptar CV sin restricciones adicionales.',
    featuresTitle: 'Qué desbloquea el Pase de Búsqueda Pro',
    features: [
      'Radar continuo de ofertas en Get on Board, Trabajando.cl, ATS directos (Greenhouse, Lever, Ashby) y portales remotos sin duplicados.',
      'Puntaje de afinidad determinista (0 tokens) contra tu Perfil Maestro para detectar rápido qué vacantes valen la pena.',
      'Confección de CV bajo demanda en 1 clic: decides tú cuándo generar el PDF/Word para una oferta.',
      'Estilizado avanzado de CVs: 5 plantillas 100% ATS (Clásico, Harvard, Ejecutivo, Moderno Tech y Minimalista) con color de acento personalizable en PDF y Word.',
      'CRM de postulaciones con estados, notas de entrevistas, enlaces ATS directos y respuestas rápidas copiables.',
    ],
    backDashboard: 'Volver al panel',
    goTailor: 'Ir a Adaptar CV',
  },
  tabs: {
    discover: 'Descubrir',
    saved: 'Guardadas',
    applied: 'Postulaciones',
    archive: 'Archivo',
  },
  statuses: {
    SAVED: 'Guardada',
    TAILORED: 'CV listo',
    APPLIED: 'Postulada',
    INTERVIEWING: 'Entrevista',
    OFFER: 'Oferta',
    REJECTED: 'Rechazada',
    WITHDRAWN: 'Retirada',
    DISMISSED: 'Descartada',
  },
  modalities: {
    remote: 'Remoto',
    hybrid: 'Híbrido',
    onsite: 'Presencial',
    unspecified: 'Sin especificar',
  },
  filters: {
    searchPlaceholder: 'Buscar cargo, empresa o tecnología...',
    allPortals: 'Todos los portales',
    allModalities: 'Toda modalidad',
    atsOnly: 'Solo ATS directo',
    showAllCatalog: 'Ver todo el catálogo',
    minScoreLabel: 'Afinidad mínima',
    preferencesBtn: 'Preferencias',
    refreshBtn: 'Actualizar',
  },
  kpis: {
    discover: 'Viables hoy',
    saved: 'Guardadas',
    applied: 'Postuladas',
    interviews: 'Entrevistas',
  },
  card: {
    atsDirect: 'ATS directo',
    mirrors: (n) => `+${n} ${n === 1 ? 'espejo' : 'espejos'}`,
    matchLabel: 'Afinidad',
    tailorOnDemand: 'Confeccionar CV',
    viewTailoredCv: 'Ver CV confeccionado',
    save: 'Guardar',
    saved: 'Guardada',
    dismiss: 'Descartar',
    viewDetail: 'Ver oferta',
    applyDirect: 'Abrir oferta',
    emptyDiscover:
      'No hay ofertas que coincidan con tus filtros actuales. Prueba ampliar tus preferencias o activar "Ver todo el catálogo".',
    emptyTab: 'Aún no tienes ofertas en esta sección.',
    loading: 'Cargando ofertas...',
    loadError: 'No se pudieron cargar las ofertas.',
  },
  preferences: {
    title: 'Preferencias de búsqueda y respuestas rápidas',
    subtitle:
      'Estos filtros ordenan y limpian tu pestaña Descubrir sin consumir créditos de IA.',
    includeLabel: 'Palabras clave a incluir en el cargo (separadas por coma)',
    includeHelp: 'Déjalo vacío para ver cualquier cargo del catálogo.',
    excludeLabel: 'Palabras clave a excluir (separadas por coma)',
    excludeHelp: 'Ej.: senior, principal, práctica profesional, +5 años.',
    locationsLabel: 'Ubicaciones permitidas (separadas por coma)',
    allowRemoteLabel: 'Incluir ofertas remotas (excluye remoto restringido a US/Europa)',
    maxAgeLabel: 'Antigüedad máxima (días)',
    quickAnswersHeading: 'Respuestas rápidas para formularios',
    salaryLabel: 'Renta líquida esperada',
    availabilityLabel: 'Disponibilidad',
    workAuthLabel: 'Autorización laboral / residencia',
    yearsExpLabel: 'Resumen de experiencia',
    portfolioLabel: 'Portafolio / GitHub',
    saveBtn: 'Guardar preferencias',
    savingBtn: 'Guardando...',
    savedNotice: 'Preferencias guardadas.',
    closeBtn: 'Cerrar',
  },
  detail: {
    backToJobs: 'Volver a Explorar',
    matchBreakdown: 'Afinidad con tu Perfil Maestro',
    roleFit: 'Rol',
    skillsFit: 'Habilidades',
    contextFit: 'Contexto',
    matchedSkills: 'Coincidencias detectadas',
    missingSignals: 'Señales ausentes en tu perfil',
    applyLinksTitle: 'Enlaces para postular',
    primaryApplyBtn: 'Ir a postular',
    mirrorsTitle: 'También detectada en',
    crmTitle: 'Seguimiento de postulación',
    statusLabel: 'Estado actual',
    notesLabel: 'Notas de entrevista o seguimiento',
    notesPlaceholder: 'Anota contactos, preguntas clave, fechas de entrevista o feedback...',
    saveNotesBtn: 'Guardar nota',
    notesSaved: 'Guardado en tu seguimiento.',
    timelineTitle: 'Historial',
    timelineEmpty: 'Aún no hay eventos registrados para esta oferta.',
    quickAnswersTitle: 'Respuestas rápidas',
    quickAnswersEmpty:
      'Configura tu renta esperada y disponibilidad en Preferencias para copiarlas en 1 clic.',
    copyBtn: 'Copiar',
    copiedBtn: 'Copiado',
    descriptionTitle: 'Descripción completa',
    onDemandNote:
      'La generación de CV es bajo demanda: revisa la oferta primero y confecciona tu CV solo si decides postular.',
  },
  dashboardBanner: {
    title: 'Radar de ofertas Pro',
    subtitle: 'Seguimiento activo de tu búsqueda laboral desde el catálogo deduplicado.',
    openHub: 'Abrir radar',
  },
};

const EN_JOBS: JobsMessages = {
  heading: 'Explore jobs',
  lead: 'Fresh listings across Chile, LATAM, and remote hubs, deduplicated and ranked against your Master Profile. Tailor a CV only when you decide to apply.',
  proBadge: 'Pro Pass',
  gate: {
    title: 'Complete job-search portal',
    subtitle:
      'Your Free Beta account keeps every Master Profile and tailored CV feature intact. The multi-board radar and application CRM are part of the Pro Job-Search Pass.',
    freeNotice:
      'You can continue pasting any job link or description directly into Tailor CV with no extra limits.',
    featuresTitle: 'What the Pro Job-Search Pass unlocks',
    features: [
      'Continuous radar across Get on Board, Trabajando.cl, direct ATS boards (Greenhouse, Lever, Ashby), and remote hubs with cross-portal deduplication.',
      'Deterministic zero-token match scoring against your Master Profile so you spot viable roles immediately.',
      'Strictly on-demand 1-click CV tailoring: you choose when to generate a bespoke PDF/DOCX.',
      'Advanced CV styling: 5 ATS-safe templates (Classic, Harvard, Executive, Modern Tech, and Minimal) with customizable accent color in PDF & Word.',
      'Application CRM with pipeline stages, interview notes, direct ATS links, and copyable quick answers.',
    ],
    backDashboard: 'Back to workspace',
    goTailor: 'Go to Tailor CV',
  },
  tabs: {
    discover: 'Discover',
    saved: 'Saved',
    applied: 'Applications',
    archive: 'Archive',
  },
  statuses: {
    SAVED: 'Saved',
    TAILORED: 'CV ready',
    APPLIED: 'Applied',
    INTERVIEWING: 'Interviewing',
    OFFER: 'Offer',
    REJECTED: 'Rejected',
    WITHDRAWN: 'Withdrawn',
    DISMISSED: 'Dismissed',
  },
  modalities: {
    remote: 'Remote',
    hybrid: 'Hybrid',
    onsite: 'On-site',
    unspecified: 'Unspecified',
  },
  filters: {
    searchPlaceholder: 'Search role, company, or stack...',
    allPortals: 'All boards',
    allModalities: 'Any work mode',
    atsOnly: 'Direct ATS only',
    showAllCatalog: 'Show full catalog',
    minScoreLabel: 'Min fit',
    preferencesBtn: 'Preferences',
    refreshBtn: 'Refresh',
  },
  kpis: {
    discover: 'Viable today',
    saved: 'Saved',
    applied: 'Applied',
    interviews: 'Interviews',
  },
  card: {
    atsDirect: 'Direct ATS',
    mirrors: (n) => `+${n} ${n === 1 ? 'mirror' : 'mirrors'}`,
    matchLabel: 'Fit',
    tailorOnDemand: 'Tailor CV',
    viewTailoredCv: 'Open tailored CV',
    save: 'Save',
    saved: 'Saved',
    dismiss: 'Dismiss',
    viewDetail: 'Inspect',
    applyDirect: 'Open posting',
    emptyDiscover:
      'No listings match your current filters. Try widening your preferences or enabling "Show full catalog".',
    emptyTab: 'You have no listings in this stage yet.',
    loading: 'Loading listings...',
    loadError: 'Could not load job listings.',
  },
  preferences: {
    title: 'Search preferences & quick answers',
    subtitle:
      'These deterministic rules filter your Discover tab without spending AI credits.',
    includeLabel: 'Role keywords to include (comma-separated)',
    includeHelp: 'Leave empty to browse any role title in the catalog.',
    excludeLabel: 'Keywords to exclude (comma-separated)',
    excludeHelp: 'E.g. senior, principal, internship, 5+ years.',
    locationsLabel: 'Allowed locations (comma-separated)',
    allowRemoteLabel: 'Include remote roles (filters out US/EMEA-only restrictions)',
    maxAgeLabel: 'Max age (days)',
    quickAnswersHeading: 'Quick answers for application forms',
    salaryLabel: 'Expected salary',
    availabilityLabel: 'Availability',
    workAuthLabel: 'Work authorization / location',
    yearsExpLabel: 'Experience summary',
    portfolioLabel: 'Portfolio / GitHub',
    saveBtn: 'Save preferences',
    savingBtn: 'Saving...',
    savedNotice: 'Preferences saved.',
    closeBtn: 'Close',
  },
  detail: {
    backToJobs: 'Back to Explore',
    matchBreakdown: 'Fit against your Master Profile',
    roleFit: 'Role',
    skillsFit: 'Skills',
    contextFit: 'Context',
    matchedSkills: 'Matched skills',
    missingSignals: 'Signals missing from profile',
    applyLinksTitle: 'Application links',
    primaryApplyBtn: 'Apply now',
    mirrorsTitle: 'Also detected on',
    crmTitle: 'Application tracker',
    statusLabel: 'Current stage',
    notesLabel: 'Interview & follow-up notes',
    notesPlaceholder: 'Track recruiter contacts, interview dates, questions, or feedback...',
    saveNotesBtn: 'Save note',
    notesSaved: 'Saved to your tracker.',
    timelineTitle: 'Timeline',
    timelineEmpty: 'No events recorded for this role yet.',
    quickAnswersTitle: 'Quick answers',
    quickAnswersEmpty:
      'Set your expected salary and availability in Preferences to copy them in one click.',
    copyBtn: 'Copy',
    copiedBtn: 'Copied',
    descriptionTitle: 'Full job description',
    onDemandNote:
      'CV generation is strictly on demand: inspect the role first and tailor your CV only if you decide to apply.',
  },
  dashboardBanner: {
    title: 'Pro job radar',
    subtitle: 'Live snapshot of your deduplicated job search and active applications.',
    openHub: 'Open radar',
  },
};

export function getJobsMessages(locale: Locale): JobsMessages {
  return locale === 'es' ? ES_JOBS : EN_JOBS;
}
