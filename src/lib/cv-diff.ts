import { normalizeSkillToken } from './ats-matcher';
import type { Locale } from './i18n';
import type { JobConstraints, MasterProfile, TailoredCV } from '../types/cv';

export interface CvDiffReport {
  hasAnyChange: boolean;
  headlineChanged: boolean;
  summaryChanged: boolean;
  experienceReordered: boolean;
  rewrittenBulletsCount: number;
  skillsChanged: boolean;
  omittedProjects: string[];
  omittedEducation: string[];
  changedExpBullets: Record<number, boolean[]>;
  changedPrjBullets: Record<number, boolean[]>;
  summaryItems: string[];
}

function normalizeComparableText(text: string | undefined | null): string {
  return (text || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function computeCvDiff(
  masterProfile: MasterProfile | null | undefined,
  cv: TailoredCV,
  locale: Locale
): CvDiffReport {
  const isEs = locale === 'es';

  if (!masterProfile) {
    return {
      hasAnyChange: false,
      headlineChanged: false,
      summaryChanged: false,
      experienceReordered: false,
      rewrittenBulletsCount: 0,
      skillsChanged: false,
      omittedProjects: [],
      omittedEducation: [],
      changedExpBullets: {},
      changedPrjBullets: {},
      summaryItems: [],
    };
  }

  const headlineChanged =
    Boolean(cv.contact?.headline?.trim()) &&
    normalizeComparableText(masterProfile.contact?.headline) !==
      normalizeComparableText(cv.contact?.headline);

  const summaryChanged =
    Boolean(cv.summary?.trim()) &&
    normalizeComparableText(masterProfile.summary) !== normalizeComparableText(cv.summary);

  const mpExpOrder = (masterProfile.experience || []).map(
    (e) => e.id || normalizeComparableText(`${e.role}-${e.company}`)
  );
  const cvExpOrder = (cv.experience || []).map(
    (e) => e.id || normalizeComparableText(`${e.role}-${e.company}`)
  );
  const sharedMpExp = mpExpOrder.filter((id) => cvExpOrder.includes(id));
  const experienceReordered =
    sharedMpExp.length > 1 &&
    sharedMpExp.some((id, idx) => cvExpOrder[idx] !== id);

  const mpBulletSet = new Set(
    [
      ...(masterProfile.experience || []).flatMap((e) => e.highlights || []),
      ...(masterProfile.projects || []).flatMap((p) => p.highlights || []),
    ]
      .map(normalizeComparableText)
      .filter(Boolean)
  );

  let rewrittenBulletsCount = 0;
  const changedExpBullets: Record<number, boolean[]> = {};
  (cv.experience || []).forEach((exp, expIdx) => {
    changedExpBullets[expIdx] = (exp.highlights || []).map((b) => {
      const norm = normalizeComparableText(b);
      const changed = Boolean(norm && !mpBulletSet.has(norm));
      if (changed) rewrittenBulletsCount += 1;
      return changed;
    });
  });

  const changedPrjBullets: Record<number, boolean[]> = {};
  (cv.projects || []).forEach((prj, prjIdx) => {
    changedPrjBullets[prjIdx] = (prj.highlights || []).map((b) => {
      const norm = normalizeComparableText(b);
      const changed = Boolean(norm && !mpBulletSet.has(norm));
      if (changed) rewrittenBulletsCount += 1;
      return changed;
    });
  });

  const mpSkillsNorm = (masterProfile.skills || []).map(normalizeSkillToken).filter(Boolean);
  const cvSkillsNorm = (cv.skills || []).map(normalizeSkillToken).filter(Boolean);
  const skillsChanged = mpSkillsNorm.join('|') !== cvSkillsNorm.join('|');

  const cvPrjNames = new Set((cv.projects || []).map((p) => normalizeComparableText(p.name)));
  const omittedProjects = (masterProfile.projects || [])
    .filter((p) => p.name?.trim() && !cvPrjNames.has(normalizeComparableText(p.name)))
    .map((p) => p.name.trim());

  const cvEduInsts = new Set(
    (cv.education || []).map((e) => normalizeComparableText(e.institution))
  );
  const omittedEducation = (masterProfile.education || [])
    .filter(
      (e) => e.institution?.trim() && !cvEduInsts.has(normalizeComparableText(e.institution))
    )
    .map((e) => e.institution.trim());

  const summaryItems: string[] = [];

  if (headlineChanged) {
    summaryItems.push(
      isEs
        ? `Titular ajustado a «${cv.contact.headline}».`
        : `Headline tailored to “${cv.contact.headline}”.`
    );
  }
  if (summaryChanged) {
    summaryItems.push(
      isEs
        ? 'Resumen profesional reformulado con las palabras clave verificadas de tu perfil.'
        : 'Professional summary rewritten around your verified matching keywords.'
    );
  }
  if (experienceReordered) {
    summaryItems.push(
      isEs
        ? 'Experiencia laboral reordenada priorizando relevancia técnica para el puesto.'
        : 'Work experience reordered to put your most relevant role first.'
    );
  }
  if (rewrittenBulletsCount > 0) {
    summaryItems.push(
      isEs
        ? `${rewrittenBulletsCount} ${rewrittenBulletsCount === 1 ? 'viñeta adaptada' : 'viñetas adaptadas'} respecto a tu Perfil Maestro.`
        : `${rewrittenBulletsCount} achievement ${rewrittenBulletsCount === 1 ? 'bullet' : 'bullets'} adapted from your Master Profile.`
    );
  }
  if (skillsChanged) {
    summaryItems.push(
      isEs
        ? `Sección de habilidades reagrupada y filtrada por prioridad (${cv.skills.length} habilidades).`
        : `Skills section prioritized and normalized (${cv.skills.length} skills).`
    );
  }
  if (omittedProjects.length > 0) {
    summaryItems.push(
      isEs
        ? `Proyectos no incluidos en esta versión: ${omittedProjects.join(', ')}.`
        : `Projects omitted in this version: ${omittedProjects.join(', ')}.`
    );
  }
  if (omittedEducation.length > 0) {
    summaryItems.push(
      isEs
        ? `Estudios secundarios omitidos por espacio: ${omittedEducation.join(', ')}.`
        : `Secondary education entries omitted for space: ${omittedEducation.join(', ')}.`
    );
  }

  const hasAnyChange = summaryItems.length > 0;
  if (!hasAnyChange) {
    summaryItems.push(
      isEs
        ? 'Sin cambios necesarios: tu Perfil Maestro ya calzaba directamente con esta oferta.'
        : 'No changes needed: your Master Profile already matched this job directly.'
    );
  }

  return {
    hasAnyChange,
    headlineChanged,
    summaryChanged,
    experienceReordered,
    rewrittenBulletsCount,
    skillsChanged,
    omittedProjects,
    omittedEducation,
    changedExpBullets,
    changedPrjBullets,
    summaryItems,
  };
}

/**
 * Extracts practical / knockout warnings ("Before applying") combining structured `jobConstraints`
 * and deterministic text heuristics (so even older saved runs surface location/hybrid/language alerts).
 */
export function buildPreApplyWarnings(params: {
  masterProfile?: MasterProfile | null;
  cv: TailoredCV;
  jobDescription?: string;
  locale: Locale;
}): string[] {
  const { masterProfile, cv, jobDescription = '', locale } = params;
  const isEs = locale === 'es';
  const warnings: string[] = [];

  const constraints: JobConstraints = { ...(cv.jobConstraints || {}) };
  const jdText = jobDescription.trim();

  // Backfill heuristics for previously saved runs that did not have `jobConstraints`
  if (jdText) {
    if (!constraints.workMode || constraints.workMode === 'unspecified') {
      if (/\bhybrid\s+work|\btrabajo\s+h[íi]brido|\bmodalidad\s+h[íi]brida|\bon-?site\s+in\b/i.test(jdText)) {
        constraints.workMode = 'hybrid';
      } else if (/\b100%\s*on-?site|\bpresencial\b/i.test(jdText)) {
        constraints.workMode = 'onsite';
      }
    }

    if (!constraints.location) {
      const distributedMatch = jdText.match(
        /\b(?:distributed\s+across|based\s+in|located\s+in|offices?\s+in)\s+([A-ZÀ-ÿ][\wÀ-ÿ\s,/&-]{2,45}?)(?:[.,;]|working\s+closely|\band\s+other\b)/
      );
      const natixisCountryMatch = jdText.match(/\bin\s+(Portugal|Spain|United States|USA|UK|Germany|France|Brazil|Mexico|Chile|Colombia|Argentina|Canada)\b/i);
      if (distributedMatch?.[1]) {
        const cityPart = distributedMatch[1].trim();
        const countryPart = natixisCountryMatch?.[1] ? `, ${natixisCountryMatch[1]}` : '';
        constraints.location = cityPart.includes(natixisCountryMatch?.[1] || '___')
          ? cityPart
          : `${cityPart}${countryPart}`;
      } else if (natixisCountryMatch?.[1] && constraints.workMode === 'hybrid') {
        constraints.location = natixisCountryMatch[1];
      }
    }

    if (!constraints.requiredCvLanguage) {
      if (/\bonly\s+consider\s+cvs?\s+in\s+english|\bcv\s+in\s+english\s+(?:is\s+)?(?:mandatory|required)/i.test(jdText)) {
        constraints.requiredCvLanguage = 'en';
      } else if (/\bsolo\s+(?:se\s+)?considerar[áa]n\s+cvs?\s+en\s+ingl[ée]s/i.test(jdText)) {
        constraints.requiredCvLanguage = 'en';
      }
    }
  }

  if (constraints.isExpired) {
    warnings.push(
      isEs
        ? 'Oferta posiblemente cerrada: la publicación indica que el plazo de postulación venció o la vacante ya fue cubierta.'
        : 'Possibly closed posting: the job listing indicates the application window has expired or been filled.'
    );
  }

  const candidateLocation = (
    masterProfile?.contact?.location ||
    cv.contact?.location ||
    ''
  ).trim();
  const jobLoc = (constraints.location || '').trim();
  const mode = constraints.workMode || 'unspecified';

  if (jobLoc) {
    const normCand = normalizeComparableText(candidateLocation);
    const normJob = normalizeComparableText(jobLoc);
    const locationDiffers =
      Boolean(normCand) &&
      !normCand.includes(normJob) &&
      !normJob
        .split(' ')
        .filter((tok) => tok.length >= 4)
        .some((tok) => normCand.includes(tok));

    const modeLabelEs =
      mode === 'hybrid'
        ? 'híbrido'
        : mode === 'onsite'
          ? 'presencial'
          : mode === 'remote'
            ? 'remoto con restricción geográfica'
            : 'ubicado';
    const modeLabelEn =
      mode === 'hybrid'
        ? 'hybrid'
        : mode === 'onsite'
          ? 'on-site'
          : mode === 'remote'
            ? 'location-restricted remote'
            : 'based';

    if (locationDiffers && (mode === 'hybrid' || mode === 'onsite' || jobLoc.length > 0)) {
      warnings.push(
        isEs
          ? `Ubicación y modalidad: el puesto es ${modeLabelEs} en ${jobLoc}, mientras tu perfil indica ${candidateLocation}. Verifica elegibilidad geográfica o permiso de trabajo.`
          : `Location & work mode: this role is ${modeLabelEn} in ${jobLoc}, whereas your profile lists ${candidateLocation}. Check relocation or work-authorization eligibility.`
      );
    }
  } else if (mode === 'hybrid' || mode === 'onsite') {
    warnings.push(
      isEs
        ? `Modalidad ${mode === 'hybrid' ? 'híbrida' : 'presencial'}: confirma que puedes asistir a la oficina requerida.`
        : `${mode === 'hybrid' ? 'Hybrid' : 'On-site'} work policy: confirm you can commute to the required office.`
    );
  }

  if (constraints.workAuthorization?.trim()) {
    warnings.push(
      isEs
        ? `Autorización laboral: ${constraints.workAuthorization.trim()}`
        : `Work authorization: ${constraints.workAuthorization.trim()}`
    );
  }

  if (constraints.requiredCvLanguage?.trim()) {
    const reqLang = constraints.requiredCvLanguage.trim().toLowerCase();
    const cvLang = (cv.language || '').trim().toLowerCase();
    const matchesLang = cvLang.startsWith(reqLang);
    const langNameEs = reqLang === 'en' ? 'inglés' : reqLang === 'es' ? 'español' : reqLang.toUpperCase();
    const langNameEn = reqLang === 'en' ? 'English' : reqLang === 'es' ? 'Spanish' : reqLang.toUpperCase();

    warnings.push(
      isEs
        ? matchesLang
          ? `Idioma obligatorio del CV: la oferta exige postular en ${langNameEs} (tu CV adaptado ya está en ${cvLang.toUpperCase()}).`
          : `Atención con el idioma: la oferta exige enviar el CV en ${langNameEs}, pero esta versión está en ${cvLang.toUpperCase()}.`
        : matchesLang
          ? `Mandatory CV language: the employer only considers CVs in ${langNameEn} (this tailored CV is already in ${cvLang.toUpperCase()}).`
          : `CV language mismatch: the employer requires CVs in ${langNameEn}, but this draft is in ${cvLang.toUpperCase()}.`
    );
  }

  if (constraints.educationOrExperience?.trim()) {
    warnings.push(
      isEs
        ? `Formación / experiencia solicitada: ${constraints.educationOrExperience.trim()}`
        : `Requested background: ${constraints.educationOrExperience.trim()}`
    );
  }

  return warnings;
}
