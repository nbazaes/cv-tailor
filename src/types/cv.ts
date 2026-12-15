import type { CvTemplateId } from '../lib/cv-templates';

export interface ContactInfo {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  location: string;
  linkedinUrl: string;
  portfolioUrl: string;
}

export interface WorkExperience {
  id: string;
  company: string;
  role: string;
  location: string;
  startDate: string;
  endDate: string;
  current: boolean;
  highlights: string[];
}

export interface EducationItem {
  id: string;
  institution: string;
  degree: string;
  field: string;
  location: string;
  startDate: string;
  endDate: string;
  details: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  role: string;
  url: string;
  highlights: string[];
}

export interface LanguageItem {
  language: string;
  proficiency: string;
}

export interface MasterProfile {
  contact: ContactInfo;
  summary: string;
  experience: WorkExperience[];
  education: EducationItem[];
  skills: string[];
  learningSkills?: string[];
  certifications: string[];
  projects: ProjectItem[];
  languages: LanguageItem[];
}

export type KeywordTier = 'required' | 'preferred' | 'context';

export interface ExtractedJobKeyword {
  term: string;
  tier: KeywordTier;
  aliases?: string[];
}

export type WorkMode = 'remote' | 'hybrid' | 'onsite' | 'unspecified';

export interface JobConstraints {
  location?: string;
  workMode?: WorkMode;
  requiredCvLanguage?: string;
  workAuthorization?: string;
  educationOrExperience?: string;
  isExpired?: boolean;
  applyUrl?: string;
}

export interface AtsBreakdown {
  score: number;
  requiredMatched: string[];
  requiredMissing: string[];
  preferredMatched: string[];
  preferredMissing: string[];
  contextMentions: string[];
}

export interface SuggestedSkillBridge {
  missingTerm: string;
  tier: 'required' | 'preferred';
  profileEvidence: string[];
  reason: string;
}

export type SkillClaimLevel = 'proficient' | 'learning' | 'none';

export interface SkillClaimItem {
  skill: string;
  level: 'proficient' | 'learning';
}

export interface JobAnalysisSnapshot {
  jobHash: string;
  language: string;
  targetJobTitle: string;
  targetCompany: string;
  keywords: ExtractedJobKeyword[];
  constraints: JobConstraints;
}

export interface SectionHeadings {
  summary: string;
  experience: string;
  education: string;
  skills: string;
  projects: string;
  certifications: string;
  languages: string;
}

export interface TailoredCV {
  language: string;
  onePage?: boolean;
  template?: CvTemplateId;
  accentColor?: string;
  targetJobTitle: string;
  targetCompany: string;
  atsMatchScore: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  atsBreakdown?: AtsBreakdown;
  jobConstraints?: JobConstraints;
  suggestedBridges?: SuggestedSkillBridge[];
  jobAnalysisSnapshot?: JobAnalysisSnapshot;
  tailoringNotes: string;
  headings: SectionHeadings;
  contact: ContactInfo;
  summary: string;
  experience: WorkExperience[];
  education: EducationItem[];
  skills: string[];
  certifications: string[];
  projects: ProjectItem[];
  languages: LanguageItem[];
}

export interface UploadedCvRecord {
  id: string;
  clerk_user_id: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
  r2_key: string;
  extracted_summary: string | null;
  created_at: string;
}

export interface TailoredCvRecord {
  id: string;
  clerk_user_id: string;
  job_title: string;
  company_name: string | null;
  job_url: string | null;
  job_description: string;
  language: string;
  ats_match_score: number;
  matched_keywords: string[];
  missing_keywords: string[];
  tailored_data: TailoredCV;
  pdf_r2_key: string | null;
  docx_r2_key?: string | null;
  odt_r2_key: string | null;
  created_at: string;
  updated_at: string;
}

export function createEmptyMasterProfile(defaults?: Partial<ContactInfo>): MasterProfile {
  return {
    contact: {
      fullName: defaults?.fullName ?? '',
      headline: defaults?.headline ?? '',
      email: defaults?.email ?? '',
      phone: defaults?.phone ?? '',
      location: defaults?.location ?? '',
      linkedinUrl: defaults?.linkedinUrl ?? '',
      portfolioUrl: defaults?.portfolioUrl ?? '',
    },
    summary: '',
    experience: [],
    education: [],
    skills: [],
    certifications: [],
    projects: [],
    languages: [],
  };
}

export function isMasterProfileComplete(profile: MasterProfile | null | undefined): boolean {
  if (!profile) return false;
  const hasIdentity = Boolean(profile.contact?.fullName?.trim() && profile.contact?.email?.trim());
  const hasSubstance =
    (Array.isArray(profile.experience) && profile.experience.length > 0) ||
    (Array.isArray(profile.education) && profile.education.length > 0) ||
    (Array.isArray(profile.skills) && profile.skills.length >= 2) ||
    Boolean(profile.summary && profile.summary.trim().length >= 30);
  return hasIdentity && hasSubstance;
}
