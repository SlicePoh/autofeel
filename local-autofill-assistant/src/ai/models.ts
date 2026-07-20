// ---------------------------------------------------------------------------
// Model configuration — change these as better small models emerge
// ---------------------------------------------------------------------------

export interface ClassifierModelConfig {
  name: string;
  task: 'zero-shot-classification';
  maxInputTokens: number;
}

export interface GeneratorModelConfig {
  name: string;
  maxInputTokens: number;
  maxOutputTokens: number;
  replyMaxTokens: number;
  completionMaxTokens: number;
}

export const CLASSIFIER_MODEL: ClassifierModelConfig = {
  name: 'Xenova/distilbert-base-uncased-mnli',
  task: 'zero-shot-classification',
  maxInputTokens: 512,
};

export const GENERATOR_MODEL: GeneratorModelConfig = {
  name: 'Phi-3-mini-4k-instruct-q4f16_1-MLC',
  maxInputTokens: 1024,
  maxOutputTokens: 150,
  replyMaxTokens: 150,
  completionMaxTokens: 50,
};

/** Labels for zero-shot classification mapped to ProfileSlot keys */
export const CLASSIFICATION_LABELS = [
  'first name',
  'last name',
  'full name',
  'email address',
  'phone number',
  'street address',
  'apartment or suite',
  'city',
  'state or province',
  'zip or postal code',
  'country',
  'company or organization',
  'job title',
  'website url',
  'linkedin profile',
  'biography or about',
] as const;

/** Map from classification label → ProfileSlot key */
export const LABEL_TO_SLOT: Record<string, string> = {
  'first name': 'firstName',
  'last name': 'lastName',
  'full name': 'fullName',
  'email address': 'email',
  'phone number': 'phone',
  'street address': 'address1',
  'apartment or suite': 'address2',
  'city': 'city',
  'state or province': 'state',
  'zip or postal code': 'postalCode',
  'country': 'country',
  'company or organization': 'company',
  'job title': 'jobTitle',
  'website url': 'website',
  'linkedin profile': 'linkedin',
  'biography or about': 'bio',
};
