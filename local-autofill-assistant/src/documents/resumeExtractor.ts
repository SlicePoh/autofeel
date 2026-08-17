// ---------------------------------------------------------------------------
// Resume Extractor — pull structured profile fields + Q&A from resume text
// ---------------------------------------------------------------------------
// Deterministic, local-only heuristics (no AI). Designed to fill *empty*
// profile fields and seed the knowledge base from an uploaded resume.

import type { UserProfile } from '../storage/profileStore';

export interface ExtractedResumeData {
  /** Structured profile fields detected from the resume. */
  fields: Partial<Record<keyof UserProfile, string>>;
  /** Question/answer pairs derived from resume sections. */
  qa: Array<{ question: string; answer: string; category: string }>;
}

// Known section headers used to bound section bodies.
const SECTION_HEADERS = [
  'summary',
  'objective',
  'profile',
  'about',
  'skills',
  'technical skills',
  'core competencies',
  'education',
  'experience',
  'work experience',
  'professional experience',
  'employment',
  'projects',
  'certifications',
  'certificates',
  'licenses',
  'languages',
  'achievements',
  'accomplishments',
  'awards',
  'honors',
  'interests',
  'references',
  'contact',
];

export function extractResumeData(rawText: string): ExtractedResumeData {
  const text = rawText.replace(/\r\n/g, '\n');
  const fields: Partial<Record<keyof UserProfile, string>> = {};
  const qa: ExtractedResumeData['qa'] = [];

  // --- Contact details -----------------------------------------------------
  const email = matchFirst(text, /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  if (email) fields.email = email;

  const phone = extractPhone(text);
  if (phone) fields.phone = phone;

  const linkedin = matchFirst(text, /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+\/?/i);
  if (linkedin) fields.linkedin = normalizeUrl(linkedin);

  const github = matchFirst(text, /(?:https?:\/\/)?(?:www\.)?github\.com\/[a-zA-Z0-9_-]+\/?/i);
  if (github) fields.github = normalizeUrl(github);

  const website = extractWebsite(text, [linkedin, github]);
  if (website) fields.website = normalizeUrl(website);

  // --- Name (usually the first meaningful line) ----------------------------
  const name = extractName(text);
  if (name) {
    fields.fullName = name;
    const parts = name.split(/\s+/);
    if (parts.length >= 2) {
      fields.firstName = parts[0];
      fields.lastName = parts[parts.length - 1];
    }
  }

  // --- Sections ------------------------------------------------------------
  const skills = extractSection(text, ['skills', 'technical skills', 'core competencies']);
  if (skills) {
    fields.skills = condense(skills, 400);
    qa.push({ question: 'What are your key skills?', answer: condense(skills, 600), category: 'skills' });
  }

  const summary = extractSection(text, ['summary', 'objective', 'profile', 'about']);
  if (summary) {
    fields.objective = condense(summary, 400);
    fields.bio = condense(summary, 400);
    qa.push({ question: 'Professional summary', answer: condense(summary, 800), category: 'summary' });
  }

  const education = extractSection(text, ['education']);
  if (education) {
    const uni = matchFirst(
      education,
      /\b([A-Z][a-zA-Z.&'-]+(?:\s+(?:of|and|the|[A-Z][a-zA-Z.&'-]+)){0,5}\s+(?:University|College|Institute|School|Polytechnic))\b/,
    ) || matchFirst(education, /\bUniversity of [A-Z][a-zA-Z]+\b/);
    if (uni) fields.university = uni.trim();

    const degree = matchFirst(
      education,
      /\b(Bachelor|Master|B\.?\s?Tech|M\.?\s?Tech|B\.?\s?Sc|M\.?\s?Sc|B\.?\s?E|M\.?\s?E|B\.?\s?A|M\.?\s?A|MBA|Ph\.?\s?D|Diploma|Associate)[^\n,]{0,60}/i,
    );
    if (degree) fields.degree = degree.trim();

    const gradYear = extractGraduationYear(education);
    if (gradYear) fields.graduationYear = gradYear;

    qa.push({ question: 'Education background', answer: condense(education, 600), category: 'education' });
  }

  const certifications = extractSection(text, ['certifications', 'certificates', 'licenses']);
  if (certifications) {
    fields.certifications = condense(certifications, 400);
    qa.push({ question: 'Certifications', answer: condense(certifications, 600), category: 'certifications' });
  }

  const languages = extractSection(text, ['languages']);
  if (languages) fields.languages = condense(languages, 200);

  const achievements = extractSection(text, ['achievements', 'accomplishments', 'awards', 'honors']);
  if (achievements) {
    fields.achievements = condense(achievements, 400);
    qa.push({ question: 'Achievements and awards', answer: condense(achievements, 600), category: 'achievements' });
  }

  const experience = extractSection(text, ['experience', 'work experience', 'professional experience', 'employment']);
  if (experience) {
    qa.push({ question: 'Work experience', answer: condense(experience, 800), category: 'experience' });
    const role = extractLatestRole(experience);
    if (role.jobTitle) fields.jobTitle = role.jobTitle;
    if (role.company) fields.company = role.company;
  }

  return { fields, qa };
}

// ---------------------------------------------------------------------------
// Field-level helpers
// ---------------------------------------------------------------------------

function matchFirst(text: string, re: RegExp): string {
  const m = text.match(re);
  return m ? m[0] : '';
}

function normalizeUrl(url: string): string {
  const trimmed = url.trim().replace(/\/$/, '');
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function extractPhone(text: string): string {
  // Look for phone-like sequences with 10-15 digits, allowing common separators.
  const candidates = text.match(/(\+?\d[\d\s().-]{8,}\d)/g) ?? [];
  for (const c of candidates) {
    const digits = c.replace(/\D/g, '');
    if (digits.length >= 10 && digits.length <= 15) {
      return c.trim();
    }
  }
  return '';
}

function extractWebsite(text: string, exclude: string[]): string {
  const urls = text.match(/(?:https?:\/\/)?(?:www\.)?[a-zA-Z0-9-]+\.[a-zA-Z]{2,}(?:\/[^\s]*)?/g) ?? [];
  for (const url of urls) {
    const lower = url.toLowerCase();
    if (lower.includes('linkedin.com') || lower.includes('github.com')) continue;
    if (lower.includes('@')) continue; // skip emails
    if (exclude.some((e) => e && lower.includes(e.toLowerCase()))) continue;
    // Require it to look like a real domain, not a stray word
    if (/\.(com|net|org|io|dev|me|co|app|tech|xyz|in|us|uk|ca)(\/|$)/i.test(lower)) {
      return url;
    }
  }
  return '';
}

function extractName(text: string): string {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  for (const line of lines.slice(0, 6)) {
    // Skip lines with contact markers
    if (/[@\d]/.test(line)) continue;
    if (/https?:|www\.|\.com/i.test(line)) continue;
    const words = line.split(/\s+/);
    if (words.length < 2 || words.length > 4) continue;
    // Each word should start uppercase and be alphabetic
    if (words.every((w) => /^[A-Z][a-zA-Z.'-]+$/.test(w))) {
      return line;
    }
  }
  return '';
}

function extractGraduationYear(educationText: string): string {
  // Prefer a year range's end, else a standalone 4-digit year (2000-2099 / 19xx).
  const range = educationText.match(/(19|20)\d{2}\s*[-–—]\s*((19|20)\d{2}|present|current)/i);
  if (range) {
    const end = range[0].split(/[-–—]/)[1]?.trim() ?? '';
    if (/^(19|20)\d{2}$/.test(end)) return end;
  }
  const years = educationText.match(/\b(19|20)\d{2}\b/g);
  if (years && years.length > 0) {
    // Return the most recent plausible year
    return years.sort().reverse()[0] ?? '';
  }
  return '';
}

function extractLatestRole(experienceText: string): { jobTitle: string; company: string } {
  const lines = experienceText.split('\n').map((l) => l.trim()).filter(Boolean);
  const jobTitleRe = /\b(Engineer|Developer|Manager|Analyst|Designer|Consultant|Intern|Lead|Architect|Director|Officer|Specialist|Administrator|Scientist|Coordinator)\b/i;
  for (const line of lines) {
    if (line.length > 80) continue;
    if (jobTitleRe.test(line)) {
      // Common formats: "Senior Developer at Acme Corp" or "Developer, Acme Corp"
      const atMatch = line.match(/^(.*?)\s+(?:at|@|,|-|—|–)\s+(.+)$/);
      if (atMatch) {
        return { jobTitle: (atMatch[1] ?? '').trim(), company: (atMatch[2] ?? '').trim() };
      }
      return { jobTitle: line, company: '' };
    }
  }
  return { jobTitle: '', company: '' };
}

// ---------------------------------------------------------------------------
// Section extraction
// ---------------------------------------------------------------------------

function extractSection(text: string, headers: string[]): string {
  const lines = text.split('\n');
  const lowerHeaders = headers.map((h) => h.toLowerCase());

  let startIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (isSectionHeader(lines[i] ?? '', lowerHeaders)) {
      startIdx = i + 1;
      break;
    }
  }
  if (startIdx === -1) return '';

  const body: string[] = [];
  for (let i = startIdx; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (isAnySectionHeader(line)) break;
    body.push(line);
  }

  return body.join('\n').trim();
}

function isSectionHeader(line: string, lowerHeaders: string[]): boolean {
  const normalized = line.trim().toLowerCase().replace(/[:\-\s]+$/, '');
  if (normalized.length === 0 || normalized.length > 40) return false;
  return lowerHeaders.some((h) => normalized === h || normalized === `${h}:`);
}

function isAnySectionHeader(line: string): boolean {
  const normalized = line.trim().toLowerCase().replace(/[:\-\s]+$/, '');
  if (normalized.length === 0 || normalized.length > 40) return false;
  return SECTION_HEADERS.includes(normalized);
}

function condense(text: string, maxLen: number): string {
  const cleaned = text.replace(/\n{2,}/g, '\n').replace(/[ \t]+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;
  return cleaned.slice(0, maxLen).trim() + '…';
}
