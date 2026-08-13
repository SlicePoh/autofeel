import { openDB, type IDBPDatabase } from 'idb';
import {
  UserProfileSchema,
  ReplyTemplateSchema,
  AcceptedSuggestionSchema,
  KnowledgeEntrySchema,
  StoredDocumentSchema,
  type UserProfile,
  type ReplyTemplate,
  type AcceptedSuggestion,
  type KnowledgeEntry,
  type StoredDocument,
} from './profileStore';



// Database setup


interface AutoFeelDB {
  profiles: {
    key: string;
    value: UserProfile;
  };
  replyTemplates: {
    key: string;
    value: ReplyTemplate;
  };
  acceptedSuggestions: {
    key: number;
    value: AcceptedSuggestion;
  };
  knowledgeBase: {
    key: string;
    value: KnowledgeEntry;
    indexes: { 'by-keywords': string; 'by-category': string };
  };
  documents: {
    key: string;
    value: StoredDocument;
    indexes: { 'by-type': string };
  };
}

const DB_NAME = 'autofeel-db';
const DB_VERSION = 2;

let dbPromise: Promise<IDBPDatabase<AutoFeelDB>> | null = null;

function getDb(): Promise<IDBPDatabase<AutoFeelDB>> {
  if (!dbPromise) {
    dbPromise = openDB<AutoFeelDB>(DB_NAME, DB_VERSION, {
      upgrade(db, oldVersion) {
        if (oldVersion < 1) {
          if (!db.objectStoreNames.contains('profiles')) {
            db.createObjectStore('profiles', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('replyTemplates')) {
            db.createObjectStore('replyTemplates', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('acceptedSuggestions')) {
            db.createObjectStore('acceptedSuggestions', {
              keyPath: 'id',
              autoIncrement: true,
            });
          }
        }
        if (oldVersion < 2) {
          if (!db.objectStoreNames.contains('knowledgeBase')) {
            const kbStore = db.createObjectStore('knowledgeBase', { keyPath: 'id' });
            kbStore.createIndex('by-category', 'category');
          }
          if (!db.objectStoreNames.contains('documents')) {
            const docStore = db.createObjectStore('documents', { keyPath: 'id' });
            docStore.createIndex('by-type', 'type');
          }
        }
      },
    });
  }
  return dbPromise;
}



// Profile CRUD


export async function getProfile(id: string): Promise<UserProfile | undefined> {
  const db = await getDb();
  const raw = await db.get('profiles', id);
  if (!raw) return undefined;
  const parsed = UserProfileSchema.safeParse(raw);
  return parsed.success ? parsed.data : undefined;
}

export async function saveProfile(profile: UserProfile): Promise<void> {
  const db = await getDb();
  await db.put('profiles', profile);
}

export async function getDefaultProfile(): Promise<UserProfile | undefined> {
  const db = await getDb();
  const all = await db.getAll('profiles');
  const defaultProfile = all.find((p) => p.isDefault);
  if (!defaultProfile) return undefined;
  const parsed = UserProfileSchema.safeParse(defaultProfile);
  return parsed.success ? parsed.data : undefined;
}

export async function getAllProfiles(): Promise<UserProfile[]> {
  const db = await getDb();
  const all = await db.getAll('profiles');
  return all.flatMap((raw) => {
    const parsed = UserProfileSchema.safeParse(raw);
    return parsed.success ? [parsed.data] : [];
  });
}

export async function deleteProfile(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('profiles', id);
}


// Reply Template CRUD


export async function getAllReplyTemplates(): Promise<ReplyTemplate[]> {
  const db = await getDb();
  const all = await db.getAll('replyTemplates');
  return all.flatMap((raw) => {
    const parsed = ReplyTemplateSchema.safeParse(raw);
    return parsed.success ? [parsed.data] : [];
  });
}

export async function saveReplyTemplate(template: ReplyTemplate): Promise<void> {
  const db = await getDb();
  await db.put('replyTemplates', template);
}

export async function deleteReplyTemplate(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('replyTemplates', id);
}


// Accepted Suggestion logging


export async function logAcceptedSuggestion(
  entry: Omit<AcceptedSuggestion, 'id'>,
): Promise<void> {
  const db = await getDb();
  await db.add('acceptedSuggestions', entry as AcceptedSuggestion);
}

export async function getAcceptedSuggestions(): Promise<AcceptedSuggestion[]> {
  const db = await getDb();
  const all = await db.getAll('acceptedSuggestions');
  return all.flatMap((raw) => {
    const parsed = AcceptedSuggestionSchema.safeParse(raw);
    return parsed.success ? [parsed.data] : [];
  });
}

export async function clearAcceptedSuggestions(): Promise<void> {
  const db = await getDb();
  await db.clear('acceptedSuggestions');
}


// Knowledge Base CRUD


export async function saveKnowledgeEntry(entry: KnowledgeEntry): Promise<void> {
  const db = await getDb();
  await db.put('knowledgeBase', entry);
}

export async function getKnowledgeEntry(id: string): Promise<KnowledgeEntry | undefined> {
  const db = await getDb();
  const raw = await db.get('knowledgeBase', id);
  if (!raw) return undefined;
  const parsed = KnowledgeEntrySchema.safeParse(raw);
  return parsed.success ? parsed.data : undefined;
}

export async function getAllKnowledgeEntries(): Promise<KnowledgeEntry[]> {
  const db = await getDb();
  const all = await db.getAll('knowledgeBase');
  return all.flatMap((raw) => {
    const parsed = KnowledgeEntrySchema.safeParse(raw);
    return parsed.success ? [parsed.data] : [];
  });
}

export async function deleteKnowledgeEntry(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('knowledgeBase', id);
}

export async function searchKnowledge(queryText: string): Promise<KnowledgeEntry[]> {
  const all = await getAllKnowledgeEntries();
  if (!queryText.trim()) return all;

  const queryWords = queryText.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
  if (queryWords.length === 0) return [];

  // Score each entry by keyword/question overlap
  const scored = all.map((entry) => {
    const questionLower = entry.question.toLowerCase();
    const keywordsLower = entry.keywords.join(' ').toLowerCase();
    const categoryLower = entry.category.toLowerCase();
    let score = 0;
    for (const word of queryWords) {
      // Question match weighted higher — it's the label the user originally saw
      if (questionLower.includes(word)) score += 2;
      else if (keywordsLower.includes(word)) score += 1;
      else if (categoryLower.includes(word)) score += 0.5;
    }
    // Boost by usage count
    score += entry.usageCount * 0.1;
    return { entry, score };
  });

  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((s) => s.entry);
}

export interface ScoredKnowledgeEntry {
  entry: KnowledgeEntry;
  score: number;
}

export async function findSimilarQA(question: string, answer: string): Promise<ScoredKnowledgeEntry[]> {
  const all = await getAllKnowledgeEntries();
  if (all.length === 0) return [];

  const queryWords = `${question} ${answer}`
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 2);

  const scored: ScoredKnowledgeEntry[] = all.map((entry) => {
    const entryText = `${entry.question} ${entry.answer} ${entry.keywords.join(' ')}`.toLowerCase();
    let score = 0;

    // Question similarity (weighted higher)
    const qWords = question.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
    for (const word of qWords) {
      if (entry.question.toLowerCase().includes(word)) score += 2;
      else if (entry.keywords.some((k) => k.includes(word))) score += 1;
    }

    // Answer similarity
    const aWords = answer.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
    for (const word of aWords.slice(0, 10)) {
      if (entry.answer.toLowerCase().includes(word)) score += 0.5;
    }

    // Exact question match bonus
    if (entry.question.toLowerCase() === question.toLowerCase()) score += 10;

    // Normalize by query word count
    const maxPossible = qWords.length * 2 + Math.min(aWords.length, 10) * 0.5;
    const normalized = maxPossible > 0 ? score / maxPossible : 0;

    return { entry, score: normalized };
  });

  return scored
    .filter((s) => s.score > 0.15)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}

export async function incrementKnowledgeUsage(id: string): Promise<void> {
  const db = await getDb();
  const entry = await db.get('knowledgeBase', id);
  if (entry) {
    entry.usageCount = (entry.usageCount || 0) + 1;
    entry.updatedAt = Date.now();
    await db.put('knowledgeBase', entry);
  }
}

export async function clearKnowledgeBase(): Promise<void> {
  const db = await getDb();
  await db.clear('knowledgeBase');
}


// Document Store CRUD


export async function saveDocument(doc: StoredDocument): Promise<void> {
  const db = await getDb();
  await db.put('documents', doc);
}

export async function getDocument(id: string): Promise<StoredDocument | undefined> {
  const db = await getDb();
  const raw = await db.get('documents', id);
  if (!raw) return undefined;
  const parsed = StoredDocumentSchema.safeParse(raw);
  return parsed.success ? parsed.data : undefined;
}

export async function getAllDocuments(): Promise<StoredDocument[]> {
  const db = await getDb();
  const all = await db.getAll('documents');
  return all.flatMap((raw) => {
    const parsed = StoredDocumentSchema.safeParse(raw);
    return parsed.success ? [parsed.data] : [];
  });
}

export async function getDocumentsByType(type: StoredDocument['type']): Promise<StoredDocument[]> {
  const all = await getAllDocuments();
  return all.filter((d) => d.type === type);
}

export async function deleteDocument(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('documents', id);
}

export async function clearDocuments(): Promise<void> {
  const db = await getDb();
  await db.clear('documents');
}
