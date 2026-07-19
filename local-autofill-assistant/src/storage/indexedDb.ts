import { openDB, type IDBPDatabase } from 'idb';
import {
  UserProfileSchema,
  ReplyTemplateSchema,
  AcceptedSuggestionSchema,
  type UserProfile,
  type ReplyTemplate,
  type AcceptedSuggestion,
} from './profileStore';

// ---------------------------------------------------------------------------
// Database setup
// ---------------------------------------------------------------------------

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
}

const DB_NAME = 'autofeel-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<AutoFeelDB>> | null = null;

function getDb(): Promise<IDBPDatabase<AutoFeelDB>> {
  if (!dbPromise) {
    dbPromise = openDB<AutoFeelDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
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
      },
    });
  }
  return dbPromise;
}

// ---------------------------------------------------------------------------
// Profile CRUD
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Reply Template CRUD
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Accepted Suggestion logging
// ---------------------------------------------------------------------------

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
