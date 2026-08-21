// AutoFeel Playground — runs the extension's real field/question detection and
// rule-matching logic as a plain web page, so it can be tested in any browser
// WITHOUT loading an extension (useful on locked-down machines).
//
// Only pure modules are imported here: `detectActiveField` (DOM-only) and
// `matchFieldToProfile` (uses type-only imports). Neither touches the
// extension `browser.*` APIs or IndexedDB, so they run fine in a normal tab.
//
// Run with:  npm run playground   (then open the printed http://localhost URL)

import { detectActiveField } from '../src/autofill/fieldDetector';
import { matchFieldToProfile } from '../src/autofill/ruleEngine';
import type { UserProfile } from '../src/storage/profileStore';

// A mock profile standing in for the user's saved data.
const mockProfile = {
  fullName: 'Jordan Rivera',
  firstName: 'Jordan',
  lastName: 'Rivera',
  email: 'jordan.rivera@example.com',
  phone: '+1 555 010 2030',
  dateOfBirth: '',
  gender: '',
  nationality: '',
  address1: '742 Evergreen Terrace',
  address2: '',
  city: 'Springfield',
  state: 'OR',
  postalCode: '97403',
  country: 'USA',
  company: 'Globex Corporation',
  jobTitle: 'Senior Software Engineer',
  university: 'University of Oregon',
  degree: 'B.Sc. Computer Science',
  fieldOfStudy: 'Computer Science',
  graduationYear: '2016',
  gpa: '',
  yearsOfExperience: '8',
  skills: 'TypeScript, React, Node.js',
  website: 'https://jordanrivera.dev',
  jobTitleAlt: '',
  linkedin: 'https://linkedin.com/in/jordanrivera',
  github: 'https://github.com/jrivera',
  portfolio: '',
  objective: '',
  achievements: '',
  certifications: '',
  languages: '',
  references: '',
  bio: '',
  customFields: {},
} as unknown as UserProfile;

const results = document.getElementById('results')!;

function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) =>
    c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : '&quot;',
  );
}

function row(key: string, value: string): string {
  const v = value ? esc(value) : '<span class="empty">(empty)</span>';
  return `<div class="row"><span class="k">${esc(key)}</span><span class="v">${v}</span></div>`;
}

function render(): void {
  const meta = detectActiveField();
  if (!meta) {
    results.innerHTML = '<p class="empty">No supported field focused.</p>';
    return;
  }

  const match = matchFieldToProfile(meta, mockProfile);

  const metaRows = [
    row('Detected question (label)', meta.label),
    row('Nearest heading', meta.nearestHeading),
    row('name', meta.name),
    row('id', meta.id),
    row('placeholder', meta.placeholder),
    row('autocomplete', meta.autocomplete),
    row('input type', meta.inputType),
  ].join('');

  let matchHtml: string;
  if (match) {
    matchHtml = `
      <div class="match good">
        <span class="badge good">MATCH</span>
        ${row('Profile slot', match.slot)}
        ${row('Suggested value', match.value)}
        ${row('Confidence', match.confidence.toFixed(2))}
        ${row('Matched on', match.matchedOn)}
      </div>`;
  } else {
    matchHtml = `
      <div class="match none">
        <span class="badge none">NO RULE MATCH</span>
        <p class="empty" style="margin:8px 0 0">
          No deterministic rule matched. In the real extension this would fall
          through to the knowledge base and then the local AI model.
        </p>
      </div>`;
  }

  results.innerHTML = metaRows + matchHtml;
}

// Mirror the extension's triggers: focus and click.
document.addEventListener('focusin', () => setTimeout(render, 0));
document.addEventListener('click', () => setTimeout(render, 0));
