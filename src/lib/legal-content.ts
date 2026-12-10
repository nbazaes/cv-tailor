import type { Locale } from './i18n';

export type LegalDocKind = 'terms' | 'privacy';

export interface LegalSection {
  id: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  links?: Array<{ label: string; href: string }>;
}

export interface LegalDocument {
  title: string;
  metaTitle: string;
  metaDescription: string;
  lead: string;
  updatedLabel: string;
  updatedDate: string;
  backHomeLabel: string;
  siblingLabel: string;
  siblingHref: string;
  sections: LegalSection[];
}

const LAST_UPDATED_ES = '3 de diciembre de 2026';
const LAST_UPDATED_EN = 'December 3, 2026';

export function getLegalDocument(kind: LegalDocKind, locale: Locale): LegalDocument {
  if (kind === 'privacy') {
    return locale === 'es' ? PRIVACY_ES : PRIVACY_EN;
  }
  return locale === 'es' ? TERMS_ES : TERMS_EN;
}

const PRIVACY_ES: LegalDocument = {
  title: 'Política de privacidad',
  metaTitle: 'Política de privacidad: Sastre laboral',
  metaDescription:
    'Cómo recopilamos, usamos y protegemos tus datos en Sastre laboral. No vendemos ni cedemos tus datos; aquí detallamos qué guardamos y qué proveedores técnicos usamos.',
  lead:
    'En Sastre laboral recopilamos únicamente los datos necesarios para que puedas crear tu Perfil Maestro y adaptar tus currículums. No vendemos, alquilamos ni cedemos tus datos a terceros.',
  updatedLabel: 'Última actualización',
  updatedDate: LAST_UPDATED_ES,
  backHomeLabel: 'Volver al inicio',
  siblingLabel: 'Leer Términos y condiciones',
  siblingHref: '/terminos',
  sections: [
    {
      id: 'resumen',
      heading: '1. Lo esencial, en pocas palabras',
      paragraphs: [
        'Tu información laboral y tus currículums son tuyos. Solo los guardamos y procesamos para que la plataforma funcione: estructurar tu Perfil Maestro, compararlo con las ofertas que elijas y generar tus archivos PDF y Word (.docx).',
        'No vendemos ni cedemos tus datos a anunciantes, reclutadores ni terceros. Todo lo que subes y generas permanece en nuestras bases de datos y almacenamiento interno, aislado bajo tu cuenta autenticada.',
      ],
    },
    {
      id: 'que-datos',
      heading: '2. Qué datos recopilamos y para qué',
      paragraphs: ['Recopilamos únicamente la información que entregas al usar la aplicación:'],
      bullets: [
        'Datos de cuenta: tu correo electrónico, nombre e identificador de usuario para autenticar tu sesión y mantener tu espacio privado separado del resto.',
        'Tus CVs originales y tu Perfil Maestro: los archivos que subes (PDF, DOCX, ODT o TXT) y los datos estructurados de tu experiencia, educación, proyectos y habilidades.',
        'Ofertas laborales y CVs adaptados: los enlaces o textos de ofertas que ingresas, los resultados del análisis ATS y los documentos PDF y DOCX que generas para que puedas editarlos o volver a descargarlos.',
        'Prueba rápida sin cuenta (invitado): si usas la prueba gratuita única sin registrarte, procesamos el CV y la oferta que envías, guardamos una cookie técnica HttpOnly (sl_guest_trial) y un hash irreversible (SHA-256) de tu dirección IP únicamente para hacer cumplir el límite de una prueba por visitante.',
        'Lista de aviso opcional: si decides anotarte para el futuro Pase Pro, guardamos tu correo únicamente para avisarte cuando esté disponible.',
        'Preferencias técnicas y seguridad anti-bot: guardamos tu idioma elegido en una cookie técnica (sl_locale), tu preferencia de tema claro u oscuro en localStorage y el estado local del borrador/prueba en el navegador. En los formularios públicos aplicamos verificación anti-bot con Cloudflare Turnstile y límites de frecuencia por IP. No usamos cookies publicitarias ni rastreadores de anuncios.',
      ],
    },
    {
      id: 'no-hacemos',
      heading: '3. Qué no hacemos con tu información',
      paragraphs: ['Para evitar dudas, nuestro compromiso es directo:'],
      bullets: [
        'No vendemos ni comercializamos tus datos personales ni tus CVs.',
        'No cedemos tu información a bolsas de empleo, reclutadores externos ni redes de publicidad.',
        'No hacemos públicos tus archivos ni permitimos que otros usuarios accedan a tu perfil o historial.',
      ],
    },
    {
      id: 'arquitectura-privacidad',
      heading: '4. Cómo protegemos y aislamos tus archivos',
      paragraphs: [
        'La privacidad en Sastre laboral no depende solo de una declaración de buenas prácticas, sino de cómo está construida la plataforma:',
      ],
      bullets: [
        'Aislamiento de archivos en almacenamiento privado: cada CV subido y cada PDF o DOCX generado se guarda en Cloudflare R2 bajo un prefijo exclusivo para tu cuenta, sin URLs públicas ni acceso cruzado entre usuarios.',
        'Base de datos protegida por cuenta: tu Perfil Maestro y tu historial en PostgreSQL (Supabase) operan con Row Level Security (RLS) y validación de sesión autenticada vía Clerk en cada solicitud.',
        'Cero cookies publicitarias ni rastreadores: solo usamos cookies y almacenamiento técnico mínimo (sl_locale para el idioma, sl_guest_trial para recuperar tu prueba invitada única y tu preferencia de tema claro u oscuro en localStorage), además de Cloudflare Turnstile para frenar bots sin perfiles publicitarios.',
        'Procesamiento puntual para adaptar tu CV: el texto de tus CVs y ofertas se envía a Google Gemini API únicamente para estructurar tu perfil y redactar las adaptaciones que solicitas.',
      ],
    },
    {
      id: 'proveedores',
      heading: '5. Servicios externos que hacen funcionar la plataforma',
      paragraphs: [
        'Aunque Sastre laboral solo almacena tus datos en sus bases de datos internas y no los vende ni cede, la aplicación depende de proveedores tecnológicos especializados para operar. Cada proveedor procesa la parte técnica que le corresponde bajo sus propias políticas de privacidad y seguridad:',
      ],
      bullets: [
        'Google Gemini API (Google): recibe el contenido de los CVs y ofertas que envías para extraer tu perfil y redactar las adaptaciones.',
        'Clerk: gestiona el registro, el inicio de sesión y la seguridad de tu cuenta autenticada.',
        'Supabase: aloja nuestra base de datos PostgreSQL interna donde se guardan tu Perfil Maestro, tus adaptaciones y la lista de aviso opcional.',
        'Cloudflare (Workers, R2, Rate Limiting y Turnstile): ejecuta la aplicación web, almacena de forma privada tus archivos originales y CVs exportados en PDF/DOCX, aplica límites de frecuencia y verifica envíos en formularios públicos mediante Cloudflare Turnstile para prevenir spam y abuso automatizado.',
        'Google Fonts (Google): sirve las tipografías web de la interfaz (Instrument Sans, Figtree y JetBrains Mono) directamente al navegador.',
      ],
      links: [
        { label: 'Privacidad de Google', href: 'https://policies.google.com/privacy' },
        { label: 'Privacidad de Clerk', href: 'https://clerk.com/legal/privacy' },
        { label: 'Privacidad de Supabase', href: 'https://supabase.com/privacy' },
        { label: 'Privacidad de Cloudflare', href: 'https://www.cloudflare.com/privacypolicy/' },
      ],
    },
    {
      id: 'enlaces-externos',
      heading: '6. Enlaces de ofertas laborales',
      paragraphs: [
        'Cuando pegas la URL pública de una oferta laboral, nuestro servidor consulta esa página únicamente para leer el texto del aviso. Si un portal bloquea la lectura automática o pide iniciar sesión, puedes pegar el texto manualmente.',
      ],
    },
    {
      id: 'extension-chrome',
      heading: '7. Extensión de navegador (Chrome y Firefox)',
      paragraphs: [
        'La extensión oficial de Sastre laboral para Google Chrome y Mozilla Firefox sigue los mismos principios de privacidad y mínimo acceso que la aplicación web:',
      ],
      bullets: [
        'Lectura estrictamente bajo demanda: la extensión solo lee el título, empresa, ubicación y descripción de la pestaña activa cuando pulsas explícitamente «Leer oferta de esta pestaña». No monitorea tu navegación en segundo plano ni recopila historial de páginas visitadas.',
        'Permisos mínimos por dominio: utiliza únicamente permisos técnicos necesarios (panel lateral, almacenamiento local, pestaña activa y permiso opcional por dominio solicitado la primera vez que lees una oferta en un sitio). Nunca lee contraseñas ni cookies de otros portales.',
        'Token personal revocable: al autorizar la extensión desde tu cuenta se genera un token revocable guardado localmente en chrome.storage.local y almacenado en nuestros servidores únicamente como hash criptográfico SHA-256. Puedes desconectar y revocar el acceso en cualquier momento desde el panel lateral.',
      ],
    },
    {
      id: 'control',
      heading: '8. Conservación y control sobre tus datos',
      paragraphs: [
        'Conservamos tu Perfil Maestro y tus CVs adaptados mientras mantengas tu cuenta activa para que puedas reutilizarlos y descargarlos cuando los necesites.',
        'Puedes editar tu información en cualquier momento desde tu Perfil Maestro, eliminar CVs adaptados desde tu espacio de trabajo o eliminar tu cuenta desde la gestión de cuenta de tu perfil de usuario.',
      ],
    },
    {
      id: 'cambios',
      heading: '9. Cambios en esta política y contacto',
      paragraphs: [
        'Si realizamos cambios relevantes en cómo manejamos la privacidad o en los proveedores que utilizamos, actualizaremos esta página y la fecha visible al comienzo del documento.',
        'Si tienes dudas sobre tus datos o deseas solicitar la eliminación completa de tu cuenta y archivos, escríbenos a contacto@bazaes.cl.',
      ],
      links: [{ label: 'contacto@bazaes.cl', href: 'mailto:contacto@bazaes.cl' }],
    },
  ],
};

const PRIVACY_EN: LegalDocument = {
  title: 'Privacy Policy',
  metaTitle: 'Privacy Policy: Sastre laboral',
  metaDescription:
    'How Sastre laboral collects, uses, and protects your data. We never sell or share your data; here is what we store and which infrastructure providers power the service.',
  lead:
    'Sastre laboral only collects the data needed for you to build your Master Profile and tailor your resumes. We do not sell, rent, or share your personal data with third parties.',
  updatedLabel: 'Last updated',
  updatedDate: LAST_UPDATED_EN,
  backHomeLabel: 'Back to home',
  siblingLabel: 'Read Terms and Conditions',
  siblingHref: '/en/terms',
  sections: [
    {
      id: 'summary',
      heading: '1. The short version',
      paragraphs: [
        'Your career history and resumes belong to you. We only store and process them so the app works: building your Master Profile, comparing it against the job postings you choose, and generating your PDF and Word (.docx) files.',
        'We never sell or hand over your data to advertisers, recruiters, or third parties. Everything you upload and generate stays in our internal databases and private storage, isolated under your authenticated account.',
      ],
    },
    {
      id: 'data-collected',
      heading: '2. What data we collect and why',
      paragraphs: ['We only collect the information you provide while using Sastre laboral:'],
      bullets: [
        'Account information: your email address, name, and user identifier to authenticate your session and keep your workspace private.',
        'Source resumes and Master Profile: the resume files you upload (PDF, DOCX, ODT, or TXT) and the structured career data you save (experience, education, projects, and skills).',
        'Job postings and tailored resumes: the job URLs or descriptions you paste, ATS match results, and the PDF and DOCX files generated so you can edit and re-download them.',
        'One-time guest trial (no account): if you use the single frictionless guest trial without signing up, we process the CV and job posting you submit, set an HttpOnly functional cookie (sl_guest_trial), and store a one-way cryptographic hash (SHA-256) of your IP address solely to enforce the one-trial-per-visitor limit.',
        'Optional waitlist email: if you sign up to hear about the future Pro Pass, we store your email solely to send that one-time notification.',
        'Functional browser preferences and anti-bot checks: we store your language choice in a functional cookie (sl_locale), your light/dark theme override in localStorage, and draft/trial UI state in browser storage. Public forms use Cloudflare Turnstile verification and IP rate limiting to stop automated abuse. We do not use advertising cookies or ad trackers.',
      ],
    },
    {
      id: 'what-we-dont-do',
      heading: '3. What we do not do with your data',
      paragraphs: ['Our commitment is straightforward:'],
      bullets: [
        'We do not sell or monetize your personal data or resumes.',
        'We do not share your profile with external recruiters, job boards, or ad networks.',
        'We never expose your documents publicly or allow other users to view your workspace.',
      ],
    },
    {
      id: 'privacy-architecture',
      heading: '4. How we isolate and protect your files',
      paragraphs: [
        'Privacy in Sastre laboral is enforced by architecture, not just by policy:',
      ],
      bullets: [
        'Isolated private file storage: every uploaded CV and exported PDF or DOCX is stored in Cloudflare R2 under an exclusive per-user prefix, with no public URLs and no cross-account access.',
        'Per-account database isolation: your Master Profile and tailored CV history in PostgreSQL (Supabase) run with Row Level Security (RLS) and authenticated Clerk session checks on every request.',
        'Zero ad cookies or trackers: we only use minimal functional storage (sl_locale for language, sl_guest_trial to reopen your one-time guest trial, and your light/dark theme override in localStorage), plus Cloudflare Turnstile to block bots without ad profiling.',
        'On-demand processing for tailoring: your CV and job description text is sent to the Google Gemini API solely to structure your profile and draft the tailored versions you request.',
      ],
    },
    {
      id: 'providers',
      heading: '5. Third-party infrastructure providers',
      paragraphs: [
        'While Sastre laboral keeps your records in its internal databases and never sells them, the platform relies on specialized technology providers to operate. Each provider handles its technical role according to its own privacy policy and terms:',
      ],
      bullets: [
        'Google Gemini API (Google): processes the resume and job description text you submit to structure your profile and draft tailored versions.',
        'Clerk: handles sign-up, sign-in, and authenticated user sessions.',
        'Supabase: hosts our internal PostgreSQL database storing your Master Profile, tailored resume history, and optional waitlist entry.',
        'Cloudflare (Workers, R2, Rate Limiting, and Turnstile): runs the web application, privately stores your uploaded resumes and exported PDF/DOCX files, enforces rate limits, and verifies public form submissions through Cloudflare Turnstile to prevent spam and automated abuse.',
        'Google Fonts (Google): delivers the interface web fonts (Instrument Sans, Figtree, and JetBrains Mono) directly to your browser.',
      ],
      links: [
        { label: 'Google Privacy Policy', href: 'https://policies.google.com/privacy' },
        { label: 'Clerk Privacy Policy', href: 'https://clerk.com/legal/privacy' },
        { label: 'Supabase Privacy Policy', href: 'https://supabase.com/privacy' },
        { label: 'Cloudflare Privacy Policy', href: 'https://www.cloudflare.com/privacypolicy/' },
      ],
    },
    {
      id: 'external-links',
      heading: '6. Public job posting links',
      paragraphs: [
        'When you submit a public job URL, our server fetches that page solely to read the job description. If a job board blocks automated reading or requires sign-in, you can paste the text directly instead.',
      ],
    },
    {
      id: 'chrome-extension',
      heading: '7. Browser Extension (Chrome & Firefox)',
      paragraphs: [
        'The official Sastre laboral browser extension for Google Chrome and Mozilla Firefox follows the same privacy and least-privilege principles as the web application:',
      ],
      bullets: [
        'Strictly on-demand reading: the extension only reads the role title, company, location, and description of your active tab when you explicitly click "Read job from this tab". It never monitors your browsing in the background or collects browsing history.',
        'Minimal per-site permissions: it only requests essential technical permissions (side panel, local storage, active tab, and an optional per-domain host permission asked the first time you read a posting on a site). It never reads passwords or cookies from other websites.',
        'Revocable personal token: authorizing the extension issues a scoped, revocable token stored locally in chrome.storage.local and saved on our servers strictly as a SHA-256 cryptographic hash. You can disconnect and revoke access at any time from the Side Panel.',
      ],
    },
    {
      id: 'control',
      heading: '8. Retention and your control',
      paragraphs: [
        'We retain your Master Profile and tailored resumes while your account remains active so you can reuse and download them whenever you apply.',
        'You can edit your Master Profile at any time, delete tailored resumes from your workspace, or delete your account through your Clerk account management settings.',
      ],
    },
    {
      id: 'changes',
      heading: '9. Updates and contact',
      paragraphs: [
        'If we make meaningful changes to how we handle privacy or to the providers we rely on, we will update this page and reflect the new date at the top.',
        'If you have questions about your data or want to request full deletion of your account and files, email us at contacto@bazaes.cl.',
      ],
      links: [{ label: 'contacto@bazaes.cl', href: 'mailto:contacto@bazaes.cl' }],
    },
  ],
};

const TERMS_ES: LegalDocument = {
  title: 'Términos y condiciones',
  metaTitle: 'Términos y condiciones: Sastre laboral',
  metaDescription:
    'Condiciones de uso de Sastre laboral en lenguaje claro: propiedad de tus CVs, revisión final, acceso Beta, uso aceptable y límites de responsabilidad.',
  lead:
    'Estas reglas explican de forma clara cómo funciona Sastre laboral, qué puedes esperar del servicio y cuáles son tus responsabilidades al usarlo.',
  updatedLabel: 'Última actualización',
  updatedDate: LAST_UPDATED_ES,
  backHomeLabel: 'Volver al inicio',
  siblingLabel: 'Leer Política de privacidad',
  siblingHref: '/privacidad',
  sections: [
    {
      id: 'aceptacion',
      heading: '1. Aceptación y alcance del servicio',
      paragraphs: [
        'Al crear una cuenta o utilizar Sastre laboral aceptas estos Términos y condiciones y nuestra Política de privacidad. Si no estás de acuerdo con alguna parte, por favor no uses la plataforma.',
        'Sastre laboral es una herramienta web (actualmente en Beta pública) que consolida tu experiencia laboral en un Perfil Maestro, compara tu trayectoria con ofertas de trabajo y genera versiones adaptadas en formato PDF y Word (.docx).',
      ],
    },
    {
      id: 'cuenta',
      heading: '2. Tu cuenta y seguridad',
      paragraphs: [
        'El acceso a las funciones privadas se gestiona mediante cuentas autenticadas. Eres responsable de mantener la confidencialidad de tus credenciales y de cualquier actividad realizada desde tu cuenta.',
        'Para usar el servicio debes tener edad legal suficiente según las leyes de tu país o contar con la autorización correspondiente.',
      ],
    },
    {
      id: 'contenido',
      heading: '3. Propiedad y veracidad de tus documentos',
      paragraphs: [
        'Conservas en todo momento la propiedad completa de tus CVs originales, los datos de tu Perfil Maestro y los CVs adaptados que generes. Solo nos autorizas a procesarlos técnicamente para prestarte el servicio.',
        'Aunque Sastre laboral está diseñado con reglas estrictas para no inventar experiencia ni habilidades, las herramientas asistidas por inteligencia artificial pueden cometer errores de redacción o interpretación. Eres responsable de revisar y validar cada CV antes de enviarlo a una postulación.',
      ],
    },
    {
      id: 'uso-aceptable',
      heading: '4. Uso aceptable',
      paragraphs: ['Al usar la plataforma te comprometes a no:'],
      bullets: [
        'Subir contenido ilegal, malicioso o que infrinja derechos de terceros.',
        'Intentar vulnerar la seguridad, acceder a datos de otras cuentas o eludir los límites técnicos del servicio.',
        'Realizar solicitudes automatizadas masivas, scraping abusivo o cualquier uso que degrade la disponibilidad para otros usuarios.',
      ],
    },
    {
      id: 'beta-limites',
      heading: '5. Acceso Beta, cupos y futuros planes',
      paragraphs: [
        'Sastre laboral se encuentra en fase Beta pública. Podemos ajustar funciones, establecer límites razonables de uso (como el cupo de adaptaciones gratuitas) o realizar mantenimientos para mejorar la plataforma.',
        'Los cupos y límites de uso se aplican por cuenta: cada CV confeccionado desde la extensión de navegador (Chrome o Firefox) cuenta de igual manera dentro de tu cupo gratuito (por ejemplo, los 5 CVs incluidos en la Beta) y de tus límites diarios, compartidos con la aplicación web.',
        'El acceso Beta actual no requiere tarjeta de crédito. Si en el futuro incorporamos modalidades de pago como el Pase de Búsqueda Pro, informaremos claramente sus precios y condiciones antes de realizar cualquier cobro.',
      ],
    },
    {
      id: 'propiedad-intelectual',
      heading: '6. Licencia de código abierto (AGPL-3.0) y propiedad intelectual',
      paragraphs: [
        'El código fuente de Sastre laboral es software libre publicado bajo la licencia GNU Affero General Public License v3.0 (AGPL-3.0-only). Puedes consultar, copiar, modificar y redistribuir el código cumpliendo sus términos: en particular, si modificas el software y lo ofreces como servicio en red a terceros, debes poner a disposición el código fuente modificado bajo la misma licencia AGPL-3.0 y conservar los avisos de autoría y licencia.',
        'Las bibliotecas y recursos de terceros integrados mantienen sus propias licencias permisivas (MIT, Apache-2.0 y SIL OFL-1.1), documentadas en el archivo THIRD_PARTY_NOTICES.md del repositorio. La licencia del código fuente no otorga derechos sobre el nombre comercial, marca o dominio oficial de Sastre laboral (sastre.bazaes.cl).',
      ],
      links: [
        { label: 'Licencia GNU AGPL-3.0', href: 'https://www.gnu.org/licenses/agpl-3.0.html' },
      ],
    },
    {
      id: 'garantias',
      heading: '7. Disponibilidad y exención de garantías',
      paragraphs: [
        'El servicio se ofrece «tal cual» y «según disponibilidad». No garantizamos entrevistas, ofertas laborales ni resultados específicos en procesos de selección, ni la disponibilidad ininterrumpida de servicios externos de los que depende la plataforma (como Google Gemini, Clerk, Supabase, Cloudflare o portales de empleo de terceros).',
      ],
    },
    {
      id: 'responsabilidad',
      heading: '8. Limitación de responsabilidad',
      paragraphs: [
        'En la máxima medida permitida por la ley aplicable, Sastre laboral no será responsable por daños indirectos, pérdida de oportunidades laborales, pérdida de datos causada por terceros o interrupciones ajenas a nuestro control razonable.',
      ],
    },
    {
      id: 'cambios',
      heading: '9. Terminación, cambios y contacto',
      paragraphs: [
        'Puedes dejar de usar el servicio y cerrar tu cuenta en cualquier momento. También podemos suspender o cancelar cuentas que incumplan estos términos o pongan en riesgo la plataforma.',
        'Podemos actualizar estos términos cuando el servicio evolucione. La versión vigente estará siempre disponible en esta página con su fecha de actualización. Para consultas sobre estos términos, escríbenos a contacto@bazaes.cl.',
      ],
      links: [{ label: 'contacto@bazaes.cl', href: 'mailto:contacto@bazaes.cl' }],
    },
  ],
};

const TERMS_EN: LegalDocument = {
  title: 'Terms and Conditions',
  metaTitle: 'Terms and Conditions: Sastre laboral',
  metaDescription:
    'Plain-language terms of use for Sastre laboral: resume ownership, final review responsibility, Beta access, acceptable use, and liability limits.',
  lead:
    'These terms explain in plain language how Sastre laboral works, what you can expect from the service, and your responsibilities when using it.',
  updatedLabel: 'Last updated',
  updatedDate: LAST_UPDATED_EN,
  backHomeLabel: 'Back to home',
  siblingLabel: 'Read Privacy Policy',
  siblingHref: '/en/privacy',
  sections: [
    {
      id: 'acceptance',
      heading: '1. Acceptance and scope of service',
      paragraphs: [
        'By creating an account or using Sastre laboral, you agree to these Terms and Conditions and our Privacy Policy. If you do not agree, please do not use the service.',
        'Sastre laboral is a web tool (currently in Public Beta) that organizes your career history into a Master Profile, compares it against job descriptions, and exports tailored resumes in PDF and Word (.docx) formats.',
      ],
    },
    {
      id: 'account',
      heading: '2. Your account and security',
      paragraphs: [
        'Access to private workspace features requires an authenticated account. You are responsible for safeguarding your login credentials and for all activity under your account.',
        'You must meet the minimum legal age in your jurisdiction (or have appropriate authorization) to use the platform.',
      ],
    },
    {
      id: 'content',
      heading: '3. Ownership and accuracy of your documents',
      paragraphs: [
        'You keep 100% ownership of your uploaded resumes, Master Profile data, and tailored outputs. You grant us permission solely to process that content to deliver the service to you.',
        'Although Sastre laboral is built with strict guardrails against inventing skills or experience, AI-assisted tools can still make wording or interpretation mistakes. You are responsible for reviewing and verifying every resume before sending it to an employer.',
      ],
    },
    {
      id: 'acceptable-use',
      heading: '4. Acceptable use',
      paragraphs: ['When using Sastre laboral, you agree not to:'],
      bullets: [
        'Upload unlawful, harmful, or infringing content.',
        'Attempt to bypass security controls, access other users’ data, or circumvent usage limits.',
        'Run abusive automated scraping, excessive bulk requests, or anything that degrades the service for others.',
      ],
    },
    {
      id: 'beta-limits',
      heading: '5. Beta access, limits, and future plans',
      paragraphs: [
        'Sastre laboral is currently in Public Beta. We may update features, apply reasonable usage quotas (such as free tailored CV allowances), or perform maintenance to improve reliability.',
        'Quotas and usage limits apply per account: resumes tailored through the browser extension (Chrome or Firefox) count identically toward your free allowance (such as the 5 Beta CVs) and daily limits, shared with the web application.',
        'Current Beta access requires no credit card. If we introduce paid options in the future (such as the Pro Search Pass), prices and terms will be clearly presented before any charge.',
      ],
    },
    {
      id: 'ip',
      heading: '6. Open-source license (AGPL-3.0) and intellectual property',
      paragraphs: [
        'The source code of Sastre laboral is free and open-source software licensed under the GNU Affero General Public License v3.0 (AGPL-3.0-only). You may inspect, copy, modify, and redistribute the code under its terms: notably, if you modify the software and make it available to users over a network, you must provide the modified source code under AGPL-3.0 and preserve copyright and license notices.',
        'Third-party libraries and assets remain governed by their own permissive open-source licenses (MIT, Apache-2.0, and SIL OFL-1.1), documented in THIRD_PARTY_NOTICES.md in the repository. The source code license does not grant trademark rights over the Sastre laboral name, branding, or official domain (sastre.bazaes.cl).',
      ],
      links: [
        { label: 'GNU AGPL-3.0 License', href: 'https://www.gnu.org/licenses/agpl-3.0.html' },
      ],
    },
    {
      id: 'disclaimers',
      heading: '7. Availability and disclaimers',
      paragraphs: [
        'The service is provided “as is” and “as available.” We do not guarantee interviews, job offers, or hiring outcomes, nor uninterrupted availability of external providers or third-party job boards (including Google Gemini, Clerk, Supabase, and Cloudflare).',
      ],
    },
    {
      id: 'liability',
      heading: '8. Limitation of liability',
      paragraphs: [
        'To the fullest extent permitted by applicable law, Sastre laboral is not liable for indirect or consequential damages, missed job opportunities, or outages caused by third-party services outside our reasonable control.',
      ],
    },
    {
      id: 'changes',
      heading: '9. Termination, updates, and contact',
      paragraphs: [
        'You may stop using Sastre laboral and close your account at any time. We may suspend or terminate accounts that violate these terms or threaten platform security.',
        'We may update these terms as the product evolves. The current version will always be published on this page with its latest revision date. For questions about these terms, reach us at contacto@bazaes.cl.',
      ],
      links: [{ label: 'contacto@bazaes.cl', href: 'mailto:contacto@bazaes.cl' }],
    },
  ],
};
