import { z } from 'zod';

// ---------------------------------------------------------------------------
// User Profile
// ---------------------------------------------------------------------------

export const UserProfileSchema = z.object({
  id: z.string(),
  isDefault: z.boolean(),
  firstName: z.string().default(''),
  lastName: z.string().default(''),
  fullName: z.string().default(''),
  email: z.string().default(''),
  phone: z.string().default(''),
  address1: z.string().default(''),
  address2: z.string().default(''),
  city: z.string().default(''),
  state: z.string().default(''),
  postalCode: z.string().default(''),
  country: z.string().default(''),
  company: z.string().default(''),
  jobTitle: z.string().default(''),
  website: z.string().default(''),
  linkedin: z.string().default(''),
  bio: z.string().default(''),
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
  source: z.enum(['rule', 'ai']),
  timestamp: z.number(),
});

export type AcceptedSuggestion = z.infer<typeof AcceptedSuggestionSchema>;

// ---------------------------------------------------------------------------
// Helper to create a blank default profile
// ---------------------------------------------------------------------------

export function createDefaultProfile(): UserProfile {
  return UserProfileSchema.parse({
    id: crypto.randomUUID(),
    isDefault: true,
  });
}
