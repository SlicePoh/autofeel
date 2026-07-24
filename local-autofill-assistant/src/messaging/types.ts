import { z } from 'zod';

// ---------------------------------------------------------------------------
// Profile Slot
// ---------------------------------------------------------------------------

export const ProfileSlotSchema = z.enum([
  'firstName',
  'lastName',
  'fullName',
  'email',
  'phone',
  'dateOfBirth',
  'gender',
  'nationality',
  'address1',
  'address2',
  'city',
  'state',
  'postalCode',
  'country',
  'university',
  'degree',
  'fieldOfStudy',
  'graduationYear',
  'gpa',
  'company',
  'jobTitle',
  'yearsOfExperience',
  'skills',
  'website',
  'linkedin',
  'github',
  'portfolio',
  'bio',
  'objective',
  'achievements',
  'certifications',
  'languages',
  'references',
  'unknown',
]);

export type ProfileSlot = z.infer<typeof ProfileSlotSchema>;

// ---------------------------------------------------------------------------
// Field Metadata — extracted from the DOM by the content script
// ---------------------------------------------------------------------------

export const FieldMetaSchema = z.object({
  fieldId: z.string(),
  tagName: z.string(),
  inputType: z.string(),
  name: z.string(),
  id: z.string(),
  placeholder: z.string(),
  autocomplete: z.string(),
  label: z.string(),
  ariaLabel: z.string(),
  nearestHeading: z.string(),
  formAction: z.string(),
  isContentEditable: z.boolean(),
});

export type FieldMeta = z.infer<typeof FieldMetaSchema>;

// ---------------------------------------------------------------------------
// Content Script → Background messages
// ---------------------------------------------------------------------------

export const DetectFieldMessageSchema = z.object({
  type: z.literal('DETECT_FIELD'),
  fieldMeta: FieldMetaSchema,
});

export const GetSuggestionMessageSchema = z.object({
  type: z.literal('GET_SUGGESTION'),
  fieldMeta: FieldMetaSchema,
});

export const GetReplySuggestionsMessageSchema = z.object({
  type: z.literal('GET_REPLY_SUGGESTIONS'),
  selectedText: z.string(),
  context: z.string(),
});

export const GetCursorCompletionMessageSchema = z.object({
  type: z.literal('GET_CURSOR_COMPLETION'),
  precedingText: z.string(),
  context: z.string(),
});

export const AcceptSuggestionMessageSchema = z.object({
  type: z.literal('ACCEPT_SUGGESTION'),
  fieldId: z.string(),
  value: z.string(),
});

export const SaveKnowledgeMessageSchema = z.object({
  type: z.literal('SAVE_KNOWLEDGE'),
  question: z.string(),
  answer: z.string(),
  domain: z.string(),
  category: z.string(),
});

export const ContentToBackgroundMessageSchema = z.discriminatedUnion('type', [
  DetectFieldMessageSchema,
  GetSuggestionMessageSchema,
  GetReplySuggestionsMessageSchema,
  GetCursorCompletionMessageSchema,
  AcceptSuggestionMessageSchema,
  SaveKnowledgeMessageSchema,
]);

export type ContentToBackgroundMessage = z.infer<typeof ContentToBackgroundMessageSchema>;

// ---------------------------------------------------------------------------
// Background → Content Script response messages
// ---------------------------------------------------------------------------

const SuggestionSourceSchema = z.enum(['rule', 'ai', 'knowledge']);
export type SuggestionSource = z.infer<typeof SuggestionSourceSchema>;

export const SuggestionResultSchema = z.object({
  type: z.literal('SUGGESTION_RESULT'),
  suggestion: z.string().nullable(),
  source: SuggestionSourceSchema,
  confidence: z.number(),
});

export const ReplyResultSchema = z.object({
  type: z.literal('REPLY_RESULT'),
  replies: z.array(z.string()),
});

export const CompletionResultSchema = z.object({
  type: z.literal('COMPLETION_RESULT'),
  completion: z.string(),
});

export const ErrorResultSchema = z.object({
  type: z.literal('ERROR'),
  message: z.string(),
});

export const BackgroundToContentMessageSchema = z.discriminatedUnion('type', [
  SuggestionResultSchema,
  ReplyResultSchema,
  CompletionResultSchema,
  ErrorResultSchema,
]);

export type BackgroundToContentMessage = z.infer<typeof BackgroundToContentMessageSchema>;

// ---------------------------------------------------------------------------
// Background → AI Worker messages
// ---------------------------------------------------------------------------

export const LoadModelMessageSchema = z.object({
  type: z.literal('LOAD_MODEL'),
  requestId: z.string(),
  modelType: z.enum(['classifier', 'generator']),
});

export const UnloadModelMessageSchema = z.object({
  type: z.literal('UNLOAD_MODEL'),
  requestId: z.string(),
});

export const ClassifyFieldMessageSchema = z.object({
  type: z.literal('CLASSIFY_FIELD'),
  requestId: z.string(),
  fieldMeta: FieldMetaSchema,
});

export const GenerateRepliesMessageSchema = z.object({
  type: z.literal('GENERATE_REPLIES'),
  requestId: z.string(),
  selectedText: z.string(),
  context: z.string(),
});

export const GenerateCompletionMessageSchema = z.object({
  type: z.literal('GENERATE_COMPLETION'),
  requestId: z.string(),
  precedingText: z.string(),
  context: z.string(),
});

export const BackgroundToWorkerMessageSchema = z.discriminatedUnion('type', [
  LoadModelMessageSchema,
  UnloadModelMessageSchema,
  ClassifyFieldMessageSchema,
  GenerateRepliesMessageSchema,
  GenerateCompletionMessageSchema,
]);

export type BackgroundToWorkerMessage = z.infer<typeof BackgroundToWorkerMessageSchema>;

// ---------------------------------------------------------------------------
// AI Worker → Background messages
// ---------------------------------------------------------------------------

export const ClassificationResultSchema = z.object({
  type: z.literal('CLASSIFICATION_RESULT'),
  requestId: z.string(),
  slot: ProfileSlotSchema,
  confidence: z.number(),
});

export const GenerationResultSchema = z.object({
  type: z.literal('GENERATION_RESULT'),
  requestId: z.string(),
  text: z.union([z.string(), z.array(z.string())]),
});

export const ModelProgressSchema = z.object({
  type: z.literal('MODEL_PROGRESS'),
  requestId: z.string(),
  modelType: z.enum(['classifier', 'generator']),
  stage: z.enum(['downloading', 'loading', 'ready']),
  progress: z.number(),
});

export const ModelReadySchema = z.object({
  type: z.literal('MODEL_READY'),
  requestId: z.string(),
  modelType: z.enum(['classifier', 'generator']),
});

export const ModelUnloadedSchema = z.object({
  type: z.literal('MODEL_UNLOADED'),
  requestId: z.string(),
});

export const WorkerErrorSchema = z.object({
  type: z.literal('WORKER_ERROR'),
  requestId: z.string(),
  message: z.string(),
});

export const WorkerToBackgroundMessageSchema = z.discriminatedUnion('type', [
  ClassificationResultSchema,
  GenerationResultSchema,
  ModelProgressSchema,
  ModelReadySchema,
  ModelUnloadedSchema,
  WorkerErrorSchema,
]);

export type WorkerToBackgroundMessage = z.infer<typeof WorkerToBackgroundMessageSchema>;
