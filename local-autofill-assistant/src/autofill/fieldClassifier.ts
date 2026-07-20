import type { FieldMeta, ProfileSlot } from '../messaging/types';
import type { UserProfile } from '../storage/profileStore';
import { classifyField } from '../ai/modelManager';

// ---------------------------------------------------------------------------
// AI Classification result
// ---------------------------------------------------------------------------

export interface AIMatch {
  slot: ProfileSlot;
  value: string;
  confidence: number;
  source: 'ai';
}

// ---------------------------------------------------------------------------
// AI-based field classification (called when rule engine has low confidence)
// ---------------------------------------------------------------------------

const AI_CONFIDENCE_THRESHOLD = 0.5;

export async function classifyAndMatch(
  fieldMeta: FieldMeta,
  profile: UserProfile,
): Promise<AIMatch | null> {
  try {
    const result = await classifyField(fieldMeta);

    if (result.slot === 'unknown' || result.confidence < AI_CONFIDENCE_THRESHOLD) {
      return null;
    }

    const value = getProfileValue(result.slot, profile);
    if (!value) return null;

    return {
      slot: result.slot,
      value,
      confidence: result.confidence,
      source: 'ai',
    };
  } catch (err) {
    console.warn('AutoFeel: AI classification failed', err);
    return null;
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getProfileValue(slot: ProfileSlot, profile: UserProfile): string {
  if (slot === 'unknown') return '';
  return (profile[slot] as string) ?? '';
}
