import { describe, it, expect } from 'vitest';
import { matchFieldToProfile } from './ruleEngine';
import type { FieldMeta } from '../messaging/types';
import type { UserProfile } from '../storage/profileStore';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: 'test-id',
    isDefault: true,
    firstName: 'Shanit',
    lastName: 'Paul',
    fullName: 'Shanit Paul',
    email: 'shanit@example.com',
    phone: '+1234567890',
    dateOfBirth: '1995-06-15',
    gender: 'Male',
    nationality: 'Indian',
    address1: '123 Main St',
    address2: 'Apt 4',
    city: 'Bangalore',
    state: 'KA',
    postalCode: '560001',
    country: 'India',
    university: 'IIT Delhi',
    degree: 'B.Tech',
    fieldOfStudy: 'Computer Science',
    graduationYear: '2017',
    gpa: '8.5',
    company: 'Siemens',
    jobTitle: 'Frontend Developer',
    yearsOfExperience: '5',
    skills: 'React, TypeScript, Angular',
    website: 'https://shanit.dev',
    linkedin: 'https://linkedin.com/in/shanit',
    github: 'https://github.com/shanit',
    portfolio: 'https://portfolio.shanit.dev',
    bio: 'A frontend developer',
    objective: 'Seeking senior frontend role',
    achievements: 'Built scalable systems',
    certifications: 'AWS Certified',
    languages: 'English, Hindi',
    references: 'Available upon request',
    customFields: {},
    ...overrides,
  };
}

function makeFieldMeta(overrides: Partial<FieldMeta> = {}): FieldMeta {
  return {
    fieldId: 'test-field-1',
    tagName: 'INPUT',
    inputType: 'text',
    name: '',
    id: '',
    placeholder: '',
    autocomplete: '',
    label: '',
    ariaLabel: '',
    nearestHeading: '',
    formAction: '',
    isContentEditable: false,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Regression: Suggestion value must be non-empty for populated profile fields
// ---------------------------------------------------------------------------

describe('Suggestion pipeline regression', () => {
  it('returns non-empty value for email field with populated profile', () => {
    const profile = makeProfile();
    const field = makeFieldMeta({ name: 'email', inputType: 'email' });
    const result = matchFieldToProfile(field, profile);
    expect(result).not.toBeNull();
    expect(result!.value).toBe('shanit@example.com');
    expect(result!.value.length).toBeGreaterThan(0);
    expect(result!.slot).toBe('email');
    expect(result!.source).toBe('rule');
  });

  it('returns null for email field when profile email is empty', () => {
    const profile = makeProfile({ email: '' });
    const field = makeFieldMeta({ name: 'email', inputType: 'email' });
    const result = matchFieldToProfile(field, profile);
    expect(result).toBeNull();
  });

  it('returns non-empty value for phone field', () => {
    const profile = makeProfile();
    const field = makeFieldMeta({ name: 'phone', inputType: 'tel' });
    const result = matchFieldToProfile(field, profile);
    expect(result).not.toBeNull();
    expect(result!.value).toBe('+1234567890');
    expect(result!.slot).toBe('phone');
  });

  it('returns non-empty value for university field', () => {
    const profile = makeProfile();
    const field = makeFieldMeta({ label: 'University / College' });
    const result = matchFieldToProfile(field, profile);
    expect(result).not.toBeNull();
    expect(result!.value).toBe('IIT Delhi');
    expect(result!.slot).toBe('university');
  });

  it('returns non-empty value for skills field', () => {
    const profile = makeProfile();
    const field = makeFieldMeta({ name: 'skills', label: 'Technical Skills' });
    const result = matchFieldToProfile(field, profile);
    expect(result).not.toBeNull();
    expect(result!.value).toBe('React, TypeScript, Angular');
  });

  it('never returns suggestion for password fields (security)', () => {
    const profile = makeProfile();
    // Password fields are filtered by fieldDetector, but rule engine should also handle it
    const field = makeFieldMeta({ name: 'password', inputType: 'password' });
    const result = matchFieldToProfile(field, profile);
    // Rule engine doesn't have a 'password' slot, so it shouldn't match
    expect(result).toBeNull();
  });

  it('matches autocomplete=email with highest confidence', () => {
    const profile = makeProfile();
    const field = makeFieldMeta({ autocomplete: 'email' });
    const result = matchFieldToProfile(field, profile);
    expect(result).not.toBeNull();
    expect(result!.confidence).toBe(0.95);
    expect(result!.value).toBe('shanit@example.com');
  });

  it('matches graduation year field', () => {
    const profile = makeProfile();
    const field = makeFieldMeta({ label: 'Graduation Year' });
    const result = matchFieldToProfile(field, profile);
    expect(result).not.toBeNull();
    expect(result!.value).toBe('2017');
  });

  it('matches GPA field', () => {
    const profile = makeProfile();
    const field = makeFieldMeta({ name: 'gpa', label: 'GPA/CGPA' });
    const result = matchFieldToProfile(field, profile);
    expect(result).not.toBeNull();
    expect(result!.value).toBe('8.5');
  });
});

// ---------------------------------------------------------------------------
// shouldSuggest logic (inline test since it's in content script)
// ---------------------------------------------------------------------------

describe('shouldSuggest logic', () => {
  // Replicating the content script logic for testing
  function shouldSuggest(currentValue: string, suggestedValue: string): boolean {
    const current = currentValue.trim();
    const suggested = suggestedValue.trim();
    if (!current) return true;
    if (current === suggested) return false;
    if (suggested.toLowerCase().startsWith(current.toLowerCase())) return true;
    if (current.toLowerCase().startsWith(suggested.toLowerCase())) return false;
    if (current.length > 3) return false;
    return true;
  }

  it('suggests for empty field', () => {
    expect(shouldSuggest('', 'shanit@example.com')).toBe(true);
  });

  it('suggests when field has partial match', () => {
    expect(shouldSuggest('shanit', 'shanit@example.com')).toBe(true);
  });

  it('does NOT suggest when field already matches exactly', () => {
    expect(shouldSuggest('shanit@example.com', 'shanit@example.com')).toBe(false);
  });

  it('does NOT suggest for unrelated non-empty value', () => {
    expect(shouldSuggest('someone@other.com', 'shanit@example.com')).toBe(false);
  });

  it('does NOT suggest when field already has more than suggestion', () => {
    expect(shouldSuggest('shanit@example.com extra', 'shanit@example.com')).toBe(false);
  });

  it('suggests for very short unrelated value (< 4 chars)', () => {
    expect(shouldSuggest('ab', 'shanit@example.com')).toBe(true);
  });
});
