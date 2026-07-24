import { describe, it, expect } from 'vitest';
import { matchFieldToProfile, type RuleMatch } from './ruleEngine';
import type { FieldMeta } from '../messaging/types';
import type { UserProfile } from '../storage/profileStore';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: 'test-id',
    isDefault: true,
    firstName: 'John',
    lastName: 'Doe',
    fullName: 'John Doe',
    email: 'john@example.com',
    phone: '+1234567890',
    dateOfBirth: '1990-01-15',
    gender: 'Male',
    nationality: 'US',
    address1: '123 Main St',
    address2: 'Apt 4',
    city: 'Springfield',
    state: 'IL',
    postalCode: '62704',
    country: 'US',
    university: 'MIT',
    degree: 'B.S.',
    fieldOfStudy: 'Computer Science',
    graduationYear: '2012',
    gpa: '3.8',
    company: 'Acme Inc',
    jobTitle: 'Engineer',
    yearsOfExperience: '10',
    skills: 'TypeScript, React, Node.js',
    website: 'https://johndoe.com',
    linkedin: 'https://linkedin.com/in/johndoe',
    github: 'https://github.com/johndoe',
    portfolio: 'https://portfolio.johndoe.com',
    bio: 'A developer',
    objective: 'Seeking a senior role',
    achievements: 'Built scalable systems',
    certifications: 'AWS Certified',
    languages: 'English, Spanish',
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
// Tests
// ---------------------------------------------------------------------------

describe('matchFieldToProfile', () => {
  const profile = makeProfile();

  describe('autocomplete attribute matching (confidence 0.95)', () => {
    it('matches email autocomplete', () => {
      const result = matchFieldToProfile(makeFieldMeta({ autocomplete: 'email' }), profile);
      expect(result).not.toBeNull();
      expect(result!.slot).toBe('email');
      expect(result!.value).toBe('john@example.com');
      expect(result!.confidence).toBe(0.95);
    });

    it('matches given-name autocomplete', () => {
      const result = matchFieldToProfile(makeFieldMeta({ autocomplete: 'given-name' }), profile);
      expect(result!.slot).toBe('firstName');
      expect(result!.value).toBe('John');
    });

    it('matches family-name autocomplete', () => {
      const result = matchFieldToProfile(makeFieldMeta({ autocomplete: 'family-name' }), profile);
      expect(result!.slot).toBe('lastName');
    });

    it('matches tel autocomplete', () => {
      const result = matchFieldToProfile(makeFieldMeta({ autocomplete: 'tel' }), profile);
      expect(result!.slot).toBe('phone');
    });

    it('matches organization autocomplete', () => {
      const result = matchFieldToProfile(makeFieldMeta({ autocomplete: 'organization' }), profile);
      expect(result!.slot).toBe('company');
    });

    it('matches street-address autocomplete', () => {
      const result = matchFieldToProfile(makeFieldMeta({ autocomplete: 'street-address' }), profile);
      expect(result!.slot).toBe('address1');
    });

    it('matches postal-code autocomplete', () => {
      const result = matchFieldToProfile(makeFieldMeta({ autocomplete: 'postal-code' }), profile);
      expect(result!.slot).toBe('postalCode');
    });

    it('strips shipping/billing prefix from autocomplete', () => {
      const result = matchFieldToProfile(makeFieldMeta({ autocomplete: 'shipping given-name' }), profile);
      expect(result!.slot).toBe('firstName');
    });
  });

  describe('input type matching (confidence 0.85)', () => {
    it('matches email input type', () => {
      const result = matchFieldToProfile(makeFieldMeta({ inputType: 'email' }), profile);
      expect(result!.slot).toBe('email');
      expect(result!.confidence).toBe(0.85);
    });

    it('matches tel input type', () => {
      const result = matchFieldToProfile(makeFieldMeta({ inputType: 'tel' }), profile);
      expect(result!.slot).toBe('phone');
    });

    it('matches url input type', () => {
      const result = matchFieldToProfile(makeFieldMeta({ inputType: 'url' }), profile);
      expect(result!.slot).toBe('website');
    });
  });

  describe('name/id keyword matching (confidence 0.80)', () => {
    it('matches email in name attribute', () => {
      const result = matchFieldToProfile(makeFieldMeta({ name: 'email' }), profile);
      expect(result!.slot).toBe('email');
      expect(result!.confidence).toBe(0.80);
    });

    it('matches firstName in id attribute', () => {
      const result = matchFieldToProfile(makeFieldMeta({ id: 'firstName' }), profile);
      expect(result!.slot).toBe('firstName');
    });

    it('matches phone keyword', () => {
      const result = matchFieldToProfile(makeFieldMeta({ name: 'phone' }), profile);
      expect(result!.slot).toBe('phone');
    });

    it('matches company keyword', () => {
      const result = matchFieldToProfile(makeFieldMeta({ name: 'company' }), profile);
      expect(result!.slot).toBe('company');
    });

    it('matches zip keyword', () => {
      const result = matchFieldToProfile(makeFieldMeta({ name: 'zip_code' }), profile);
      expect(result!.slot).toBe('postalCode');
    });
  });

  describe('label text matching (confidence 0.70)', () => {
    it('matches Email Address label', () => {
      const result = matchFieldToProfile(makeFieldMeta({ label: 'Email Address' }), profile);
      expect(result!.slot).toBe('email');
      expect(result!.confidence).toBe(0.70);
    });

    it('matches Phone Number label', () => {
      const result = matchFieldToProfile(makeFieldMeta({ label: 'Phone Number' }), profile);
      expect(result!.slot).toBe('phone');
    });

    it('matches City label', () => {
      const result = matchFieldToProfile(makeFieldMeta({ label: 'City' }), profile);
      expect(result!.slot).toBe('city');
    });
  });

  describe('placeholder matching (confidence 0.60)', () => {
    it('matches email in placeholder', () => {
      const result = matchFieldToProfile(makeFieldMeta({ placeholder: 'Enter your email' }), profile);
      expect(result!.slot).toBe('email');
      expect(result!.confidence).toBe(0.60);
    });

    it('matches name in placeholder', () => {
      const result = matchFieldToProfile(makeFieldMeta({ placeholder: 'Your full name' }), profile);
      expect(result!.slot).toBe('fullName');
    });
  });

  describe('confidence ordering', () => {
    it('prefers autocomplete over name attribute', () => {
      const result = matchFieldToProfile(
        makeFieldMeta({ autocomplete: 'email', name: 'phone' }),
        profile,
      );
      expect(result!.slot).toBe('email');
      expect(result!.confidence).toBe(0.95);
    });

    it('prefers input type over label', () => {
      const result = matchFieldToProfile(
        makeFieldMeta({ inputType: 'email', label: 'Phone' }),
        profile,
      );
      expect(result!.slot).toBe('email');
      expect(result!.confidence).toBe(0.85);
    });
  });

  describe('edge cases', () => {
    it('returns null for empty field meta', () => {
      const result = matchFieldToProfile(makeFieldMeta(), profile);
      expect(result).toBeNull();
    });

    it('returns null when profile has no value for matched slot', () => {
      const emptyProfile = makeProfile({ email: '' });
      const result = matchFieldToProfile(makeFieldMeta({ autocomplete: 'email' }), emptyProfile);
      expect(result).toBeNull();
    });

    it('handles special characters in attributes', () => {
      const result = matchFieldToProfile(
        makeFieldMeta({ name: 'user[email]' }),
        profile,
      );
      expect(result!.slot).toBe('email');
    });

    it('is case-insensitive for keywords', () => {
      const result = matchFieldToProfile(makeFieldMeta({ name: 'EMAIL' }), profile);
      expect(result!.slot).toBe('email');
    });

    it('matches address2 before address1 when apt/suite keyword present', () => {
      const result = matchFieldToProfile(makeFieldMeta({ name: 'apt' }), profile);
      expect(result!.slot).toBe('address2');
    });
  });
});
