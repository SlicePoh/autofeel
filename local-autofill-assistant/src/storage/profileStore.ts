import { z } from 'zod';

// ---------------------------------------------------------------------------
// User Profile
// ---------------------------------------------------------------------------

export const UserProfileSchema = z.object({
  id: z.string(),
  isDefault: z.boolean(),
  // Personal
  firstName: z.string().default(''),
  lastName: z.string().default(''),
  fullName: z.string().default(''),
  email: z.string().default(''),
  phone: z.string().default(''),
  dateOfBirth: z.string().default(''),
  gender: z.string().default(''),
  nationality: z.string().default(''),
  // Address
  address1: z.string().default(''),
  address2: z.string().default(''),
  city: z.string().default(''),
  state: z.string().default(''),
  postalCode: z.string().default(''),
  country: z.string().default(''),
  // Education
  university: z.string().default(''),
  degree: z.string().default(''),
  fieldOfStudy: z.string().default(''),
  graduationYear: z.string().default(''),
  gpa: z.string().default(''),
  // Professional
  company: z.string().default(''),
  jobTitle: z.string().default(''),
  yearsOfExperience: z.string().default(''),
  skills: z.string().default(''),
  website: z.string().default(''),
  linkedin: z.string().default(''),
  github: z.string().default(''),
  portfolio: z.string().default(''),
  bio: z.string().default(''),
  // Additional open-ended
  objective: z.string().default(''),
  achievements: z.string().default(''),
  certifications: z.string().default(''),
  languages: z.string().default(''),
  references: z.string().default(''),
  customFields: z.record(z.string(), z.string()).default({}),
});

export type UserProfile = z.infer<typeof UserProfileSchema>;

// ---------------------------------------------------------------------------
// Reply Template
// ---------------------------------------------------------------------------

export const ToneSchema = z.enum(['professional', 'casual', 'friendly', 'brief']);
export type Tone = z.infer<typeof ToneSchema>;

export const ReplyTemplateSchema = z.object({
  id: z.string(),
  name: z.string(),
  tone: ToneSchema,
  prompt: z.string(),
  createdAt: z.number(),
});

export type ReplyTemplate = z.infer<typeof ReplyTemplateSchema>;

// ---------------------------------------------------------------------------
// Accepted Suggestion (history log)
// ---------------------------------------------------------------------------

export const AcceptedSuggestionSchema = z.object({
  id: z.number().optional(), // auto-increment key
  fieldMeta: z.object({
    fieldId: z.string(),
    tagName: z.string(),
    inputType: z.string(),
    name: z.string(),
    label: z.string(),
  }),
  acceptedValue: z.string(),
  source: z.enum(['rule', 'ai', 'knowledge']),
  timestamp: z.number(),
});

export type AcceptedSuggestion = z.infer<typeof AcceptedSuggestionSchema>;

// ---------------------------------------------------------------------------
// Q&A Knowledge Base — learns from user-filled answers
// ---------------------------------------------------------------------------

export const KnowledgeEntrySchema = z.object({
  id: z.string(),
  question: z.string(),           // The label/context of the field (e.g. "Explain your project")
  answer: z.string(),             // The user's answer
  keywords: z.array(z.string()),  // Extracted keywords for matching
  domain: z.string().default(''), // Domain where it was captured (optional)
  category: z.string().default(''), // e.g. "project", "experience", "motivation"
  usageCount: z.number().default(0),
  createdAt: z.number(),
  updatedAt: z.number(),
});

export type KnowledgeEntry = z.infer<typeof KnowledgeEntrySchema>;

// ---------------------------------------------------------------------------
// Document Store — resume, cover letter, etc.
// ---------------------------------------------------------------------------

export const StoredDocumentSchema = z.object({
  id: z.string(),
  name: z.string(),               // User-facing name
  type: z.enum(['resume', 'coverLetter', 'other']),
  fileName: z.string(),           // Original file name
  mimeType: z.string(),
  textContent: z.string(),        // Extracted text content for matching
  size: z.number(),
  createdAt: z.number(),
  updatedAt: z.number(),
});

export type StoredDocument = z.infer<typeof StoredDocumentSchema>;

// ---------------------------------------------------------------------------
// Helper to create a blank default profile
// ---------------------------------------------------------------------------

export function createDefaultProfile(): UserProfile {
  return UserProfileSchema.parse({
    id: crypto.randomUUID(),
    isDefault: true,
  });
}
