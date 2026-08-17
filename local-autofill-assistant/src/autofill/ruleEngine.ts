import type { FieldMeta, ProfileSlot } from '../messaging/types';
import type { UserProfile } from '../storage/profileStore';


// Rule Match result


export interface RuleMatch {
  slot: ProfileSlot;
  value: string;
  confidence: number;
  source: 'rule';
  matchedOn: string;
}


// Autocomplete attribute → ProfileSlot (Priority 1, confidence 0.95)


const AUTOCOMPLETE_MAP: Record<string, ProfileSlot> = {
  'email': 'email',
  'tel': 'phone',
  'tel-national': 'phone',
  'tel-local': 'phone',
  'given-name': 'firstName',
  'family-name': 'lastName',
  'name': 'fullName',
  'organization': 'company',
  'organization-title': 'jobTitle',
  'street-address': 'address1',
  'address-line1': 'address1',
  'address-line2': 'address2',
  'address-level2': 'city',
  'address-level1': 'state',
  'postal-code': 'postalCode',
  'country': 'country',
  'country-name': 'country',
  'url': 'website',
  'job-title': 'jobTitle',
};


// Input type → ProfileSlot (Priority 2, confidence 0.85)


const INPUT_TYPE_MAP: Record<string, ProfileSlot> = {
  'email': 'email',
  'tel': 'phone',
  'url': 'website',
};


// Keyword patterns → ProfileSlot (Priority 3/4/5)


const KEYWORD_RULES: Array<{ patterns: RegExp; slot: ProfileSlot }> = [
  { patterns: /\be[-_]?mail\b/i, slot: 'email' },
  { patterns: /\b(phone|tel(?:ephone)?|mobile|cell)\b/i, slot: 'phone' },
  { patterns: /\b(first[-_]?name|fname|given[-_]?name|given)\b/i, slot: 'firstName' },
  { patterns: /\b(last[-_]?name|lname|family[-_]?name|family|surname)\b/i, slot: 'lastName' },
  { patterns: /\b(full[-_]?name|fullname)\b/i, slot: 'fullName' },
  { patterns: /\b(date[-_]?of[-_]?birth|dob|birth[-_]?date|birthday)\b/i, slot: 'dateOfBirth' },
  { patterns: /\bgender\b/i, slot: 'gender' },
  { patterns: /\b(nationality|citizenship)\b/i, slot: 'nationality' },
  { patterns: /\b(company|org(?:anization)?|employer)\b/i, slot: 'company' },
  { patterns: /\b(addr(?:ess)?[-_]?2|address[-_]?line[-_]?2|apt|suite|unit)\b/i, slot: 'address2' },
  { patterns: /\b(addr(?:ess)?[-_]?1?|address[-_]?line[-_]?1|street)\b/i, slot: 'address1' },
  { patterns: /\b(city|town|locality)\b/i, slot: 'city' },
  { patterns: /\b(state|province|region)\b/i, slot: 'state' },
  { patterns: /\b(zip(?:[-_]?code)?|postal(?:[-_]?code)?|postcode|pin[-_]?code)\b/i, slot: 'postalCode' },
  { patterns: /\bcountry\b/i, slot: 'country' },
  { patterns: /\b(university|college|school|institution|alma[-_]?mater)\b/i, slot: 'university' },
  { patterns: /\b(degree|qualification)\b/i, slot: 'degree' },
  { patterns: /\b(field[-_]?of[-_]?study|major|specialization|concentration)\b/i, slot: 'fieldOfStudy' },
  { patterns: /\b(graduation[\s_-]?year|grad[\s_-]?year|year[\s_-]?of[\s_-]?graduation|passing[\s_-]?year)\b/i, slot: 'graduationYear' },
  { patterns: /\b(gpa|cgpa|grade[-_]?point|percentage)\b/i, slot: 'gpa' },
  { patterns: /\b(years[-_]?of[-_]?experience|experience[-_]?years|total[-_]?experience)\b/i, slot: 'yearsOfExperience' },
  { patterns: /\b(skills|technical[-_]?skills|key[-_]?skills|competencies)\b/i, slot: 'skills' },
  { patterns: /\b(website|homepage|web[-_]?site)\b/i, slot: 'website' },
  { patterns: /\b(job[-_]?title|jobtitle|title|designation|position)\b/i, slot: 'jobTitle' },
  { patterns: /\blinkedin\b/i, slot: 'linkedin' },
  { patterns: /\bgithub\b/i, slot: 'github' },
  { patterns: /\b(portfolio|personal[-_]?site)\b/i, slot: 'portfolio' },
  { patterns: /\b(objective|career[-_]?objective|summary)\b/i, slot: 'objective' },
  { patterns: /\b(achievements?|accomplishments?|awards?)\b/i, slot: 'achievements' },
  { patterns: /\b(certifications?|licenses?|credentials?)\b/i, slot: 'certifications' },
  { patterns: /\b(languages?[-_]?(spoken|known)?)\b/i, slot: 'languages' },
  { patterns: /\b(references?|referees?)\b/i, slot: 'references' },
  { patterns: /\b(bio|about|biography|description)\b/i, slot: 'bio' },
  // "name" is last among keyword rules to avoid false positives over firstName/lastName
  { patterns: /\bname\b/i, slot: 'fullName' },
];


// Matching engine


export function matchFieldToProfile(
  fieldMeta: FieldMeta,
  profile: UserProfile,
): RuleMatch | null {
  const candidates: RuleMatch[] = [];

  // Priority 1: autocomplete attribute
  if (fieldMeta.autocomplete) {
    // Strip section prefixes like "shipping " or "billing "
    const ac = fieldMeta.autocomplete.replace(/^(shipping|billing)\s+/i, '').trim().toLowerCase();
    const slot = AUTOCOMPLETE_MAP[ac];
    if (slot) {
      candidates.push(makeMatch(slot, profile, 0.95, `autocomplete="${fieldMeta.autocomplete}"`));
    }
  }

  // Priority 2: input type
  if (fieldMeta.inputType) {
    const slot = INPUT_TYPE_MAP[fieldMeta.inputType.toLowerCase()];
    if (slot) {
      candidates.push(makeMatch(slot, profile, 0.85, `type="${fieldMeta.inputType}"`));
    }
  }

  // Priority 3: name / id keywords (confidence 0.80)
  for (const source of [fieldMeta.name, fieldMeta.id]) {
    if (!source) continue;
    const slot = matchKeyword(source);
    if (slot) {
      candidates.push(makeMatch(slot, profile, 0.80, `name/id="${source}"`));
    }
  }

  // Priority 4: label text keywords (confidence 0.70)
  if (fieldMeta.label) {
    const slot = matchKeyword(fieldMeta.label);
    if (slot) {
      candidates.push(makeMatch(slot, profile, 0.70, `label="${fieldMeta.label}"`));
    }
  }

  // Priority 5: placeholder keywords (confidence 0.60)
  if (fieldMeta.placeholder) {
    const slot = matchKeyword(fieldMeta.placeholder);
    if (slot) {
      candidates.push(makeMatch(slot, profile, 0.60, `placeholder="${fieldMeta.placeholder}"`));
    }
  }

  // Pick highest confidence match
  if (candidates.length === 0) return null;

  candidates.sort((a, b) => b.confidence - a.confidence);
  const best = candidates[0]!;

  // Only return if the profile actually has a value for this slot
  if (!best.value) return null;

  return best;
}


// Helpers


// Normalize a field identifier so word-boundary keyword rules match reliably.
// Splits camelCase ("emailAddress" -> "email Address") and converts common
// separators ("user_email", "first-name", "job.title") into spaces. Without
// this, `\b`-anchored patterns miss concatenated names, causing inconsistent
// suggestions on real-world forms.
function normalizeCandidate(text: string): string {
  return text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_\-.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Find the first keyword rule that matches a raw field identifier. Tests both
// the space-separated form ("email address" — catches concatenations like
// "emailAddress" where `\b` would otherwise fail) and the collapsed form
// ("emailaddress"/"firstname" — catches compound patterns like `first[-_]?name`
// that expect no separator). Returns the matched slot or null.
function matchKeyword(source: string): ProfileSlot | null {
  const normalized = normalizeCandidate(source);
  const collapsed = normalized.replace(/\s+/g, '');
  for (const rule of KEYWORD_RULES) {
    if (rule.patterns.test(normalized) || rule.patterns.test(collapsed)) {
      return rule.slot;
    }
  }
  return null;
}

function makeMatch(
  slot: ProfileSlot,
  profile: UserProfile,
  confidence: number,
  matchedOn: string,
): RuleMatch {
  const value = getProfileValue(slot, profile);
  return { slot, value, confidence, source: 'rule', matchedOn };
}

function getProfileValue(slot: ProfileSlot, profile: UserProfile): string {
  if (slot === 'unknown') return '';
  if (slot in profile) {
    return (profile[slot as keyof UserProfile] as string) ?? '';
  }
  // Check custom fields as fallback
  return profile.customFields?.[slot] ?? '';
}
