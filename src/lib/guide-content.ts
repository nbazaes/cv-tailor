import type { Locale } from './i18n';

export interface GuideBenefitItem {
  title: string;
  detail: string;
  figure: string;
}

export interface GuideManualStep {
  id: string;
  title: string;
  summary: string;
  bullets: readonly string[];
  tipLabel: string;
  tipBody: string;
}

export interface GuidePitfallRow {
  mistake: string;
  impact: string;
  fix: string;
}

export interface GuideFaqItem {
  question: string;
  answer: string;
}

export interface GuideContent {
  metaTitle: string;
  metaDescription: string;
  breadcrumbHome: string;
  breadcrumbCurrent: string;
  readingTime: string;
  updatedLabel: string;
  h1: string;
  lead: string;
  shortcutPrompt: string;
  shortcutCta: string;
  tocHeading: string;
  tocItems: ReadonlyArray<{ href: string; label: string }>;
  whyHeading: string;
  whyLead: string;
  whyItems: readonly GuideBenefitItem[];
  whyChileNoteTitle: string;
  whyChileNoteBody: string;
  stepsHeading: string;
  stepsLead: string;
  steps: readonly GuideManualStep[];
  exampleHeading: string;
  exampleLead: string;
  exampleOfferTitle: string;
  exampleOfferPortal: string;
  exampleOfferRequirements: readonly string[];
  exampleOfferNoise: string;
  beforeBadge: string;
  beforeTitle: string;
  beforeHeadline: string;
  beforeSummary: string;
  beforeBullets: readonly string[];
  beforeVerdict: string;
  afterBadge: string;
  afterTitle: string;
  afterHeadline: string;
  afterSummary: string;
  afterBullets: readonly string[];
  afterHonestyNote: string;
  afterVerdict: string;
  pitfallsHeading: string;
  pitfallsLead: string;
  pitfallsColMistake: string;
  pitfallsColImpact: string;
  pitfallsColFix: string;
  pitfallsRows: readonly GuidePitfallRow[];
  faqHeading: string;
  faqLead: string;
  faqItems: readonly GuideFaqItem[];
  automateHeading: string;
  automateLead: string;
  automateTimeCompare: ReadonlyArray<{ label: string; value: string }>;
  automateFooterNote: string;
  automateHomeLink: string;
}

export const GUIDE_PATH: Record<Locale, string> = {
  es: '/guia/adaptar-cv-a-cada-oferta',
  en: '/en/guide/tailor-cv-to-each-job',
};

const GUIDE_CONTENT: Record<Locale, GuideContent> = {
  es: {
    metaTitle: 'Cómo adaptar tu CV a cada oferta paso a paso | Sastre laboral',
    metaDescription:
      'Guía práctica para adaptar tu currículum a cada oferta en Chile y pasar filtros ATS (Get on Board, BNE, Chiletrabajos, Buk y AIRA) manualmente o en segundos con un link.',
    breadcrumbHome: 'Inicio',
    breadcrumbCurrent: 'Guía: adaptar tu CV a cada oferta',
    readingTime: 'Lectura de 7 min',
    updatedLabel: 'Actualizado para portales de empleo en Chile',
    h1: 'Cómo adaptar tu CV a cada oferta de trabajo (paso a paso)',
    lead: 'Enviar el mismo currículum genérico a 30 avisos suele terminar en silencio. Aquí te mostramos por qué adaptar tu CV a cada postulación funciona, cómo hacerlo bien a mano en 6 pasos y cómo ahorrarte el trabajo repetitivo cuando postulas en serie.',
    shortcutPrompt: '¿Ya conoces la teoría y prefieres saltarte el proceso manual?',
    shortcutCta: 'Prueba pegando el link de tu oferta abajo ↓',
    tocHeading: 'En esta guía',
    tocItems: [
      { href: '#por-que-adaptar', label: 'Por qué conviene adaptar tu CV' },
      { href: '#paso-a-paso', label: 'Cómo hacerlo manualmente (6 pasos)' },
      { href: '#antes-despues', label: 'Ejemplo real: antes y después' },
      { href: '#errores-chile', label: 'Errores frecuentes en Chile' },
      { href: '#preguntas-guia', label: 'Preguntas frecuentes' },
      { href: '#automatizar', label: 'Hazlo automático con un link' },
    ],
    whyHeading: 'Por qué adaptar tu CV a cada oferta multiplica tus entrevistas',
    whyLead:
      'En Chile casi toda postulación pasa hoy por dos filtros consecutivos: primero un software de lectura y ordenamiento (ATS) y luego una revisión humana de pocos segundos.',
    whyItems: [
      {
        title: 'Filtros ATS en portales y software de RR. HH.',
        detail:
          'Sistemas como Buk, AIRA, Workday y los buscadores internos de Get on Board, Trabajando.cl o Computrabajo comparan los términos exactos del aviso con el texto plano de tu CV. Si el cargo pide "SQL y modelamiento de datos" y tu CV solo dice "manejo de bases", pierdes relevancia automática.',
        figure: 'Filtro 1',
      },
      {
        title: 'Primer escaneo humano en 6 a 10 segundos',
        detail:
          'Quien recluta mira primero tu titular, el resumen y los primeros 2 logros de tu cargo más reciente. Si tiene que adivinar si cumples con el rol, pasa al siguiente postulante.',
        figure: 'Filtro 2',
      },
      {
        title: 'Menos postulaciones, más respuestas',
        detail:
          'Un CV genérico intenta servir para todo y termina diluyendo tus logros más relevantes. Cinco postulaciones con CV adaptado suelen generar más entrevistas que cincuenta envíos idénticos.',
        figure: 'Impacto',
      },
    ],
    whyChileNoteTitle: 'Particularidad del mercado laboral en Chile',
    whyChileNoteBody:
      'Muchos avisos chilenos incluyen texto legal o administrativo repetitivo (Ley 21.015 de inclusión laboral, solicitud de pretensiones de renta líquida, comuna o disponibilidad). Al adaptar tu CV manualmente debes ignorar ese ruido y concentrarte únicamente en competencias técnicas, experiencia comprobable y resultados.',
    stepsHeading: 'Cómo adaptar tu CV manualmente en 6 pasos',
    stepsLead:
      'Si prefieres hacerlo a mano en Word o Google Docs, este es el método que evita inventar información y mantiene tu documento legible para cualquier ATS.',
    steps: [
      {
        id: 'paso-1',
        title: 'Desarma la oferta en obligatorios, deseables y ruido',
        summary:
          'Lee el aviso completo y separa en una lista rápida los requisitos que son excluyentes de los que son un plus.',
        bullets: [
          'Marca 5 a 8 palabras clave técnicas o funcionales repetidas (herramientas, metodologías, normativas o stack).',
          'Distingue los requisitos obligatorios ("excluyente", "indispensable") de los deseables ("ideal", "plus").',
          'Descarta el texto administrativo del portal (Ley 21.015, beneficios genéricos, pretensiones de renta) para no contaminar tu análisis.',
        ],
        tipLabel: 'Tiempo estimado',
        tipBody: '5 a 7 minutos por aviso si lees con detalle.',
      },
      {
        id: 'paso-2',
        title: 'Cruza los requisitos con tu trayectoria real (sin inventar)',
        summary:
          'Nunca agregues una herramienta o tecnología que no podrías defender en una entrevista técnica.',
        bullets: [
          'Si usaste una herramienta equivalente o en un proyecto universitario/personal, aclara el contexto real.',
          'Usa la misma terminología de la oferta cuando describe algo que sí hiciste (por ejemplo, "PostgreSQL" en vez de solo "bases relacionales").',
          'Si te falta un requisito deseable, déjalo fuera del CV y prepárate para explicarlo en entrevista si surge.',
        ],
        tipLabel: 'Regla anti-rechazo',
        tipBody: 'Mentir en una habilidad clave suele detectarse en los primeros 5 minutos de entrevista y quema la postulación.',
      },
      {
        id: 'paso-3',
        title: 'Reescribe tu titular y resumen profesional en 3 líneas',
        summary:
          'Es lo primero que leen tanto el ATS como la persona de selección. Debe responder de inmediato por qué encajas en ese cargo.',
        bullets: [
          'Alinea el titular debajo de tu nombre con el rol buscado (siempre reflejando tu seniority real).',
          'En 2 o 3 líneas de resumen, combina años de experiencia, dominio principal y 2 o 3 herramientas clave del aviso.',
          'Iguala el idioma del CV al idioma exacto de la oferta (español o inglés).',
        ],
        tipLabel: 'Consejo práctico',
        tipBody: 'Evita frases vacías como "profesional proactivo y orientado a resultados"; reemplázalas por especialidad y contexto medible.',
      },
      {
        id: 'paso-4',
        title: 'Reordena logros y experiencia priorizando lo relevante',
        summary:
          'No necesitas reescribir tu historia completa: mueve hacia arriba los logros que prueban que ya resolviste problemas parecidos.',
        bullets: [
          'Deja entre 3 y 5 viñetas por cargo reciente; reduce a 1 o 2 líneas los cargos antiguos poco relacionados.',
          'Estructura cada viñeta como: verbo de acción + qué construiste o gestionaste + impacto o métrica real.',
          'Incluye las palabras clave dentro de logros concretos, no solo amontonadas en una lista al final.',
        ],
        tipLabel: 'Fórmula útil',
        tipBody: '"Reduje tiempos de cierre contable de 5 a 2 días automatizando conciliaciones en Excel y SQL."',
      },
      {
        id: 'paso-5',
        title: 'Asegura un formato limpio de una sola columna para ATS',
        summary:
          'Un diseño llamativo en dos columnas con íconos y barras puede verse bien en pantalla, pero muchos parsers ATS mezclan las líneas al leerlo.',
        bullets: [
          'Usa una sola columna, tipografía estándar y encabezados clásicos: Experiencia laboral, Educación, Habilidades, Idiomas.',
          'Elimina tablas anidadas, cuadros de texto flotantes, barras de nivel ("4/5 estrellas") y gráficos.',
          'En Chile, omite fotografía y RUT en formatos ATS salvo que la empresa los solicite de forma explícita.',
        ],
        tipLabel: 'Extensión ideal',
        tipBody: '1 página si tienes menos de 7–8 años de experiencia; máximo 2 páginas para perfiles senior o académicos.',
      },
      {
        id: 'paso-6',
        title: 'Haz la prueba del bloc de notas y exporta PDF + DOCX',
        summary:
          'Antes de subir el archivo al portal, comprueba que una máquina pueda leer el texto en el orden correcto.',
        bullets: [
          'Abre tu PDF final, selecciona todo el texto (Ctrl+A / Cmd+A), cópialo y pégalo en un bloc de notas plano.',
          'Verifica que las fechas, cargos y viñetas queden ordenados y sin caracteres rotos; si no se selecciona texto, tu PDF es una imagen y el ATS lo descartará.',
          'Guarda también una versión editable en Word (.docx), porque varios sistemas corporativos lo parsean mejor que ciertos PDFs.',
        ],
        tipLabel: 'Nombre del archivo',
        tipBody: 'Usa un nombre claro como Nombre_Apellido_Cargo_2026.pdf en lugar de CV_final_v4.pdf.',
      },
    ],
    exampleHeading: 'Ejemplo real: antes y después de adaptar un CV',
    exampleLead:
      'Mira cómo cambia el mismo perfil real al postular a una oferta específica en Chile, sin inventar experiencia nueva.',
    exampleOfferTitle: 'Oferta ejemplo: Desarrollador/a Backend Senior (TypeScript + PostgreSQL)',
    exampleOfferPortal: 'Get on Board · Híbrido Santiago',
    exampleOfferRequirements: [
      'Obligatorio: TypeScript / Node.js, diseño de APIs REST, optimización en PostgreSQL',
      'Deseable: Cloudflare Workers o AWS Lambda, observabilidad',
    ],
    exampleOfferNoise: 'Ruido ignorado del aviso: cláusula Ley 21.015, solicitud de renta líquida y beneficios estándar.',
    beforeBadge: 'Antes · CV genérico',
    beforeTitle: 'El mismo CV enviado a todas las ofertas',
    beforeHeadline: 'Ingeniera Informática · Desarrollo de Software',
    beforeSummary:
      'Profesional responsable y proactiva con experiencia en desarrollo web, bases de datos y trabajo en equipo.',
    beforeBullets: [
      'Desarrollo y mantención de sistemas internos para clientes de la empresa.',
      'Trabajo con bases de datos y mejora de rendimiento de aplicaciones.',
      'Soporte a usuarios y coordinación con otras áreas.',
    ],
    beforeVerdict: 'Problema: no menciona TypeScript, APIs REST ni PostgreSQL en las primeras líneas ni cuantifica impacto.',
    afterBadge: 'Después · CV adaptado',
    afterTitle: 'Misma trayectoria real, enfocada en el aviso',
    afterHeadline: 'Ingeniera Backend Senior · TypeScript, Node.js y PostgreSQL',
    afterSummary:
      'Ingeniera de software con 5 años diseñando APIs REST en TypeScript/Node.js y optimizando bases PostgreSQL de alto tráfico para plataformas B2B.',
    afterBullets: [
      'Diseñó y mantuvo APIs REST multi-tenant en TypeScript y Node.js atendiendo 120k solicitudes diarias.',
      'Redujo latencia de consultas críticas en PostgreSQL de 840 ms a 190 ms mediante índices compuestos y análisis EXPLAIN.',
      'Implementó alertas de latencia y trazabilidad de errores reduciendo incidentes en producción en 35%.',
    ],
    afterHonestyNote:
      'Honestidad verificada: la candidata no tenía experiencia en AWS Lambda, por lo que NO se agregó al CV.',
    afterVerdict: 'Resultado: coincidencia clara con los requisitos obligatorios, lectura inmediata y 100% defendible en entrevista.',
    pitfallsHeading: 'Errores frecuentes al adaptar CVs en Chile',
    pitfallsLead:
      'Evitar estos cinco tropiezos suele resolver la mayoría de los descartes silenciosos en portales locales.',
    pitfallsColMistake: 'Error común',
    pitfallsColImpact: 'Qué provoca en el filtro',
    pitfallsColFix: 'Cómo corregirlo',
    pitfallsRows: [
      {
        mistake: 'Plantillas de Canva en dos columnas con íconos',
        impact: 'Muchos ATS leen de izquierda a derecha cruzando columnas y mezclan fechas con habilidades.',
        fix: 'Usa una sola columna limpia con texto seleccionable y encabezados estándar.',
      },
      {
        mistake: 'Copiar palabras clave del aviso que no dominas',
        impact: 'Puedes pasar el filtro inicial, pero caer en la primera pregunta técnica o de caso.',
        fix: 'Incluye solo habilidades que puedas respaldar con un ejemplo real.',
      },
      {
        mistake: 'Incluir foto, RUT, estado civil o dirección exacta',
        impact: 'Aporta ruido visual, ocupa espacio valioso y no suma puntaje en sistemas ATS.',
        fix: 'Deja solo nombre, correo, teléfono, ciudad/país y enlace a LinkedIn o portafolio.',
      },
      {
        mistake: 'Responder en español a una oferta publicada en inglés',
        impact: 'Las palabras clave técnicas y funcionales no hacen match en el idioma del reclutador.',
        fix: 'Adapta el CV completo al mismo idioma en que está redactada la vacante.',
      },
      {
        mistake: 'Enviar un solo CV genérico a cargos distintos',
        impact: 'Tu experiencia más pertinente queda enterrada al final de la segunda página.',
        fix: 'Reordena titular, resumen y los 3 primeros logros para cada familia de cargo.',
      },
    ],
    faqHeading: 'Preguntas frecuentes sobre adaptar el CV',
    faqLead: 'Dudas habituales antes de postular a varias ofertas en paralelo.',
    faqItems: [
      {
        question: '¿Realmente hace falta adaptar el CV para cada oferta?',
        answer:
          'No hace falta reescribir todo desde cero, pero sí ajustar titular, resumen, orden de logros y terminología clave para cada aviso. Ese ajuste dirigido de 10 a 15 cambios concretos marca la diferencia entre pasar el filtro ATS o quedar fuera.',
      },
      {
        question: '¿Cuánto tiempo toma adaptar un CV manualmente?',
        answer:
          'Hecho con cuidado —leyendo la oferta, extrayendo requisitos, reescribiendo viñetas, verificando formato ATS y exportando en PDF y DOCX— suele tomar entre 25 y 40 minutos por cada postulación.',
      },
      {
        question: '¿Es mejor enviar el CV en PDF o en Word (.docx)?',
        answer:
          'Un PDF con texto seleccionable y una sola columna conserva el diseño intacto y es ideal para lectura humana y la mayoría de portales. Tener también el .docx limpio sirve cuando un sistema corporativo exige formato Word.',
      },
      {
        question: '¿Puedo usar IA para adaptar mi CV sin que invente experiencia?',
        answer:
          'Sí, siempre que la herramienta trabaje estrictamente sobre tu historial real y separe las habilidades faltantes en vez de inyectarlas en el documento. En Sastre laboral cada habilidad ausente se lista como brecha transparente y nunca se inventa.',
      },
    ],
    automateHeading: '¿Postulas a varias ofertas esta semana? Sáltate los 6 pasos manuales',
    automateLead:
      'Hacer todo este proceso a mano funciona, pero multiplicado por 10 postulaciones son horas de edición repetitiva. Con Sastre laboral subes tus CVs una sola vez, pegas el enlace de la oferta y obtienes tu versión a medida en PDF y Word (.docx) en segundos — sin inventar habilidades.',
    automateTimeCompare: [
      { label: 'Proceso manual en Word / Docs', value: '25–40 min por oferta' },
      { label: 'Con Sastre laboral (desde tu Perfil Maestro)', value: '< 1 min por enlace' },
    ],
    automateFooterNote: 'Acceso Beta Gratuito: 5 CVs a medida incluidos, sin tarjeta.',
    automateHomeLink: 'Ver todo lo que incluye Sastre laboral',
  },
  en: {
    metaTitle: 'How to Tailor Your CV to Every Job Offer | Sastre laboral',
    metaDescription:
      'Step-by-step guide to tailoring your resume for every job posting, passing ATS filters without fabricating skills, and automating the workflow from a single job link.',
    breadcrumbHome: 'Home',
    breadcrumbCurrent: 'Guide: tailor your CV to each job',
    readingTime: '7 min read',
    updatedLabel: 'Built for ATS and Chilean/LATAM job boards',
    h1: 'How to tailor your CV to every job offer (step by step)',
    lead: 'Sending the exact same generic resume to 30 openings usually leads to silence. Here is why tailoring works, how to do it manually in 6 concrete steps, and how to skip the repetitive work when applying at scale.',
    shortcutPrompt: 'Already know the manual playbook and want to skip straight ahead?',
    shortcutCta: 'Try pasting your job link below ↓',
    tocHeading: 'In this guide',
    tocItems: [
      { href: '#por-que-adaptar', label: 'Why tailoring your CV works' },
      { href: '#paso-a-paso', label: 'How to do it manually (6 steps)' },
      { href: '#antes-despues', label: 'Real example: before & after' },
      { href: '#errores-chile', label: 'Common ATS mistakes' },
      { href: '#preguntas-guia', label: 'FAQ' },
      { href: '#automatizar', label: 'Automate it from a job link' },
    ],
    whyHeading: 'Why tailoring your CV to each posting increases interviews',
    whyLead:
      'Most applications pass through two consecutive screens: automated ATS parsing and keyword ranking first, followed by a brief human scan.',
    whyItems: [
      {
        title: 'ATS parsers & recruiter keyword search',
        detail:
          'Platforms like Buk, AIRA, Workday, Greenhouse, and job-board filters compare exact job requirements against your plain text. If the role asks for "PostgreSQL query tuning" and your CV only says "database tasks", you lose relevance automatically.',
        figure: 'Screen 1',
      },
      {
        title: '6-to-10-second human first pass',
        detail:
          'Recruiters check your headline, summary, and the top two bullets of your latest role first. If they have to guess whether you fit the role, they move on.',
        figure: 'Screen 2',
      },
      {
        title: 'Fewer applications, higher callback rate',
        detail:
          'A one-size-fits-all CV dilutes your strongest proof points. Five focused applications consistently outperform fifty identical submissions.',
        figure: 'Impact',
      },
    ],
    whyChileNoteTitle: 'Filtering out regional job-post noise',
    whyChileNoteBody:
      'Many Chilean and LATAM job posts include boilerplate legal clauses (such as Ley 21.015 inclusion notices), salary expectation prompts, or standard perks. When tailoring manually, ignore that boilerplate and focus strictly on required technical and domain skills.',
    stepsHeading: 'How to tailor your CV manually in 6 steps',
    stepsLead:
      'If you prefer editing by hand in Word or Google Docs, follow this checklist to stay truthful and 100% ATS-readable.',
    steps: [
      {
        id: 'paso-1',
        title: 'Break the job post into required, preferred, and noise',
        summary:
          'Read the full listing and separate must-have qualifications from nice-to-have skills.',
        bullets: [
          'Highlight 5 to 8 recurring technical or domain keywords (tools, frameworks, methodologies).',
          'Separate mandatory requirements from preferred ("plus") items.',
          'Strip away portal boilerplate (legal disclaimers, benefits, salary clauses) so it does not skew your focus.',
        ],
        tipLabel: 'Estimated time',
        tipBody: '5 to 7 minutes per posting when done carefully.',
      },
      {
        id: 'paso-2',
        title: 'Map requirements to your real career (zero fabrication)',
        summary:
          'Never add a tool or skill you cannot back up with a real example during a live interview.',
        bullets: [
          'Mirror the posting’s exact phrasing when it describes work you genuinely did (e.g., "PostgreSQL" instead of just "databases").',
          'If you used a skill in a side project or coursework, label the context honestly.',
          'Leave missing skills out of the CV and prepare to address them if asked in an interview.',
        ],
        tipLabel: 'Anti-rejection rule',
        tipBody: 'Fabricated keywords are usually caught in the first 5 minutes of screening.',
      },
      {
        id: 'paso-3',
        title: 'Tune your headline and 3-line summary',
        summary:
          'This is the first block read by both ATS parsers and hiring managers. Make role alignment obvious immediately.',
        bullets: [
          'Align the headline under your name with the target role while keeping your real seniority.',
          'In 2–3 lines, combine years of experience, core domain, and 2–3 priority tools from the listing.',
          'Match the CV language to the exact language of the job posting (Spanish or English).',
        ],
        tipLabel: 'Practical tip',
        tipBody: 'Replace generic filler like "proactive team player" with concrete domain scope and outcomes.',
      },
      {
        id: 'paso-4',
        title: 'Reorder bullets around relevant proof and metrics',
        summary:
          'You do not need to rewrite your entire career—bring forward the achievements that prove you have solved similar problems.',
        bullets: [
          'Keep 3 to 5 strong bullets for recent relevant roles; trim older unrelated jobs to 1–2 lines.',
          'Use action verb + what you built or led + measurable result.',
          'Weave keywords into real accomplishment bullets instead of dumping them only in a bottom tag cloud.',
        ],
        tipLabel: 'Bullet formula',
        tipBody: '"Cut month-end close time from 5 to 2 days by automating reconciliations in SQL and Excel."',
      },
      {
        id: 'paso-5',
        title: 'Keep a clean single-column ATS layout',
        summary:
          'Multi-column Canva templates with skill bars and icons often scramble reading order when parsed by ATS software.',
        bullets: [
          'Use a single column, standard fonts, and conventional headings: Work Experience, Education, Skills, Languages.',
          'Remove nested tables, floating text boxes, star ratings, and decorative graphics.',
          'Skip photos and national ID numbers unless a specific employer explicitly asks for them.',
        ],
        tipLabel: 'Target length',
        tipBody: '1 page for under 7–8 years of experience; up to 2 pages for senior or academic tracks.',
      },
      {
        id: 'paso-6',
        title: 'Run the plain-text copy test and export PDF + DOCX',
        summary:
          'Before uploading, verify that a machine reads your file in the exact order you intended.',
        bullets: [
          'Open your exported PDF, select all text (Ctrl+A / Cmd+A), copy, and paste into a plain-text editor.',
          'Confirm dates, titles, and bullets stay intact; if text cannot be selected, the PDF is an image and ATS will drop it.',
          'Keep a clean editable Word (.docx) copy ready for corporate portals that prefer DOCX.',
        ],
        tipLabel: 'File naming',
        tipBody: 'Use a clean filename like Firstname_Lastname_Role_2026.pdf instead of resume_final_v4.pdf.',
      },
    ],
    exampleHeading: 'Real example: before and after tailoring',
    exampleLead:
      'See how the same real career profile changes for a specific job offer without inventing a single skill.',
    exampleOfferTitle: 'Sample posting: Senior Backend Engineer (TypeScript + PostgreSQL)',
    exampleOfferPortal: 'Get on Board · Hybrid Santiago',
    exampleOfferRequirements: [
      'Required: TypeScript / Node.js, REST API design, PostgreSQL query optimization',
      'Preferred: Cloudflare Workers or AWS Lambda, observability',
    ],
    exampleOfferNoise: 'Ignored boilerplate: Ley 21.015 notice, salary expectation prompt, standard perks.',
    beforeBadge: 'Before · Generic CV',
    beforeTitle: 'The same resume sent to every opening',
    beforeHeadline: 'Computer Engineer · Software Development',
    beforeSummary:
      'Responsible and proactive professional with experience in web development, databases, and teamwork.',
    beforeBullets: [
      'Developed and maintained internal systems for company clients.',
      'Worked with databases and improved application performance.',
      'Provided user support and coordinated with other teams.',
    ],
    beforeVerdict: 'Issue: hides TypeScript, REST APIs, and PostgreSQL and lacks measurable outcomes.',
    afterBadge: 'After · Tailored CV',
    afterTitle: 'Same real history, focused on the posting',
    afterHeadline: 'Senior Backend Engineer · TypeScript, Node.js & PostgreSQL',
    afterSummary:
      'Software engineer with 5 years building TypeScript/Node.js REST APIs and optimizing high-traffic PostgreSQL databases for B2B platforms.',
    afterBullets: [
      'Architected and maintained multi-tenant TypeScript/Node.js REST APIs handling 120k daily requests.',
      'Cut critical PostgreSQL query latency from 840 ms to 190 ms via composite indexes and EXPLAIN plans.',
      'Rolled out latency alerts and error tracing, reducing production incidents by 35%.',
    ],
    afterHonestyNote:
      'Verified honesty: the candidate had no AWS Lambda experience, so it was NOT added to the CV.',
    afterVerdict: 'Result: clear match on mandatory requirements, immediate scannability, 100% interview-ready.',
    pitfallsHeading: 'Common CV tailoring mistakes to avoid',
    pitfallsLead:
      'Fixing these five habits prevents most silent ATS rejections.',
    pitfallsColMistake: 'Common mistake',
    pitfallsColImpact: 'What happens in screening',
    pitfallsColFix: 'How to fix it',
    pitfallsRows: [
      {
        mistake: 'Two-column graphic templates with icons & skill bars',
        impact: 'Many ATS parsers read across columns and scramble dates with unrelated bullets.',
        fix: 'Use a clean single-column layout with selectable text and standard headings.',
      },
      {
        mistake: 'Stuffing keywords you do not actually know',
        impact: 'May pass initial parsing, then fails immediately during technical screening.',
        fix: 'Only include skills backed by real work, projects, or coursework.',
      },
      {
        mistake: 'Adding photos, national ID, or full street address',
        impact: 'Consumes valuable space and adds zero value for ATS matching.',
        fix: 'Keep only name, email, phone, city/country, and LinkedIn or portfolio link.',
      },
      {
        mistake: 'Applying in Spanish to an English job posting (or vice versa)',
        impact: 'Role titles and technical phrases miss recruiter keyword searches.',
        fix: 'Tailor the entire CV in the exact language of the job description.',
      },
      {
        mistake: 'Reusing one generic CV for different role tracks',
        impact: 'Your most relevant achievements stay buried on page two.',
        fix: 'Reorder headline, summary, and top bullets for each target role.',
      },
    ],
    faqHeading: 'Frequently asked questions',
    faqLead: 'Common questions when applying to multiple openings at once.',
    faqItems: [
      {
        question: 'Do I really need to tailor my CV for every single job?',
        answer:
          'You do not need a full rewrite from scratch, but tuning your headline, summary, bullet order, and exact terminology for each posting makes a measurable difference for both ATS ranking and recruiter readability.',
      },
      {
        question: 'How long does manual CV tailoring take?',
        answer:
          'Done properly—analyzing requirements, adjusting bullets, checking ATS formatting, and exporting clean PDF and DOCX files—it typically takes 25 to 40 minutes per application.',
      },
      {
        question: 'Should I submit my tailored CV as PDF or Word (.docx)?',
        answer:
          'A single-column PDF with selectable text preserves layout reliably and works on almost every board. Keeping a matching .docx file covers corporate portals that require Word.',
      },
      {
        question: 'Can AI tailor my CV without making up skills?',
        answer:
          'Yes—as long as it works strictly from your real Master Profile and flags missing requirements separately instead of fabricating them. Sastre laboral lists missing keywords transparently so every line remains truthful.',
      },
    ],
    automateHeading: 'Applying to several jobs this week? Skip the 6 manual steps',
    automateLead:
      'Doing this manually works, but across 10 applications it adds up to hours of repetitive editing. With Sastre laboral you upload your CVs once, paste any job link, and get a tailored ATS-ready PDF and Word (.docx) in seconds—with zero fabricated skills.',
    automateTimeCompare: [
      { label: 'Manual editing in Word / Docs', value: '25–40 min per job' },
      { label: 'With Sastre laboral (from your Master Profile)', value: '< 1 min per link' },
    ],
    automateFooterNote: 'Free Beta Access: 5 tailored CVs included, no card required.',
    automateHomeLink: 'Explore everything included in Sastre laboral',
  },
};

export function getGuideContent(locale: Locale): GuideContent {
  return GUIDE_CONTENT[locale];
}
